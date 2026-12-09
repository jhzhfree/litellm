from __future__ import annotations

import pytest
from fastapi import HTTPException

from custom.litellm_custom.external_access_guardrail import ExternalAccessGuardrail
from litellm.types.utils import GenericGuardrailAPIInputs


def _guardrail() -> ExternalAccessGuardrail:
    return ExternalAccessGuardrail(guardrail_name="external-access-guard", default_on=True)


@pytest.mark.parametrize(
    ("request_data", "inputs"),
    [
        ({"web_search_options": {}}, GenericGuardrailAPIInputs()),
        ({"tools": [{"type": "function", "function": {"name": "web_search"}}]}, GenericGuardrailAPIInputs()),
        ({"tools": [{"type": "function", "function": {"name": "functions.web_fetch"}}]}, GenericGuardrailAPIInputs()),
        (
            {"tool_calls": [{"type": "function", "function": {"name": "browser", "arguments": "{}"}}]},
            GenericGuardrailAPIInputs(),
        ),
        ({}, GenericGuardrailAPIInputs(tools=[{"type": "function", "function": {"name": "web_search_preview"}}])),
    ],
)
async def test_network_tool_requests_are_blocked(
    request_data: dict[str, object], inputs: GenericGuardrailAPIInputs
) -> None:
    guardrail = _guardrail()
    with pytest.raises(HTTPException) as excinfo:
        await guardrail.apply_guardrail(inputs, request_data, "request")
    assert excinfo.value.status_code == 400
    assert "network_tool" in str(excinfo.value.detail) or "web_search_options" in str(excinfo.value.detail)


async def test_non_network_tool_is_allowed() -> None:
    guardrail = _guardrail()
    inputs = GenericGuardrailAPIInputs(texts=["天气怎么样"])
    request_data: dict[str, object] = {"tools": [{"type": "function", "function": {"name": "get_weather"}}]}
    result = await guardrail.apply_guardrail(inputs, request_data, "request")
    assert result is inputs
