from __future__ import annotations

from collections.abc import Iterator, Mapping
from typing import Final

from litellm.types.utils import GenericGuardrailAPIInputs

_FILE_CONTENT_TYPES: Final[frozenset[str]] = frozenset(
    {"file", "image", "image_url", "input_image", "document"}
)
_FILE_PART_KEYS: Final[frozenset[str]] = frozenset(
    {"file", "file_id", "file_data", "filename", "image", "image_url", "input_image"}
)
_INLINE_DATA_PREFIXES: Final[tuple[str, ...]] = ("data:application/", "data:image/")
_FILE_REQUEST_KEYS: Final[frozenset[str]] = frozenset({"file", "files", "file_ids", "attachments"})


def as_mapping(value: object) -> dict[str, object] | None:
    if isinstance(value, dict):
        return value  # pyright: ignore[reportUnknownVariableType, reportReturnType]  # JSON payloads are untyped
    return None


def _content_parts(content: object) -> Iterator[object]:
    if isinstance(content, str):
        yield content
    elif isinstance(content, list):
        yield from content


def user_side_texts(
    inputs: GenericGuardrailAPIInputs,
    request_data: Mapping[str, object],
) -> tuple[str, ...]:
    messages = request_data.get("messages")
    texts: list[str] = []
    if isinstance(messages, list):
        for message in messages:  # pyright: ignore[reportUnknownVariableType]  # JSON payloads are untyped
            mapped = as_mapping(message)  # pyright: ignore[reportUnknownArgumentType]  # JSON payloads are untyped
            if mapped is None or mapped.get("role") == "system":
                continue
            texts.extend(
                part for part in _content_parts(mapped.get("content")) if isinstance(part, str) and part
            )
    if texts:
        return tuple(texts)
    return tuple(text for text in inputs.get("texts", []) if text)


def _has_inline_data(value: object) -> bool:
    if not isinstance(value, str):
        return False
    return value.lower().lstrip().startswith(_INLINE_DATA_PREFIXES)


def _part_has_file(part: object) -> bool:
    mapped = as_mapping(part)
    if mapped is None:
        return _has_inline_data(part)
    if str(mapped.get("type", "")).lower() in _FILE_CONTENT_TYPES:
        return True
    if any(mapped.get(key) for key in _FILE_PART_KEYS):
        return True
    return any(_has_inline_data(value) for value in mapped.values())


def has_file_content(
    inputs: GenericGuardrailAPIInputs,
    request_data: Mapping[str, object],
) -> bool:
    if inputs.get("images"):
        return True
    if any(request_data.get(key) for key in _FILE_REQUEST_KEYS):
        return True
    messages = request_data.get("messages")
    if not isinstance(messages, list):
        return False
    for message in messages:  # pyright: ignore[reportUnknownVariableType]  # JSON payloads are untyped
        mapped = as_mapping(message)  # pyright: ignore[reportUnknownArgumentType]  # JSON payloads are untyped
        if mapped is None:
            continue
        for part in _content_parts(mapped.get("content")):
            if _part_has_file(part):
                return True
    return False
