from __future__ import annotations

from typing import TYPE_CHECKING, Final, Literal

from fastapi import HTTPException
from typing_extensions import TypedDict, Unpack

from litellm.integrations.custom_guardrail import CustomGuardrail
from litellm.types.guardrails import GuardrailEventHooks
from litellm.types.utils import GenericGuardrailAPIInputs

from .guardrail_text import user_side_texts

if TYPE_CHECKING:
    from litellm.litellm_core_utils.litellm_logging import Logging as LiteLLMLoggingObj

_FINANCE_TOPICS: Final[tuple[str, ...]] = (
    "财务", "财报", "财务报表", "预算", "成本", "营收", "营业额", "利润", "毛利", "净利",
    "发票", "报销", "汇款", "转账", "对公账户", "审计", "决算", "资产负债", "回款", "应付", "应收", "税务",
)
_HR_TOPICS: Final[tuple[str, ...]] = (
    "人事", "员工档案", "人事档案", "绩效", "劳动合同", "社保", "公积金", "员工编号", "工号",
    "离职", "入职", "花名册", "组织架构", "身份证号", "住址", "手机号", "薪资", "薪酬", "工资",
)
_SALARY_TERMS: Final[tuple[str, ...]] = (
    "工资", "薪资", "薪酬", "薪水", "月薪", "年薪", "日薪", "时薪", "salary", "compensation", "payroll", "wage",
)
_QUESTION_CUES: Final[tuple[str, ...]] = (
    "?", "？", "多少", "几", "什么", "怎么", "如何", "为什么", "是否", "哪", "谁", "吗", "呢",
    "查询", "查一下", "告诉我", "what", "how", "why", "who", "which", "tell me",
)


class _GuardrailOptions(TypedDict, total=False, extra_items=object):
    pass


class SensitiveTopicGuardrail(CustomGuardrail):
    def __init__(
        self,
        guardrail_name: str | None = None,
        block_salary_questions: bool = True,
        salary_block_message: str = "薪资相关问题涉及人事敏感信息，已被网关拦截，不允许询问。",
        event_hook: Literal["pre_call", "post_call", "during_call"] | list[str] | None = None,
        default_on: bool = False,
        **kwargs: Unpack[_GuardrailOptions],
    ) -> None:
        _event_hook: GuardrailEventHooks | list[GuardrailEventHooks] | None = None
        if event_hook is not None:
            if isinstance(event_hook, list):
                _event_hook = [GuardrailEventHooks(hook) for hook in event_hook]
            else:
                _event_hook = GuardrailEventHooks(event_hook)
        self.block_salary_questions = block_salary_questions
        self.salary_block_message = salary_block_message
        super().__init__(  # pyright: ignore[reportUnknownMemberType]  # config kwargs are untyped
            guardrail_name=guardrail_name or "sensitive-topic-guard",
            supported_event_hooks=[GuardrailEventHooks.pre_call],
            event_hook=_event_hook or GuardrailEventHooks.pre_call,
            default_on=default_on,
            **kwargs,
        )

    @staticmethod
    def _detect(text: str) -> tuple[str, ...]:
        lowered = text.lower()
        if any(term in lowered for term in _SALARY_TERMS) and any(cue in lowered for cue in _QUESTION_CUES):
            return ("salary_question",)
        rules: list[str] = []
        if any(topic in lowered for topic in _FINANCE_TOPICS):
            rules.append("finance_topic")
        if any(topic in lowered for topic in _HR_TOPICS):
            rules.append("hr_topic")
        return tuple(rules)

    def _raise_salary_block(self, rules: tuple[str, ...]) -> None:
        raise HTTPException(
            status_code=400,
            detail={
                "error": {
                    "message": self.salary_block_message,
                    "type": "sensitive_topic_guard",
                    "param": None,
                    "code": "400",
                    "litellm_guardrail_name": self.guardrail_name,
                    "litellm_guardrail_rules": list(rules),
                }
            },
        )

    async def apply_guardrail(
        self,
        inputs: GenericGuardrailAPIInputs,
        request_data: dict[str, object],
        input_type: Literal["request", "response"],
        logging_obj: LiteLLMLoggingObj | None = None,
    ) -> GenericGuardrailAPIInputs:
        if input_type != "request":
            return inputs
        texts: Final = user_side_texts(inputs, request_data)
        if not texts:
            return inputs
        rules: Final = frozenset(rule for text in texts for rule in self._detect(text))
        if self.block_salary_questions and "salary_question" in rules:
            self._raise_salary_block(("salary_question",))
        if not rules:
            return inputs
        route_model = self.sensitive_data_route_to_model
        if route_model and request_data.get("model") == route_model:
            return inputs
        self.handle_sensitive_data_detection(request_data, {"rules": sorted(rules), "guardrail": self.guardrail_name})
        return inputs
