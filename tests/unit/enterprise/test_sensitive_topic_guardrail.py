from __future__ import annotations

import pytest
from fastapi import HTTPException

from custom.litellm_custom.sensitive_topic_guardrail import SensitiveTopicGuardrail
from litellm.exceptions import GuardrailRaisedException, SensitiveDataRouteException
from litellm.types.utils import GenericGuardrailAPIInputs

ROUTE_MODEL = "deepseek/deepseek-v4-pro"


def _guardrail() -> SensitiveTopicGuardrail:
    return SensitiveTopicGuardrail(
        guardrail_name="sensitive-topic-guard",
        on_sensitive_data="route",
        sensitive_data_route_to_model=ROUTE_MODEL,
        default_on=True,
    )


def _request(text: str, model: str = "gpt-4o", session: str | None = "session-1") -> dict[str, object]:
    request: dict[str, object] = {
        "model": model,
        "messages": [
            {"role": "system", "content": "薪资规则说明：预算与成本由财务审批。"},
            {"role": "user", "content": text},
        ],
    }
    if session:
        request["metadata"] = {"session_id": session}
    return request


async def test_salary_question_is_blocked_before_routing() -> None:
    guardrail = _guardrail()
    with pytest.raises(HTTPException) as excinfo:
        await guardrail.apply_guardrail({}, _request("请问我的薪资是多少？"), "request")
    assert excinfo.value.status_code == 400
    assert "salary_question" in str(excinfo.value.detail)


@pytest.mark.parametrize("text", ["帮我看一下这个月的预算报表", "查一下员工档案和社保记录"])
async def test_finance_and_hr_topics_route_only_to_local_model(text: str) -> None:
    guardrail = _guardrail()
    with pytest.raises(SensitiveDataRouteException) as excinfo:
        await guardrail.apply_guardrail({}, _request(text), "request")
    assert excinfo.value.route_to_model == ROUTE_MODEL
    assert "salary" not in str(excinfo.value.detection_info)


async def test_request_already_on_local_model_is_allowed() -> None:
    guardrail = _guardrail()
    inputs = GenericGuardrailAPIInputs(texts=["这个月的预算报表"])
    result = await guardrail.apply_guardrail(inputs, _request("这个月的预算报表", model=ROUTE_MODEL), "request")
    assert result is inputs


async def test_routing_without_session_falls_back_to_block() -> None:
    guardrail = _guardrail()
    with pytest.raises(GuardrailRaisedException):
        await guardrail.apply_guardrail({}, _request("查一下绩效数据", session=None), "request")


async def test_system_prompt_terms_do_not_trigger_the_guardrail() -> None:
    guardrail = _guardrail()
    inputs = GenericGuardrailAPIInputs(texts=["天气怎么样"])
    result = await guardrail.apply_guardrail(inputs, _request("天气怎么样"), "request")
    assert result is inputs
