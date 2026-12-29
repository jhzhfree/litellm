import json
from types import SimpleNamespace
from typing import Final

import pytest
from fastapi import HTTPException

import litellm
from litellm.cost_calculator import completion_cost
from litellm.proxy._types import LitellmUserRoles, UserAPIKeyAuth
from litellm.proxy.management_endpoints.model_pricing_endpoints import (
    CONFIG_TYPE,
    ModelPricingDocument,
    ModelPricingOverride,
    apply_pricing_document,
    delete_model_pricing,
    get_model_pricing,
    normalize_override,
    parse_pricing_document,
    put_model_pricing,
    read_pricing_document,
    with_override,
    without_override,
)
from litellm.types.utils import ModelResponse, Usage


class _FakePricingTable:
    def __init__(self) -> None:
        self.row: object = None

    async def find_unique(self, where: dict[str, str]) -> object:
        assert where == {"config_type": CONFIG_TYPE}
        return self.row

    async def upsert(self, *, where: dict[str, str], data: dict[str, object]) -> object:
        assert where == {"config_type": CONFIG_TYPE}
        payload = data["create"]["config_value"]
        assert isinstance(payload, str)
        self.row = SimpleNamespace(config_value=payload)
        return self.row


class _FakePrismaClient:
    def __init__(self) -> None:
        self.pricing_table = _FakePricingTable()

    @property
    def table(self) -> _FakePricingTable:
        return self.pricing_table


class _FakeConfigOverridesRepository:
    def __init__(self, client: _FakePrismaClient) -> None:
        self._client = client

    @property
    def table(self) -> _FakePricingTable:
        return self._client.pricing_table


def _admin() -> UserAPIKeyAuth:
    return UserAPIKeyAuth(user_role=LitellmUserRoles.PROXY_ADMIN)


def _non_admin() -> UserAPIKeyAuth:
    return UserAPIKeyAuth(user_role=LitellmUserRoles.INTERNAL_USER)


def _override(provider: str = "openai", model: str = "gpt-4o", rate: float = 1.0) -> ModelPricingOverride:
    return ModelPricingOverride(
        provider=provider,
        model=model,
        input_cost_per_million=rate,
        output_cost_per_million=rate * 2,
    )


def test_normalize_override_rejects_unknown_provider_and_bad_model() -> None:
    normalized = normalize_override(_override(provider="OpenAI", model=" gpt-4o "))
    assert normalized.provider == "openai"
    assert normalized.model == "gpt-4o"
    with pytest.raises(HTTPException) as unknown:
        normalize_override(_override(provider="not_a_provider"))
    assert unknown.value.status_code == 400
    with pytest.raises(HTTPException) as bad_path:
        normalize_override(_override(model="/gpt-4o"))
    assert bad_path.value.status_code == 400


def test_document_round_trip_rejects_malformed_payloads() -> None:
    doc = with_override(ModelPricingDocument(), _override())
    assert parse_pricing_document(doc.model_dump_json()) == doc
    assert parse_pricing_document(json.loads(doc.model_dump_json())) == doc
    assert parse_pricing_document("not-json") == ModelPricingDocument()
    assert parse_pricing_document({"revision": "bad"}) == ModelPricingDocument()
    assert parse_pricing_document(None) == ModelPricingDocument()


def test_override_upsert_and_delete_are_idempotent_and_bump_revision() -> None:
    first = _override(rate=1.0)
    second = _override(rate=3.0)
    doc = with_override(ModelPricingDocument(), first)
    assert doc.revision == 1
    assert doc.overrides == (first,)

    updated = with_override(doc, second)
    assert updated.revision == 2
    assert updated.overrides == (second,)

    removed = without_override(updated, "openai", "gpt-4o")
    assert removed.revision == 3
    assert removed.overrides == ()
    assert without_override(removed, "openai", "gpt-4o") == removed


@pytest.mark.asyncio
async def test_pricing_endpoints_require_admin_and_persist(monkeypatch: pytest.MonkeyPatch) -> None:
    from litellm.proxy import proxy_server
    from litellm.proxy.management_endpoints import model_pricing_endpoints as endpoints

    client = _FakePrismaClient()
    monkeypatch.setattr(proxy_server, "prisma_client", client, raising=False)
    monkeypatch.setattr(endpoints, "ConfigOverridesRepository", lambda _: _FakeConfigOverridesRepository(client))

    for action in (
        lambda: get_model_pricing(_non_admin()),
        lambda: put_model_pricing(_override(), _non_admin()),
        lambda: delete_model_pricing("openai", "gpt-4o", _non_admin()),
    ):
        with pytest.raises(HTTPException) as exc:
            await action()
        assert exc.value.status_code == 403

    listed = await get_model_pricing(_admin())
    assert listed.revision == 0
    assert listed.overrides == []

    saved = await put_model_pricing(_override(provider="OpenAI", model=" gpt-4o "), _admin())
    assert saved.revision == 1
    assert saved.overrides[0].key == "openai/gpt-4o"
    assert (await read_pricing_document(client.pricing_table)) == ModelPricingDocument(
        revision=1, overrides=saved.overrides
    )

    deleted = await delete_model_pricing("openai", "gpt-4o", _admin())
    assert deleted.revision == 2
    assert deleted.overrides == []


def test_override_applies_only_to_configured_provider_and_delete_restores_catalog() -> None:
    usage: Final = Usage(prompt_tokens=1000, completion_tokens=500, total_tokens=1500)
    response = ModelResponse(model="gpt-4o", usage=usage)
    original_openai = litellm.get_model_info(model="gpt-4o", custom_llm_provider="openai")
    original_azure = litellm.get_model_info(model="gpt-4o", custom_llm_provider="azure")
    baseline_openai = completion_cost(completion_response=response, model="gpt-4o", custom_llm_provider="openai")
    baseline_azure = completion_cost(completion_response=response, model="gpt-4o", custom_llm_provider="azure")

    entry = ModelPricingOverride(
        provider="openai",
        model="gpt-4o",
        input_cost_per_million=1.0,
        output_cost_per_million=2.0,
    )
    expected = 1000 * (entry.input_cost_per_million / 1_000_000) + 500 * (entry.output_cost_per_million / 1_000_000)
    doc = with_override(ModelPricingDocument(), entry)
    try:
        apply_pricing_document(doc)
        assert completion_cost(completion_response=response, model="gpt-4o", custom_llm_provider="openai") == expected
        assert (
            completion_cost(completion_response=response, model="gpt-4o", custom_llm_provider="azure") == baseline_azure
        )
        assert (
            litellm.get_model_info(model="gpt-4o", custom_llm_provider="azure")["input_cost_per_token"]
            == (original_azure["input_cost_per_token"])
        )
        assert litellm.get_model_info(model="gpt-4o", custom_llm_provider="openai")["input_cost_per_token"] == (
            entry.input_cost_per_million / 1_000_000
        )
    finally:
        apply_pricing_document(without_override(doc, "openai", "gpt-4o"))

    assert (
        completion_cost(completion_response=response, model="gpt-4o", custom_llm_provider="openai") == baseline_openai
    )
    assert (
        litellm.get_model_info(model="gpt-4o", custom_llm_provider="openai")["input_cost_per_token"]
        == (original_openai["input_cost_per_token"])
    )
