import hmac
import os
from typing import Final, Protocol

from fastapi import APIRouter, Header, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field

from litellm._logging import verbose_proxy_logger
from litellm.litellm_core_utils.safe_json_dumps import safe_dumps
from litellm.proxy.management_endpoints.config_override_endpoints import parse_config_value
from litellm.repositories.table_repositories import ConfigOverridesRepository

CONFIG_TYPE: Final = "cockpit_system_config"
TOKEN_HEADER: Final = "X-Cockpit-Internal-Token"

router: Final = APIRouter()


class CockpitConfigPush(BaseModel):
    model_config = ConfigDict(frozen=True)

    revision: int = Field(ge=1)
    config: dict[str, object] = Field(default_factory=dict)
    updated_by: str = ""
    updated_at: str = ""


class CockpitConfigPushResult(BaseModel):
    model_config = ConfigDict(frozen=True)

    applied: bool
    revision: int


class _ConfigOverridesTable(Protocol):
    async def find_unique(self, where: dict[str, str]) -> object: ...

    async def upsert(self, *, where: dict[str, str], data: dict[str, object]) -> object: ...


def require_internal_token(token: str | None) -> None:
    expected: Final = os.getenv("COCKPIT_INTERNAL_TOKEN", "")
    if not expected or token is None or not hmac.compare_digest(token, expected):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid internal token")


async def apply_cockpit_config(table: _ConfigOverridesTable, payload: CockpitConfigPush) -> CockpitConfigPushResult:
    existing = await table.find_unique(where={"config_type": CONFIG_TYPE})
    current_revision = 0
    if existing is not None:
        raw = getattr(existing, "config_value", None)
        value = parse_config_value(raw) if isinstance(raw, (str, dict)) else {}
        candidate = value.get("revision")
        if isinstance(candidate, int):
            current_revision = candidate

    if payload.revision <= current_revision:
        return CockpitConfigPushResult(applied=False, revision=current_revision)

    stored = {
        "revision": payload.revision,
        "config": payload.config,
        "updated_by": payload.updated_by,
        "updated_at": payload.updated_at,
    }
    config_value = safe_dumps(stored)
    await table.upsert(
        where={"config_type": CONFIG_TYPE},
        data={
            "create": {"config_type": CONFIG_TYPE, "config_value": config_value},
            "update": {"config_value": config_value},
        },
    )
    verbose_proxy_logger.info("Applied cockpit system config revision %s", payload.revision)
    return CockpitConfigPushResult(applied=True, revision=payload.revision)


@router.post(
    "/internal/v1/cockpit/config",
    tags=["internal"],
    response_model=CockpitConfigPushResult,
)
async def receive_cockpit_config(
    payload: CockpitConfigPush,
    x_cockpit_internal_token: str | None = Header(default=None),
) -> CockpitConfigPushResult:
    """Accept an authoritative system config snapshot pushed from cockpit.

    The core stores the snapshot under a dedicated ``LiteLLM_ConfigOverrides``
    key that management endpoints cannot edit, and rejects stale revisions so
    out-of-order pushes never overwrite newer config.
    """
    require_internal_token(x_cockpit_internal_token)

    from litellm.proxy.proxy_server import prisma_client

    if prisma_client is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Prisma client not initialized")

    table = ConfigOverridesRepository(prisma_client).table
    return await apply_cockpit_config(table, payload)
