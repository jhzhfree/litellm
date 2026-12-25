from typing import TYPE_CHECKING, Final

from litellm.models.compliance_standards import (
    ComplianceStandardToggle,
    GuardrailKeywordLibrary,
    KeywordLibraryUpsert,
)
from litellm.repositories.base_repository import BaseRepository
from litellm.repositories.prisma_protocols import TableActions
from litellm.repositories.table_repositories import PrismaTableRepository

if TYPE_CHECKING:
    from prisma import models as prisma_models


class _ComplianceStandardTable(PrismaTableRepository["prisma_models.LiteLLM_ComplianceStandard"]):
    table_name = "litellm_compliancestandard"


class _GuardrailKeywordLibraryTable(PrismaTableRepository["prisma_models.LiteLLM_GuardrailKeywordLibrary"]):
    table_name = "litellm_guardrailkeywordlibrary"


class ComplianceStandardRepository(BaseRepository[ComplianceStandardToggle]):
    @property
    def table(self) -> TableActions["prisma_models.LiteLLM_ComplianceStandard"]:
        return _ComplianceStandardTable(self._prisma_client).table

    @property
    def model_class(self) -> type[ComplianceStandardToggle]:
        return ComplianceStandardToggle

    async def set_enabled(self, standard_id: str, enabled: bool) -> ComplianceStandardToggle:
        record: Final = await self.table.upsert(
            where={"standard_id": standard_id},
            data={
                "create": {"standard_id": standard_id, "enabled": enabled},
                "update": {"enabled": enabled},
            },
        )
        model: Final = self._to_model(record)
        assert model is not None
        return model

    async def find_all(self) -> tuple[ComplianceStandardToggle, ...]:
        records: Final = await self.table.find_many()
        return tuple(self._to_model(record) for record in records if record is not None)


class GuardrailKeywordLibraryRepository(BaseRepository[GuardrailKeywordLibrary]):
    @property
    def table(self) -> TableActions["prisma_models.LiteLLM_GuardrailKeywordLibrary"]:
        return _GuardrailKeywordLibraryTable(self._prisma_client).table

    @property
    def model_class(self) -> type[GuardrailKeywordLibrary]:
        return GuardrailKeywordLibrary

    async def find_by_language(self, language: str) -> tuple[GuardrailKeywordLibrary, ...]:
        records: Final = await self.table.find_many(where={"language": language, "enabled": True})
        return tuple(self._to_model(record) for record in records if record is not None)

    async def upsert_library(self, payload: KeywordLibraryUpsert) -> GuardrailKeywordLibrary:
        data: Final = {
            "language": payload.language,
            "standard_id": payload.standard_id,
            "category": payload.category,
            "keywords": list(payload.keywords),
            "source_url": payload.source_url,
            "source_format": payload.source_format,
            "version": payload.version,
            "enabled": payload.enabled,
        }
        record: Final = await self.table.upsert(
            where={"language_category": {"language": payload.language, "category": payload.category}},
            data={"create": data, "update": data},
        )
        model: Final = self._to_model(record)
        assert model is not None
        return model

    async def delete_by_id(self, library_id: str) -> bool:
        deleted: Final = await self.table.delete(where={"id": library_id})
        return deleted is not None
