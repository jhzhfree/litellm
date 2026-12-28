import asyncio
import time
from dataclasses import replace
from pathlib import Path
from typing import Final

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from cockpit.auth import KeyClaimsProvider
from cockpit.main import create_app
from cockpit.settings import CockpitSettings
from cockpit.store import ConfigSnapshot, ConfigStore

ISSUER: Final = "http://keycloak/realms/company"
AUDIENCE: Final = "ai-governance-gateway"
_KEY: Final = rsa.generate_private_key(public_exponent=65537, key_size=2048)
_PUBLIC_PEM: Final = _KEY.public_key().public_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PublicFormat.SubjectPublicKeyInfo,
)


def _settings(data_dir: str) -> CockpitSettings:
    return CockpitSettings(
        port=4002,
        host="127.0.0.1",
        data_dir=data_dir,
        core_url="http://core:4000",
        internal_token="shared-secret",
        jwks_url=f"{ISSUER}/protocol/openid-connect/certs",
        jwt_issuer=ISSUER,
        jwt_audience=AUDIENCE,
        admin_role="admin",
    )


class _FakeKeys:
    def get_signing_key(self, token: str) -> object:
        return _PUBLIC_PEM


class _FakePublisher:
    def __init__(self) -> None:
        self.pushed: list[ConfigSnapshot] = []

    async def push(self, snapshot: ConfigSnapshot, token: str) -> None:
        assert token == "shared-secret"
        self.pushed.append(snapshot)


def _token(roles: list[str], *, subject: str = "alice") -> str:
    now = int(time.time())
    return jwt.encode(
        {
            "sub": subject,
            "iss": ISSUER,
            "aud": AUDIENCE,
            "exp": now + 600,
            "realm_access": {"roles": roles},
        },
        _KEY,
        algorithm="RS256",
    )


def _client(
    tmp_path: Path,
    *,
    keys: KeyClaimsProvider | None = None,
    publisher: _FakePublisher | None = None,
    settings: CockpitSettings | None = None,
) -> tuple[TestClient, _FakePublisher]:
    cfg = settings or _settings(str(tmp_path))
    pub = publisher or _FakePublisher()
    key_provider: KeyClaimsProvider = keys or _FakeKeys()
    app = create_app(cfg, publisher=pub, keys=key_provider)
    return TestClient(app), pub


def test_versioned_store_persists_and_rolls_back(tmp_path: Path) -> None:
    store = ConfigStore(str(tmp_path))
    assert asyncio.run(store.load()).revision == 0

    r1 = asyncio.run(store.save({"timezone": "Asia/Shanghai"}, "alice"))
    r2 = asyncio.run(store.save({"timezone": "UTC"}, "bob"))
    assert (r1.revision, r2.revision) == (1, 2)

    reloaded = ConfigStore(str(tmp_path))
    assert asyncio.run(reloaded.load()).config == {"timezone": "UTC"}
    rolled = asyncio.run(reloaded.rollback(1, "carol"))
    assert rolled.revision == 3
    assert rolled.config == {"timezone": "Asia/Shanghai"}
    assert rolled.updated_by == "carol"
    assert [item["revision"] for item in asyncio.run(reloaded.history())] == [1, 2, 3]


def test_config_requires_admin_and_publishes_on_save(tmp_path: Path) -> None:
    client, publisher = _client(tmp_path)
    assert client.get("/healthz").status_code == 200

    assert client.get("/cockpit/api/v1/config").status_code == 401
    assert client.get("/cockpit/api/v1/config", headers={"Authorization": f"Bearer {_token(['user'])}"}).status_code == 403

    headers = {"Authorization": f"Bearer {_token(['admin'])}"}
    assert client.get("/cockpit/api/v1/config", headers=headers).json()["revision"] == 0

    response = client.put("/cockpit/api/v1/config", json={"config": {"timezone": "Asia/Shanghai"}}, headers=headers)
    assert response.status_code == 200
    assert response.json()["revision"] == 1
    assert response.json()["updated_by"] == "alice"
    assert len(publisher.pushed) == 1
    assert publisher.pushed[0].config == {"timezone": "Asia/Shanghai"}

    no_publish = client.put(
        "/cockpit/api/v1/config", json={"config": {"timezone": "UTC"}, "publish": False}, headers=headers
    )
    assert no_publish.status_code == 200
    assert no_publish.json()["revision"] == 2
    assert len(publisher.pushed) == 1

    rollback = client.post("/cockpit/api/v1/config/rollback", json={"revision": 1}, headers=headers)
    assert rollback.status_code == 200
    assert rollback.json()["revision"] == 3
    assert rollback.json()["config"] == {"timezone": "Asia/Shanghai"}
    assert len(publisher.pushed) == 2

    assert client.post("/cockpit/api/v1/config/rollback", json={"revision": 999}, headers=headers).status_code == 404
    assert len(client.get("/cockpit/api/v1/config/revisions", headers=headers).json()["revisions"]) == 3


def test_update_without_token_fails_before_saving(tmp_path: Path) -> None:
    cfg = _settings(str(tmp_path))
    empty_token = replace(cfg, internal_token="")
    client, publisher = _client(tmp_path, settings=empty_token)
    headers = {"Authorization": f"Bearer {_token(['admin'])}"}
    response = client.put("/cockpit/api/v1/config", json={"config": {"a": 1}}, headers=headers)
    assert response.status_code == 503
    assert len(publisher.pushed) == 0
