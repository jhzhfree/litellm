from __future__ import annotations

from collections.abc import Iterator, Mapping
from typing import TYPE_CHECKING, Final, Literal

from fastapi import HTTPException
from typing_extensions import TypedDict, Unpack

from litellm.integrations.custom_guardrail import CustomGuardrail
from litellm.types.guardrails import GuardrailEventHooks
from litellm.types.utils import GenericGuardrailAPIInputs

from .guardrail_text import as_mapping

if TYPE_CHECKING:
    from litellm.litellm_core_utils.litellm_logging import Logging as LiteLLMLoggingObj

_BLOCKED_TOOLS: Final[frozenset[str]] = frozenset(
    {
        "web_search", "web_search_preview", "search_web", "google_search", "tavily_search", "brave_search",
        "web_fetch", "fetch_url", "url_fetch", "open_url", "visit_webpage", "browser", "browse_web",
        "web_browser", "http_request", "http_get", "http_post", "requests_get", "requests_post",
    }
)


class _GuardrailOptions(TypedDict, total=False, extra_items=object):
    pass


def _normalize_tool_name(value: str) -> str:
    return value.strip().lower().split(".")[-1].replace("-", "_")


def _tool_names(value: object) -> Iterator[str]:
    if isinstance(value, str):
        yield value
    elif isinstance(value, list):
        for item in value:  # pyright: ignore[reportUnknownVariableType]  # tool payloads are untyped
            yield from _tool_names(item)  # pyright: ignore[reportUnknownArgumentType]  # tool payloads are untyped
    else:
        mapped = as_mapping(value)
        if mapped is None:
            return
        for key in ("function", "tool"):
            nested = as_mapping(mapped.get(key))
            nested_name = nested.get("name") if nested is not None else None
            if isinstance(nested_name, str):
                yield nested_name
        name = mapped.get("name")
        tool_type = mapped.get("type")
        if isinstance(name, str):
            yield name
        if isinstance(tool_type, str):
            yield tool_type


class ExternalAccessGuardrail(CustomGuardrail):
    def __init__(
        self,
        guardrail_name: str | None = None,
        block_message: str = "该请求使用了联网工具，已被网关拦截，禁止访问外网。",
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
        self.block_message = block_message
        super().__init__(  # pyright: ignore[reportUnknownMemberType]  # config kwargs are untyped
            guardrail_name=guardrail_name or "external-access-guard",
            supported_event_hooks=[GuardrailEventHooks.pre_call],
            event_hook=_event_hook or GuardrailEventHooks.pre_call,
            default_on=default_on,
            **kwargs,
        )

    @staticmethod
    def _detect(inputs: GenericGuardrailAPIInputs, request_data: Mapping[str, object]) -> tuple[str, ...]:
        rules: list[str] = []
        if request_data.get("web_search_options") is not None:
            rules.append("web_search_options")
        candidates: tuple[object, ...] = (
            request_data.get("tools"),
            request_data.get("tool_calls"),
            inputs.get("tools"),
            inputs.get("tool_calls"),
        )
        for candidate in candidates:
            names: tuple[str, ...] = tuple(_normalize_tool_name(name) for name in _tool_names(candidate))
            if any(name in _BLOCKED_TOOLS for name in names):
                rules.append("network_tool")
                break
        return tuple(rules)

    def _raise_block(self, rules: tuple[str, ...]) -> None:
        raise HTTPException(
            status_code=400,
            detail={
                "error": {
                    "message": self.block_message,
                    "type": "external_access_guard",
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
        rules: Final = self._detect(inputs, request_data)
        if rules:
            self._raise_block(rules)
        return inputs
