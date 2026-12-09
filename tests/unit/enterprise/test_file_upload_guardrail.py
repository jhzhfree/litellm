from __future__ import annotations

import pytest
from fastapi import HTTPException

from custom.litellm_custom.file_upload_guardrail import FileUploadGuardrail
from litellm.types.utils import GenericGuardrailAPIInputs


def _guardrail() -> FileUploadGuardrail:
    return FileUploadGuardrail(guardrail_name="file-upload-guard", default_on=True)


@pytest.mark.parametrize(
    ("request_data", "inputs"),
    [
        (
            {"messages": [{"role": "user", "content": [{"type": "file", "file": {"filename": "a.pdf"}}]}]},
            GenericGuardrailAPIInputs(),
        ),
        (
            {"messages": [{"role": "user", "content": "data:application/pdf;base64,JVBERi0x"}]},
            GenericGuardrailAPIInputs(),
        ),
        ({"file_ids": ["file-123"]}, GenericGuardrailAPIInputs()),
        ({"endpoint": "/v1/files"}, GenericGuardrailAPIInputs()),
        (
            {"messages": [{"role": "user", "content": "看一下这张图"}]},
            GenericGuardrailAPIInputs(images=["data:image/png;base64,iVBOR"]),
        ),
    ],
)
async def test_file_content_and_upload_endpoints_are_blocked(
    request_data: dict[str, object], inputs: GenericGuardrailAPIInputs
) -> None:
    guardrail = _guardrail()
    with pytest.raises(HTTPException) as excinfo:
        await guardrail.apply_guardrail(inputs, request_data, "request")
    assert excinfo.value.status_code == 400
    assert "file_upload_guard" in str(excinfo.value.detail)


async def test_plain_link_without_upload_is_allowed() -> None:
    guardrail = _guardrail()
    inputs = GenericGuardrailAPIInputs(texts=["参考 https://example.com/docs"])
    request_data: dict[str, object] = {"messages": [{"role": "user", "content": "参考 https://example.com/docs"}]}
    result = await guardrail.apply_guardrail(inputs, request_data, "request")
    assert result is inputs
