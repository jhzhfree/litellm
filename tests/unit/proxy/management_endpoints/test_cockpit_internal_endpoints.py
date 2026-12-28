import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from litellm.proxy.management_endpoints.cockpit_internal_endpoints import (
    CONFIG_TYPE,
    CockpitConfigPush,
    apply_cockpit_config,
    require_internal_token,
)


class _FakeConfigOverridesTable:
    def __init__(self) -> None:
        self.row: object = None

    async def find_unique(self, where: dict[str, str]) -> object:
        assert where == {"config_type": CONFIG_TYPE}
        return self.row

    async def upsert(self, *, where: dict[str, str], data: dict[str, object]) -> object:
        assert where == {"config_type": CONFIG_TYPE}
        config_value = data["create"]["config_value"]
        assert isinstance(config_value, str)
        self.row = SimpleNamespace(config_value=config_value)
        return self.row


def test_internal_token_rejects_missing_mismatch_and_accepts_match(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("COCKPIT_INTERNAL_TOKEN", "shared-secret")
    require_internal_token("shared-secret")
    for bad in (None, "", "wrong-secret"):
        with pytest.raises(HTTPException) as exc:
            require_internal_token(bad)
        assert exc.value.status_code == 403


def test_internal_token_requires_configuration(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("COCKPIT_INTERNAL_TOKEN", "")
    with pytest.raises(HTTPException) as exc:
        require_internal_token("anything")
    assert exc.value.status_code == 403


@pytest.mark.asyncio
async def test_apply_cockpit_config_rejects_stale_revision_and_applies_newer() -> None:
    table = _FakeConfigOverridesTable()
    first = CockpitConfigPush(revision=3, config={"timezone": "Asia/Shanghai"}, updated_by="alice")
    result = await apply_cockpit_config(table, first)
    assert result.applied is True
    assert result.revision == 3
    assert json.loads(table.row.config_value)["config"] == {"timezone": "Asia/Shanghai"}

    for stale in (1, 2, 3):
        result = await apply_cockpit_config(table, CockpitConfigPush(revision=stale, config={"timezone": "UTC"}))
        assert result.applied is False
        assert result.revision == 3
    assert json.loads(table.row.config_value)["config"] == {"timezone": "Asia/Shanghai"}

    newer = CockpitConfigPush(revision=4, config={"timezone": "UTC"}, updated_by="bob")
    result = await apply_cockpit_config(table, newer)
    assert result.applied is True
    assert result.revision == 4
    assert json.loads(table.row.config_value)["updated_by"] == "bob"
