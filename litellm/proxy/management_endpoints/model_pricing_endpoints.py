from collections.abc import Mapping
from dataclasses import dataclass
from types import MappingProxyType
from typing import Final, Protocol

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field

from litellm import utils
from litellm._logging import verbose_proxy_logger
from litellm.litellm_core_utils.get_model_cost_map import (
    adopt_model_cost_map,  # pyright: ignore[reportUnknownVariableType]  # cost map host uses a bare dict
    model_cost_inputs,
)
from litellm.proxy._types import LitellmUserRoles, UserAPIKeyAuth
from litellm.proxy.auth.user_api_key_auth import user_api_key_auth
from litellm.proxy.utils import PrismaClient
from litellm.repositories.table_repositories import ConfigOverridesRepository
from litellm.types.utils import LlmProvidersSet

CONFIG_TYPE: Final = "model_pricing_overrides"
TOKENS_PER_MILLION: Final = 1_000_000

router: Final = APIRouter()


class ModelPricingOverride(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    provider: str = Field(min_length=1, max_length=64)
    model: str = Field(min_length=1, max_length=256)
    input_cost_per_million: float = Field(ge=0, allow_inf_nan=False)
    output_cost_per_million: float = Field(ge=0, allow_inf_nan=False)
    cache_read_cost_per_million: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    cache_creation_cost_per_million: float | None = Field(default=None, ge=0, allow_inf_nan=False)

    @property
    def key(self) -> str:
        return f"{self.provider}/{self.model}"

    def registration(self) -> dict[str, object]:
        optional_rates: Final = tuple(
            (field, value / TOKENS_PER_MILLION)
            for field, value in (
                ("cache_read_input_token_cost", self.cache_read_cost_per_million),
                ("cache_creation_input_token_cost", self.cache_creation_cost_per_million),
            )
            if value is not None
        )
        return {
            "input_cost_per_token": self.input_cost_per_million / TOKENS_PER_MILLION,
            "output_cost_per_token": self.output_cost_per_million / TOKENS_PER_MILLION,
            "litellm_provider": self.provider,
            **dict(optional_rates),
        }


class ModelPricingDocument(BaseModel):
    model_config = ConfigDict(frozen=True)

    revision: int = Field(default=0, ge=0)
    overrides: tuple[ModelPricingOverride, ...] = ()


class ModelPricingListResponse(BaseModel):
    model_config = ConfigDict(frozen=True)

    revision: int
    overrides: list[ModelPricingOverride]


class _PricingTable(Protocol):
    async def find_unique(self, where: dict[str, str]) -> object: ...

    async def upsert(self, *, where: dict[str, str], data: dict[str, object]) -> object: ...


@dataclass(frozen=True, slots=True)
class _AppliedPricing:
    revision: int
    overrides: Mapping[str, ModelPricingOverride]


class _CurrentPricing:
    applied: _AppliedPricing = _AppliedPricing(revision=0, overrides=MappingProxyType({}))


def normalize_override(entry: ModelPricingOverride) -> ModelPricingOverride:
    provider: Final = entry.provider.strip().lower()
    model: Final = entry.model.strip()
    if provider not in LlmProvidersSet:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Unknown provider: {provider}")
    if not model or model.startswith("/") or model.endswith("/"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Model name must not start or end with '/'")
    if entry.provider != provider or entry.model != model:
        return entry.model_copy(update={"provider": provider, "model": model})
    return entry


def parse_pricing_document(raw: object) -> ModelPricingDocument:
    if isinstance(raw, str):
        try:
            return ModelPricingDocument.model_validate_json(raw)
        except ValueError:
            return ModelPricingDocument()
    if isinstance(raw, Mapping):
        try:
            return ModelPricingDocument.model_validate(raw)
        except ValueError:
            return ModelPricingDocument()
    return ModelPricingDocument()


def with_override(doc: ModelPricingDocument, entry: ModelPricingOverride) -> ModelPricingDocument:
    kept: Final = tuple(item for item in doc.overrides if item.key != entry.key)
    return doc.model_copy(
        update={
            "revision": doc.revision + 1,
            "overrides": tuple(sorted((*kept, entry), key=lambda item: item.key)),
        }
    )


def without_override(doc: ModelPricingDocument, provider: str, model: str) -> ModelPricingDocument:
    target: Final = f"{provider.strip().lower()}/{model.strip()}"
    kept: Final = tuple(item for item in doc.overrides if item.key != target)
    if len(kept) == len(doc.overrides):
        return doc
    return doc.model_copy(update={"revision": doc.revision + 1, "overrides": kept})


async def read_pricing_document(table: _PricingTable) -> ModelPricingDocument:
    row: Final = await table.find_unique(where={"config_type": CONFIG_TYPE})
    raw: Final = getattr(row, "config_value", None) if row is not None else None
    return parse_pricing_document(raw)


async def save_pricing_document(table: _PricingTable, doc: ModelPricingDocument) -> ModelPricingDocument:
    payload: Final = doc.model_dump_json()
    await table.upsert(
        where={"config_type": CONFIG_TYPE},
        data={
            "create": {"config_type": CONFIG_TYPE, "config_value": payload},
            "update": {"config_value": payload},
        },
    )
    return doc


def _apply_registrations(overrides: Mapping[str, ModelPricingOverride]) -> None:
    if not overrides:
        return
    entries: Final = {entry.key: entry.registration() for entry in overrides.values()}
    utils.register_model(  # pyright: ignore[reportUnknownMemberType]  # register_model uses a bare dict annotation
        entries, persist_across_reloads=False, add_to_provider_model_sets=False
    )


def _replay_pricing_overrides() -> None:
    _apply_registrations(_CurrentPricing.applied.overrides)


utils.add_live_deployment_replay(_replay_pricing_overrides)


def apply_pricing_document(doc: ModelPricingDocument) -> None:
    current: Final = _CurrentPricing.applied
    if doc.revision <= current.revision and doc.overrides == tuple(current.overrides.values()):
        return
    target: Final = MappingProxyType({entry.key: entry for entry in doc.overrides})
    removed: Final = frozenset(current.overrides) - frozenset(target)
    _CurrentPricing.applied = _AppliedPricing(revision=doc.revision, overrides=target)
    if removed:
        adopt_model_cost_map(dict(model_cost_inputs.installed_table()))
    _apply_registrations(target)


async def sync_pricing_overrides(prisma_client: PrismaClient) -> ModelPricingDocument:
    table: Final = ConfigOverridesRepository(prisma_client).table
    doc: Final = await read_pricing_document(table)
    apply_pricing_document(doc)
    return doc


def _require_admin(user_api_key_dict: UserAPIKeyAuth) -> None:
    if user_api_key_dict.user_role != LitellmUserRoles.PROXY_ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access denied. Admin role required. Current role: {user_api_key_dict.user_role}",
        )


def _list_response(doc: ModelPricingDocument) -> ModelPricingListResponse:
    return ModelPricingListResponse(revision=doc.revision, overrides=list(doc.overrides))


@router.get(
    "/model/pricing",
    tags=["Cost Tracking"],
    response_model=ModelPricingListResponse,
)
async def get_model_pricing(
    user_api_key_dict: UserAPIKeyAuth = Depends(user_api_key_auth),  # pyright: ignore[reportArgumentType]  # auth dependency has an inferred object union
) -> ModelPricingListResponse:
    """List admin-configured per-provider model pricing overrides and apply the latest saved set."""
    _require_admin(user_api_key_dict)

    from litellm.proxy.proxy_server import prisma_client

    if prisma_client is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database connection not available")

    return _list_response(await sync_pricing_overrides(prisma_client))


@router.put(
    "/model/pricing",
    tags=["Cost Tracking"],
    response_model=ModelPricingListResponse,
)
async def put_model_pricing(
    payload: ModelPricingOverride,
    user_api_key_dict: UserAPIKeyAuth = Depends(user_api_key_auth),  # pyright: ignore[reportArgumentType]  # auth dependency has an inferred object union
) -> ModelPricingListResponse:
    """Create or replace the pricing override for one provider/model pair and apply it to live cost calculation."""
    _require_admin(user_api_key_dict)
    entry: Final = normalize_override(payload)

    from litellm.proxy.proxy_server import prisma_client

    if prisma_client is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database connection not available")

    table: Final = ConfigOverridesRepository(prisma_client).table
    current: Final = await read_pricing_document(table)
    updated: Final = await save_pricing_document(table, with_override(current, entry))
    apply_pricing_document(updated)
    verbose_proxy_logger.info("Updated model pricing override for %s", entry.key)
    return _list_response(updated)


@router.delete(
    "/model/pricing/{provider}/{model:path}",
    tags=["Cost Tracking"],
    response_model=ModelPricingListResponse,
)
async def delete_model_pricing(
    provider: str,
    model: str,
    user_api_key_dict: UserAPIKeyAuth = Depends(user_api_key_auth),  # pyright: ignore[reportArgumentType]  # auth dependency has an inferred object union
) -> ModelPricingListResponse:
    """Remove one provider/model pricing override, restoring catalog pricing for that pair."""
    _require_admin(user_api_key_dict)

    from litellm.proxy.proxy_server import prisma_client

    if prisma_client is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database connection not available")

    table: Final = ConfigOverridesRepository(prisma_client).table
    current: Final = await read_pricing_document(table)
    updated: Final = await save_pricing_document(table, without_override(current, provider, model))
    apply_pricing_document(updated)
    verbose_proxy_logger.info("Removed model pricing override for %s/%s", provider.strip().lower(), model.strip())
    return _list_response(updated)
