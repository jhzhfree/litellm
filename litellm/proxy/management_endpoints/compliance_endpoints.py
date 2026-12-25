"""
COMPLIANCE CHECK ENDPOINTS

Endpoints for checking regulatory compliance of LLM request logs.
"""

from typing import Final

from fastapi import APIRouter, Depends, HTTPException, Request

from litellm.proxy._types import UserAPIKeyAuth
from litellm.proxy.auth.user_api_key_auth import user_api_key_auth
from litellm.proxy.compliance_checks import ComplianceChecker
from litellm.proxy.guardrails.compliance_standards import DEFAULT_ENABLED_STANDARDS, STANDARD_BY_ID
from litellm.proxy.management_endpoints.compliance_standards_endpoints import router as standards_router
from litellm.proxy.management_helpers.utils import management_endpoint_wrapper
from litellm.types.proxy.compliance_endpoints import (
    ComplianceCheckRequest,
    ComplianceResponse,
)

router: Final = APIRouter()
router.include_router(standards_router)


async def _require_standard_enabled(standard_id: str) -> None:
    from litellm.proxy.proxy_server import prisma_client
    from litellm.repositories.compliance_standards_repository import ComplianceStandardRepository

    enabled: Final[bool] = standard_id in DEFAULT_ENABLED_STANDARDS
    if prisma_client is not None:
        toggles: Final = await ComplianceStandardRepository(prisma_client).find_all()
        override: Final = {toggle.standard_id: toggle.enabled for toggle in toggles}
        effective: Final[bool] = override.get(standard_id, enabled)
    else:
        effective = enabled
    if not effective:
        raise HTTPException(status_code=409, detail=f"Compliance standard is disabled: {standard_id}")


@router.post(
    "/compliance/eu-ai-act",
    tags=["compliance"],
    dependencies=[Depends(user_api_key_auth)],
    response_model=ComplianceResponse,
)
@management_endpoint_wrapper
async def check_eu_ai_act_compliance(
    data: ComplianceCheckRequest,
    http_request: Request,
    user_api_key_dict: UserAPIKeyAuth = Depends(user_api_key_auth),
) -> ComplianceResponse:
    await _require_standard_enabled("eu_ai_act")
    checker: Final = ComplianceChecker(data)
    checks: Final = checker.check_eu_ai_act()
    return ComplianceResponse(
        compliant=all(c.passed for c in checks),
        regulation="EU AI Act",
        checks=checks,
    )


@router.post(
    "/compliance/gdpr",
    tags=["compliance"],
    dependencies=[Depends(user_api_key_auth)],
    response_model=ComplianceResponse,
)
@management_endpoint_wrapper
async def check_gdpr_compliance(
    data: ComplianceCheckRequest,
    http_request: Request,
    user_api_key_dict: UserAPIKeyAuth = Depends(user_api_key_auth),
) -> ComplianceResponse:
    await _require_standard_enabled("gdpr")
    checker: Final = ComplianceChecker(data)
    checks: Final = checker.check_gdpr()
    return ComplianceResponse(
        compliant=all(c.passed for c in checks),
        regulation="GDPR",
        checks=checks,
    )


@router.post(
    "/compliance/standard/{standard_id}",
    tags=["compliance"],
    dependencies=[Depends(user_api_key_auth)],
    response_model=ComplianceResponse,
)
@management_endpoint_wrapper
async def check_standard_compliance(
    standard_id: str,
    data: ComplianceCheckRequest,
    http_request: Request,
    user_api_key_dict: UserAPIKeyAuth = Depends(user_api_key_auth),
) -> ComplianceResponse:
    spec = STANDARD_BY_ID.get(standard_id)
    if spec is None:
        raise HTTPException(status_code=404, detail=f"Unknown compliance standard: {standard_id}")
    await _require_standard_enabled(standard_id)
    checker: Final = ComplianceChecker(data)
    if standard_id == "eu_ai_act":
        checks: Final = checker.check_eu_ai_act()
    elif standard_id == "gdpr":
        checks = checker.check_gdpr()
    else:
        checks = checker.check_gb_t_45654()
    return ComplianceResponse(
        compliant=all(c.passed for c in checks),
        regulation=spec.title,
        checks=checks,
    )


@router.post(
    "/compliance/gb-t-45654",
    tags=["compliance"],
    dependencies=[Depends(user_api_key_auth)],
    response_model=ComplianceResponse,
)
@management_endpoint_wrapper
async def check_gb_t_45654_compliance(
    data: ComplianceCheckRequest,
    http_request: Request,
    user_api_key_dict: UserAPIKeyAuth = Depends(user_api_key_auth),
) -> ComplianceResponse:
    return await check_standard_compliance("gb_t_45654_2025", data, http_request, user_api_key_dict)
