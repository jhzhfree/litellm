from fastapi import Depends, FastAPI, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field

from cockpit.auth import (
    JwksKeyProvider,
    KeyClaimsProvider,
    NoKeys,
    get_cockpit_settings,
    get_key_provider,
    require_admin,
)
from cockpit.publisher import CoreConfigClient, HttpCoreConfigClient
from cockpit.settings import CockpitSettings
from cockpit.store import ConfigSnapshot, ConfigStore


class ConfigUpdateRequest(BaseModel):
    model_config = ConfigDict(frozen=True)

    config: dict[str, object] = Field(default_factory=dict)
    publish: bool = True


class ConfigRollbackRequest(BaseModel):
    model_config = ConfigDict(frozen=True)

    revision: int
    publish: bool = True


def create_app(
    settings: CockpitSettings | None = None,
    *,
    store: ConfigStore | None = None,
    publisher: CoreConfigClient | None = None,
    keys: KeyClaimsProvider | None = None,
) -> FastAPI:
    resolved: CockpitSettings = settings or CockpitSettings.from_env()
    active_store: ConfigStore = store or ConfigStore(resolved.data_dir)
    active_publisher: CoreConfigClient = publisher or HttpCoreConfigClient(resolved.core_url)
    active_keys: KeyClaimsProvider = keys or (JwksKeyProvider(resolved.jwks_url) if resolved.jwks_url else NoKeys())

    app = FastAPI(title="Cockpit System Config")
    app.dependency_overrides[get_cockpit_settings] = lambda: resolved
    app.dependency_overrides[get_key_provider] = lambda: active_keys

    async def _publish(snapshot: ConfigSnapshot, token: str) -> None:
        if not token:
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Internal token not configured")
        try:
            await active_publisher.push(snapshot, token)
        except Exception as exc:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Failed to push config to core") from exc

    @app.get("/healthz")
    async def healthz() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/cockpit/api/v1/config")
    async def get_config(_: str = Depends(require_admin)) -> dict[str, object]:
        return (await active_store.load()).to_dict()

    @app.put("/cockpit/api/v1/config")
    async def put_config(
        request: ConfigUpdateRequest,
        updated_by: str = Depends(require_admin),
        cfg: CockpitSettings = Depends(get_cockpit_settings),  # noqa: B008  # FastAPI dependency injection
    ) -> dict[str, object]:
        snapshot = await active_store.save(request.config, updated_by)
        if request.publish:
            await _publish(snapshot, cfg.internal_token)
        return snapshot.to_dict()

    @app.post("/cockpit/api/v1/config/rollback")
    async def rollback_config(
        request: ConfigRollbackRequest,
        updated_by: str = Depends(require_admin),
        cfg: CockpitSettings = Depends(get_cockpit_settings),  # noqa: B008  # FastAPI dependency injection
    ) -> dict[str, object]:
        try:
            snapshot = await active_store.rollback(request.revision, updated_by)
        except KeyError as exc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Revision not found") from exc
        if request.publish:
            await _publish(snapshot, cfg.internal_token)
        return snapshot.to_dict()

    @app.get("/cockpit/api/v1/config/revisions")
    async def get_revisions(_: str = Depends(require_admin)) -> dict[str, object]:
        return {"revisions": list(await active_store.history())}

    return app


app = create_app()
