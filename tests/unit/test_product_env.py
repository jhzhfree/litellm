import os

import pytest

from litellm._product_env import PRODUCT_ENV_ALIASES, get_product_env, product_env_defaults


@pytest.mark.parametrize(
    ("canonical", "legacy"),
    [
        ("AI_SECURITYGW_MASTER_KEY", "LITELLM_MASTER_KEY"),
        ("AI_SECURITYGW_MODEL_COST_MAP_PATH", "LITELLM_MODEL_COST_MAP_PATH"),
        ("AI_SECURITYGW_LOG", "LITELLM_LOG"),
    ],
)
def test_canonical_env_takes_precedence(monkeypatch: pytest.MonkeyPatch, canonical: str, legacy: str) -> None:
    monkeypatch.setenv(canonical, "canonical-value")
    monkeypatch.setenv(legacy, "legacy-value")
    assert get_product_env(canonical) == "canonical-value"
    assert product_env_defaults(os.environ)[legacy] == "canonical-value"


def test_legacy_env_is_still_accepted(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("AI_SECURITYGW_MASTER_KEY", raising=False)
    monkeypatch.setenv("LITELLM_MASTER_KEY", "legacy-master-key")
    assert get_product_env("AI_SECURITYGW_MASTER_KEY") == "legacy-master-key"
    assert product_env_defaults(os.environ).get("LITELLM_MASTER_KEY") is None


def test_default_is_returned_when_neither_name_is_set(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("AI_SECURITYGW_LOG", raising=False)
    monkeypatch.delenv("LITELLM_LOG", raising=False)
    assert get_product_env("AI_SECURITYGW_LOG", "DEBUG") == "DEBUG"


def test_every_alias_maps_to_a_distinct_product_env_name() -> None:
    assert len(set(PRODUCT_ENV_ALIASES.values())) == len(PRODUCT_ENV_ALIASES)
    assert all(name.startswith("AI_SECURITYGW_") for name in PRODUCT_ENV_ALIASES)
