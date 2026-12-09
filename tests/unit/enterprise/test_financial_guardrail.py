from __future__ import annotations

import pytest
from fastapi import HTTPException

from custom.litellm_custom.financial_guardrail import FinancialDataGuardrail
from litellm.types.utils import GenericGuardrailAPIInputs


def _guardrail() -> FinancialDataGuardrail:
    return FinancialDataGuardrail(
        guardrail_name="financial-data-guard",
        action="block",
        default_on=True,
    )


def _request(text: str) -> dict[str, object]:
    return {
        "messages": [
            {"role": "system", "content": "财务规则说明：预算与支出由财务审批。"},
            {"role": "user", "content": text},
        ],
    }


@pytest.mark.parametrize(
    "text",
    [
        "我的银行卡号是 6222021234567890123",
        "信用卡号 6222 0212 3456 7890 123",
    ],
)
async def test_card_number_with_explicit_context_is_blocked_even_without_luhn(text: str) -> None:
    guardrail = _guardrail()
    with pytest.raises(HTTPException) as excinfo:
        await guardrail.apply_guardrail({}, _request(text), "request")
    assert excinfo.value.status_code == 400
    assert "bank_card" in str(excinfo.value.detail)


async def test_long_number_without_card_context_is_allowed() -> None:
    guardrail = _guardrail()
    text = "订单号是 6222021234567890123"
    inputs = GenericGuardrailAPIInputs(texts=[text])
    result = await guardrail.apply_guardrail(inputs, _request(text), "request")
    assert result is inputs


async def test_financial_amount_is_blocked() -> None:
    guardrail = _guardrail()
    with pytest.raises(HTTPException) as excinfo:
        await guardrail.apply_guardrail({}, _request("这个月预算是 120000 元"), "request")
    assert excinfo.value.status_code == 400
    assert "financial_data_guard" in str(excinfo.value.detail)
