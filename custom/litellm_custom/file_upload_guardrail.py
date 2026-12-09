from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Final, Literal

from fastapi import HTTPException
from typing_extensions import TypedDict, Unpack

from litellm.integrations.custom_guardrail import CustomGuardrail
from litellm.types.guardrails import GuardrailEventHooks
from litellm.types.utils import GenericGuardrailAPIInputs

from .guardrail_text import has_file_content

if TYPE_CHECKING:
    from litellm.litellm_core_utils.litellm_logging import Logging as LiteLLMLoggingObj

_FILE_ENDPOINTS: Final[frozenset[str]] = frozenset({"/files", "/v1/files", "/v1/files/", "/files/"})


class _GuardrailOptions(TypedDict, total=False, extra_items=object):
    pass


class FileUploadGuardrail(CustomGuardrail):
    def __init__(
        self,
        guardrail_name: str | None = None,
        block_message: str = "该请求包含文件内容或文件上传，已被网关拦截，禁止上传文件。",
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
            guardrail_name=guardrail_name or "file-upload-guard",
            supported_event_hooks=[GuardrailEventHooks.pre_call],
            event_hook=_event_hook or GuardrailEventHooks.pre_call,
            default_on=default_on,
            **kwargs,
        )

    @staticmethod
    def _detect(inputs: GenericGuardrailAPIInputs, request_data: Mapping[str, object]) -> tuple[str, ...]:
        rules: list[str] = []
        endpoint: Final = str(request_data.get("endpoint") or "")
        if endpoint.rstrip("/") in {path.rstrip("/") for path in _FILE_ENDPOINTS}:
            rules.append("file_endpoint")
        if has_file_content(inputs, request_data):
            rules.append("file_content")
        return tuple(rules)

    def _raise_block(self, rules: tuple[str, ...]) -> None:
        raise HTTPException(
            status_code=400,
            detail={
                "error": {
                    "message": self.block_message,
                    "type": "file_upload_guard",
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
