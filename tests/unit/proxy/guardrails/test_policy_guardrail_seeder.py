import json
from pathlib import Path
from types import SimpleNamespace
from typing import Final

import pytest

from litellm.proxy.guardrails.policy_guardrail_seeder import (
    SEED_MARKER,
    load_policy_guardrail_definitions,
    seed_policy_guardrails,
)
from litellm.types.guardrails import SupportedGuardrailIntegrations

REPO_ROOT: Final = Path(__file__).resolve().parents[4]
POLICY_TEMPLATES: Final = REPO_ROOT / "deploy" / "policy_templates.json"
DEPLOY_CONFIG: Final = REPO_ROOT / "deploy" / "proxy_config.yaml"


class _ConfigTable:
    def __init__(self) -> None:
        self.rows: dict[str, object] = {}

    async def find_unique(self, where: dict[str, object]):
        row = self.rows.get(where["param_name"])
        return SimpleNamespace(**row) if row is not None else None

    async def upsert(self, where: dict[str, object], data: dict[str, object]):
        payload = data["create"] if where["param_name"] not in self.rows else data["update"]
        self.rows[where["param_name"]] = {"param_name": where["param_name"], **payload}


class _GuardrailTable:
    def __init__(self, existing: set[str]) -> None:
        self.existing = existing

    async def find_unique(self, where: dict[str, object]):
        return {"guardrail_name": where["guardrail_name"]} if where["guardrail_name"] in self.existing else None


class _FakeDb:
    def __init__(self, existing: set[str]) -> None:
        self.litellm_config = _ConfigTable()
        self.litellm_guardrailstable = _GuardrailTable(existing)


class _FakePrismaClient:
    def __init__(self, existing: set[str]) -> None:
        self.db = _FakeDb(existing)


def test_policy_guardrail_definitions_use_registered_providers():
    definitions = load_policy_guardrail_definitions(str(POLICY_TEMPLATES))
    assert definitions
    names = [d["guardrail_name"] for d in definitions]
    assert len(names) == len(set(names))
    registered_classes = set(DEPLOY_CONFIG.read_text(encoding="utf-8").splitlines())
    custom_classes = {line.strip().lstrip("- ").strip() for line in registered_classes if "custom.litellm_custom." in line}
    builtin_providers = {provider.value for provider in SupportedGuardrailIntegrations}
    for definition in definitions:
        params = definition["litellm_params"]
        provider = params["guardrail"]
        assert provider in builtin_providers or provider in custom_classes
        if provider == "litellm_content_filter":
            assert "categories" in params or "patterns" in params or "blocked_words" in params
    data = json.loads(POLICY_TEMPLATES.read_text(encoding="utf-8"))
    china_templates = [t for t in data if "China" in t.get("tags", [])]
    assert len(china_templates) >= 5
    assert {t["tags"][1] for t in china_templates} >= {"GB/T 45654", "PIPL", "DSL", "CSL", "Content Ecology"}


@pytest.mark.asyncio
async def test_seeding_creates_missing_guardrails_once_and_preserves_existing():
    definitions = load_policy_guardrail_definitions(str(POLICY_TEMPLATES))
    existing = {definitions[0]["guardrail_name"]}
    prisma = _FakePrismaClient(existing)
    saved: list[dict[str, object]] = []

    async def save_guardrail(guardrail, prisma_client):
        saved.append(guardrail)

    created = await seed_policy_guardrails(prisma, save_guardrail=save_guardrail)
    assert created == len(definitions) - 1
    assert all(g["litellm_params"]["default_on"] is False for g in saved)
    assert all(g["guardrail_info"]["source"] == "policy_template" for g in saved)
    assert existing.isdisjoint(g["guardrail_name"] for g in saved)
    assert json.loads(prisma.db.litellm_config.rows[SEED_MARKER]["param_value"])["created"] == created

    more = await seed_policy_guardrails(prisma, save_guardrail=save_guardrail)
    assert more == 0
    assert len(saved) == len(definitions) - 1


@pytest.mark.asyncio
async def test_seeding_resolves_template_placeholders():
    prisma = _FakePrismaClient(set())
    saved: list[dict[str, object]] = []

    async def save_guardrail(guardrail, prisma_client):
        saved.append(guardrail)

    await seed_policy_guardrails(prisma, save_guardrail=save_guardrail)
    assert "{{" not in json.dumps(saved)
    blocked_word_params = [
        g["litellm_params"] for g in saved if g["litellm_params"].get("blocked_words") == []
    ]
    assert blocked_word_params
