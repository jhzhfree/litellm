import json
from datetime import datetime, timezone
from typing import Final
from urllib.parse import urlparse

import httpx
import yaml
from fastapi import APIRouter, Depends, HTTPException, Query

from litellm.models.compliance_standards import (
    ComplianceStandardToggle,
    GuardrailKeywordLibrary,
    KeywordLibraryUpsert,
    KeywordSourceFormat,
    StandardToggleUpdate,
)
from litellm.proxy._types import UserAPIKeyAuth
from litellm.proxy.auth.user_api_key_auth import user_api_key_auth
from litellm.proxy.guardrails.compliance_standards import (
    STANDARD_BY_ID,
    KeywordLanguage,
    is_library_active_for_language,
    localized_standard_summary,
    localized_standard_title,
    recommended_templates_for_language,
    standards_for_language,
)
from litellm.proxy.guardrails.guardrail_hooks.litellm_content_filter.localized_keywords import (
    invalidate_keyword_cache,
)
from litellm.proxy.utils import get_prisma_client_or_throw
from litellm.repositories.compliance_standards_repository import (
    ComplianceStandardRepository,
    GuardrailKeywordLibraryRepository,
)

router: Final = APIRouter()
_MAX_SOURCE_BYTES: Final = 2 * 1024 * 1024
_SOURCE_TIMEOUT_SECONDS: Final = 10.0


@router.get("/compliance/standards", tags=["compliance"])
async def get_compliance_standards(
    language: KeywordLanguage = Query(default="zh"),
    user_api_key_dict: UserAPIKeyAuth = Depends(user_api_key_auth),
) -> dict[str, object]:
    prisma_client: Final = get_prisma_client_or_throw("Prisma client not initialized")
    toggles: Final = await ComplianceStandardRepository(prisma_client).find_all()
    enabled: Final = {toggle.standard_id: toggle.enabled for toggle in toggles}
    return {
        "language": language,
        "standards": [
            {
                "standard_id": spec.standard_id,
                "title": localized_standard_title(spec, language),
                "title_zh": spec.title_zh,
                "title_en": spec.title,
                "scope": spec.scope,
                "summary": localized_standard_summary(spec, language),
                "summary_zh": spec.summary_zh,
                "summary_en": spec.summary,
                "default_enabled": spec.default_enabled,
                "enabled": enabled.get(spec.standard_id, spec.default_enabled),
                "template_ids": list(spec.template_ids),
                "tags": list(spec.tags),
                "reference": spec.reference,
            }
            for spec in standards_for_language(language)
        ],
        "recommended_templates": [
            {
                "template_id": template.template_id,
                "name": template.name_zh if language == "zh" else template.name,
                "name_zh": template.name_zh,
                "description": template.description_zh if language == "zh" else template.description,
                "description_zh": template.description_zh,
                "standards": list(template.standards),
                "guardrail_name": template.guardrail_name,
                "guardrail_class": template.guardrail_class,
                "mode": template.mode,
                "params": dict(template.params),
            }
            for template in recommended_templates_for_language(language)
        ],
    }


@router.post("/compliance/standards/{standard_id}/toggle", tags=["compliance"])
async def set_compliance_standard_enabled(
    standard_id: str,
    data: StandardToggleUpdate,
    user_api_key_dict: UserAPIKeyAuth = Depends(user_api_key_auth),
) -> ComplianceStandardToggle:
    if standard_id not in STANDARD_BY_ID:
        raise HTTPException(status_code=404, detail=f"Unknown compliance standard: {standard_id}")
    prisma_client: Final = get_prisma_client_or_throw("Prisma client not initialized")
    return await ComplianceStandardRepository(prisma_client).set_enabled(standard_id, data.enabled)


@router.get("/compliance/keyword-libraries", tags=["compliance"])
async def list_keyword_libraries(
    language: KeywordLanguage | None = Query(default=None),
    user_api_key_dict: UserAPIKeyAuth = Depends(user_api_key_auth),
) -> list[GuardrailKeywordLibrary]:
    prisma_client: Final = get_prisma_client_or_throw("Prisma client not initialized")
    repository: Final = GuardrailKeywordLibraryRepository(prisma_client)
    if language is None:
        return list(await repository.find_many())
    return [
        library
        for library in await repository.find_by_language(language)
        if is_library_active_for_language(library.standard_id, language)
    ]


@router.put("/compliance/keyword-libraries", tags=["compliance"])
async def upsert_keyword_library(
    data: KeywordLibraryUpsert,
    user_api_key_dict: UserAPIKeyAuth = Depends(user_api_key_auth),
) -> GuardrailKeywordLibrary:
    if data.standard_id is not None and not is_library_active_for_language(data.standard_id, data.language):
        raise HTTPException(status_code=400, detail="standard_id does not match the library language")
    prisma_client: Final = get_prisma_client_or_throw("Prisma client not initialized")
    result: Final = await GuardrailKeywordLibraryRepository(prisma_client).upsert_library(data)
    invalidate_keyword_cache()
    return result


@router.delete("/compliance/keyword-libraries/{library_id}", tags=["compliance"])
async def delete_keyword_library(
    library_id: str,
    user_api_key_dict: UserAPIKeyAuth = Depends(user_api_key_auth),
) -> dict[str, bool]:
    prisma_client: Final = get_prisma_client_or_throw("Prisma client not initialized")
    deleted: Final = await GuardrailKeywordLibraryRepository(prisma_client).delete_by_id(library_id)
    invalidate_keyword_cache()
    return {"deleted": deleted}


@router.post("/compliance/keyword-libraries/{library_id}/refresh", tags=["compliance"])
async def refresh_keyword_library(
    library_id: str,
    user_api_key_dict: UserAPIKeyAuth = Depends(user_api_key_auth),
) -> GuardrailKeywordLibrary:
    prisma_client: Final = get_prisma_client_or_throw("Prisma client not initialized")
    repository: Final = GuardrailKeywordLibraryRepository(prisma_client)
    library: Final = await repository.find_by_id(library_id)
    if library is None:
        raise HTTPException(status_code=404, detail=f"Keyword library not found: {library_id}")
    if not library.source_url:
        raise HTTPException(status_code=400, detail="Keyword library has no source_url configured")
    _validate_source_url(library.source_url)
    source_format: Final = library.source_format or "text"
    try:
        async with httpx.AsyncClient(timeout=_SOURCE_TIMEOUT_SECONDS, follow_redirects=False) as client:
            response: Final = await client.get(library.source_url)
            response.raise_for_status()
            content: Final = response.text[:_MAX_SOURCE_BYTES]
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Failed to fetch keyword source: {exc}") from exc
    keywords: Final = _parse_keywords(content, source_format)
    if not keywords:
        raise HTTPException(status_code=400, detail="Keyword source produced no keywords")
    updated: Final = await repository.update(
        library_id,
        {
            "keywords": list(keywords),
            "version": datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ"),
            "last_updated_at": datetime.now(timezone.utc),
        },
    )
    invalidate_keyword_cache()
    assert updated is not None
    return updated


def _validate_source_url(url: str) -> None:
    parsed: Final = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise HTTPException(status_code=400, detail="source_url must be a valid http(s) URL")


def _parse_keywords(content: str, source_format: KeywordSourceFormat) -> tuple[str, ...]:
    if source_format == "text":
        return tuple(line.strip() for line in content.splitlines() if line.strip() and not line.startswith("#"))
    try:
        parsed: Final[object] = json.loads(content) if source_format == "json" else yaml.safe_load(content)
    except (ValueError, yaml.YAMLError) as exc:
        raise HTTPException(status_code=400, detail=f"Invalid keyword source format: {exc}") from exc
    values: Final[object] = (
        parsed.get("keywords")
        if isinstance(parsed, dict) and "keywords" in parsed
        else parsed
    )
    if not isinstance(values, list):
        raise HTTPException(status_code=400, detail="Keyword source must contain a list of strings")
    return tuple(item.strip() for item in values if isinstance(item, str) and item.strip())
