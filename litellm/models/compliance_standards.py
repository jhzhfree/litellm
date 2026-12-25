from datetime import datetime
from typing import Literal

from pydantic import ConfigDict, Field

from litellm.types.llms.base import LiteLLMBaseModel

KeywordSourceFormat = Literal["text", "json", "yaml"]


class ComplianceStandardToggle(LiteLLMBaseModel):
    model_config = ConfigDict(frozen=True)

    standard_id: str
    enabled: bool
    updated_at: datetime | None = None


class GuardrailKeywordLibrary(LiteLLMBaseModel):
    model_config = ConfigDict(frozen=True)

    id: str
    language: Literal["zh", "en"]
    standard_id: str | None = None
    category: str
    keywords: tuple[str, ...] = Field(default_factory=tuple)
    source_url: str | None = None
    source_format: KeywordSourceFormat | None = None
    version: str | None = None
    last_updated_at: datetime | None = None
    enabled: bool = True
    created_at: datetime | None = None
    updated_at: datetime | None = None


class KeywordLibraryUpsert(LiteLLMBaseModel):
    model_config = ConfigDict(frozen=True)

    language: Literal["zh", "en"]
    standard_id: str | None = None
    category: str
    keywords: tuple[str, ...] = Field(default_factory=tuple)
    source_url: str | None = None
    source_format: KeywordSourceFormat | None = None
    version: str | None = None
    enabled: bool = True


class StandardToggleUpdate(LiteLLMBaseModel):
    model_config = ConfigDict(frozen=True)

    enabled: bool
