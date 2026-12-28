from typing import Final, Protocol

import httpx

from cockpit.store import ConfigSnapshot


class CoreConfigClient(Protocol):
    async def push(self, snapshot: ConfigSnapshot, token: str) -> None: ...


class HttpCoreConfigClient:
    def __init__(self, core_url: str, client: httpx.AsyncClient | None = None) -> None:
        self._url: Final = f"{core_url.rstrip('/')}/internal/v1/cockpit/config"
        self._client: Final = client

    async def push(self, snapshot: ConfigSnapshot, token: str) -> None:
        payload: dict[str, object] = {
            "revision": snapshot.revision,
            "config": dict(snapshot.config),
            "updated_by": snapshot.updated_by,
            "updated_at": snapshot.updated_at,
        }
        headers = {"X-Cockpit-Internal-Token": token}
        if self._client is not None:
            response = await self._client.post(self._url, json=payload, headers=headers)
            response.raise_for_status()
            return
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(self._url, json=payload, headers=headers)
            response.raise_for_status()
