import pytest
from fastapi import HTTPException

from litellm.proxy.compliance_checks import ComplianceChecker
from litellm.proxy.management_endpoints.compliance_standards_endpoints import (
    _parse_keywords,
    _validate_source_url,
)
from litellm.types.proxy.compliance_endpoints import ComplianceCheckRequest


@pytest.mark.parametrize(
    "content,source_format,expected",
    [
        ("# comment\n  词一  \n\n词二\n", "text", ("词一", "词二")),
        ('{"keywords": ["alpha", " beta ", ""]}', "json", ("alpha", "beta")),
        ('["alpha", "beta"]', "json", ("alpha", "beta")),
        ("keywords:\n  - alpha\n  - beta\n", "yaml", ("alpha", "beta")),
    ],
)
def test_parse_keywords(content, source_format, expected):
    assert _parse_keywords(content, source_format) == expected


def test_parse_keywords_rejects_invalid_payload():
    with pytest.raises(HTTPException) as exc:
        _parse_keywords("not json", "json")
    assert exc.value.status_code == 400
    with pytest.raises(HTTPException) as exc:
        _parse_keywords('{"other": 1}', "json")
    assert exc.value.status_code == 400


@pytest.mark.parametrize("url", ["file:///etc/passwd", "ftp://example.com/words", "https://"])
def test_validate_source_url_rejects_non_fetchable_urls(url):
    with pytest.raises(HTTPException) as exc:
        _validate_source_url(url)
    assert exc.value.status_code == 400


def test_gb_t_45654_checks_use_domestic_labels():
    data = ComplianceCheckRequest(
        request_id="req-gb-1",
        user_id="user-1",
        model="gpt-4",
        timestamp="2026-12-25T00:00:00Z",
        guardrail_information=[
            {
                "guardrail_name": "cn-content-filter",
                "guardrail_mode": "pre_call",
                "guardrail_status": "success",
            }
        ],
    )
    checks = {c.check_name: c.passed for c in ComplianceChecker(data).check_gb_t_45654()}
    assert set(checks) == {"Input content screening", "Guardrails applied", "Audit record complete"}
    assert all(checks.values())


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "standard_id,language,expected_status",
    [
        ("gdpr", "zh", 409),
        ("gb_t_45654_2025", "en", 409),
        ("unknown_standard", "zh", 404),
    ],
)
async def test_standard_language_scope_is_enforced(standard_id, language, expected_status):
    from litellm.proxy.management_endpoints.compliance_endpoints import _require_standard_enabled

    with pytest.raises(HTTPException) as exc:
        await _require_standard_enabled(standard_id, language)
    assert exc.value.status_code == expected_status


@pytest.mark.asyncio
async def test_active_standard_for_matching_language_passes():
    from litellm.proxy.management_endpoints.compliance_endpoints import _require_standard_enabled

    await _require_standard_enabled("gdpr", "en")
    await _require_standard_enabled("gb_t_45654_2025", "zh")
