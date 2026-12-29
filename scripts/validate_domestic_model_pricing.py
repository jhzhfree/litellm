#!/usr/bin/env python3
"""Validate and incrementally apply the domestic model price table.

Run from the repository root::

    python3 scripts/validate_domestic_model_pricing.py            # validate
    python3 scripts/validate_domestic_model_pricing.py --apply    # update then validate

The script keeps the root, deploy, bundled backup and deployed price documents
in sync with a curated domestic catalog covering DeepSeek, Qwen, GLM,
Moonshot, MiniMax, Doubao, ERNIE and StepFun. Every curated row carries a
currency, an effective date, a list price per million tokens and (for CNY list
prices) the CNY/USD rate used to derive the USD per-token rates that the cost
calculators consume.

``effective_date`` is the date the listed rate took effect on the official
price page. Where an official page publishes a rate without stating an
effective date, ``effective_date`` records the date the rate was verified
and ``metadata.checked_date`` records the verification date as well.

New provider namespaces (``qianfan/``, ``stepfun/``) are cost-map keys for
OpenAI-compatible deployments: bind a deployment's ``model_info.base_model``
(or ``pricing_base_model``) to the key, or add a provider-scoped override via
``docs/adrs/adr_003_ui_model_pricing_overrides.md``. The runtime reads the
mounted file selected by ``AI_SECURITYGW_MODEL_COST_MAP_PATH`` and picks up
changes through ``POST /reload/model_cost_map``.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Any, Final

ROOT: Final = Path(__file__).resolve().parent.parent
PRICE_PATHS: Final[tuple[Path, ...]] = (
    ROOT / "model_prices_and_context_window.json",
    ROOT / "deploy/model_prices_and_context_window.json",
    ROOT / "litellm/model_prices_and_context_window_backup.json",
    Path("/opt/deploy/model_prices_and_context_window.json"),
)
PRIMARY_PATH: Final = PRICE_PATHS[0]
DEPLOY_PATH: Final = PRICE_PATHS[1]
BACKUP_PATH: Final = PRICE_PATHS[2]

CHECKED_DATE: Final = "2026-12-29"
BIGMODEL_FX: Final = 7.0
VOLCENGINE_FX: Final = 160.0 / 23.0  # 6.956521739... CNY/USD, matching sibling 2.1 rows
QIANFAN_FX: Final = 7.0
STEPFUN_FX: Final = 7.0
RATE_REL_TOL: Final = 1e-4

PROVIDERS: Final[tuple[str, ...]] = (
    "deepseek",
    "dashscope",
    "bigmodel",
    "moonshot",
    "minimax",
    "volcengine",
    "qianfan",
    "stepfun",
)

SOURCES: Final[dict[str, str]] = {
    "deepseek": "https://api-docs.deepseek.com/quick_start/pricing",
    "dashscope": "https://www.alibabacloud.com/help/en/model-studio/model-pricing",
    "bigmodel": "https://docs.bigmodel.cn/cn/guide/start/pricing",
    "moonshot": "https://platform.kimi.ai/docs/pricing/chat",
    "minimax": "https://platform.minimax.io/docs/guides/pricing-paygo",
    "volcengine": "https://www.volcengine.com/docs/82379/1099320",
    "qianfan": "https://cloud.baidu.com/doc/qianfan/s/wmh4sv6ya",
    "stepfun": "https://platform.stepfun.com/docs/guides/pricing/details",
}

TIER_FIELD_MAP: Final[dict[str, str]] = {
    "input": "input_cost_per_token",
    "output": "output_cost_per_token",
    "cache_read": "cache_read_input_token_cost",
}


@dataclass(frozen=True)
class Spec:
    """One curated domestic row (new entry or annotation of an existing one)."""

    key: str
    provider: str
    currency: str
    effective_date: str
    list_price_per_million: dict[str, Any]
    fx_cny_per_usd: float | None = None
    max_input_tokens: int | None = None
    max_output_tokens: int | None = None
    tiers: tuple[dict[str, Any], ...] = ()
    capabilities: dict[str, Any] | None = None
    comment: str = ""
    source: str | None = None


def _price_per_token(cny_or_usd_per_million: float, currency: str, fx: float | None) -> float:
    divisor = 1_000_000.0 * (fx if currency == "CNY" else 1.0)
    return cny_or_usd_per_million / divisor


def _metadata(spec: Spec) -> dict[str, Any]:
    meta: dict[str, Any] = {
        "currency": spec.currency,
        "effective_date": spec.effective_date,
        "checked_date": CHECKED_DATE,
        "list_price_per_million": json.loads(json.dumps(spec.list_price_per_million)),
        "source_pricing": spec.source or SOURCES[spec.provider],
    }
    if spec.currency == "CNY":
        meta["fx_cny_per_usd"] = spec.fx_cny_per_usd
    if spec.comment:
        meta["comment"] = spec.comment
    return meta


def build_row(spec: Spec) -> dict[str, Any]:
    """Build a complete row for a new domestic model entry."""
    fx = spec.fx_cny_per_usd if spec.currency == "CNY" else None
    row: dict[str, Any] = {
        "litellm_provider": spec.provider,
        "mode": "chat",
        "source": spec.source or SOURCES[spec.provider],
        "metadata": _metadata(spec),
    }
    if spec.max_input_tokens is not None:
        row["max_input_tokens"] = spec.max_input_tokens
    if spec.max_output_tokens is not None:
        row["max_output_tokens"] = spec.max_output_tokens

    prices = spec.list_price_per_million
    if spec.tiers:
        row["tiered_pricing"] = []
        for tier_spec, tier_prices in zip(spec.tiers, prices["tiers"]):
            tier: dict[str, Any] = {"range": list(tier_spec["range"])}
            for short_field, per_million in tier_prices.items():
                tier[TIER_FIELD_MAP[short_field]] = _price_per_token(per_million, spec.currency, fx)
            row["tiered_pricing"].append(tier)
        first = prices["tiers"][0]
        for field, per_million in first.items():
            if field.startswith("input") or field.startswith("output"):
                row[field] = _price_per_token(per_million, spec.currency, fx)
    else:
        for field, per_million in prices.items():
            if field.endswith("_batches"):
                base = field[: -len("_batches")]
                row[base + "_batches"] = _price_per_token(per_million, spec.currency, fx)
            else:
                row[field] = _price_per_token(per_million, spec.currency, fx)

    if spec.capabilities:
        row.update(spec.capabilities)
    return row


# --- Annotations of already-priced domestic rows (rates left untouched) ------

ANNOTATIONS: Final[tuple[Spec, ...]] = (
    Spec(
        key="deepseek/deepseek-flash",
        provider="deepseek",
        currency="USD",
        effective_date="2026-12-29",
        list_price_per_million={
            "input_cost_per_token": 0.3,
            "output_cost_per_token": 1.2,
            "cache_read_input_token_cost": 0.006,
        },
        comment="DeepSeek peak list price in USD; off_peak_pricing applies half rates outside weekday peak hours.",
    ),
    Spec(
        key="deepseek/deepseek-v4-pro",
        provider="deepseek",
        currency="USD",
        effective_date="2026-12-29",
        list_price_per_million={
            "input_cost_per_token": 1.32,
            "output_cost_per_token": 3.96,
            "cache_read_input_token_cost": 0.044,
        },
        comment="DeepSeek peak list price in USD; off_peak_pricing applies half rates outside weekday peak hours.",
    ),
    Spec(
        key="deepseek/deepseek-reasoner",
        provider="deepseek",
        currency="USD",
        effective_date="2026-12-29",
        list_price_per_million={
            "input_cost_per_token": 0.28,
            "output_cost_per_token": 0.42,
            "cache_read_input_token_cost": 0.028,
        },
        comment="DeepSeek legacy reasoner list price in USD.",
    ),
    Spec(
        key="dashscope/qwen3.7-plus",
        provider="dashscope",
        currency="USD",
        effective_date="2026-12-29",
        list_price_per_million={
            "tiers": (
                {"input": 0.4, "output": 1.6, "cache_read": 0.08},
                {"input": 1.2, "output": 4.8, "cache_read": 0.24},
            ),
        },
        tiers=({"range": (0, 256000)}, {"range": (256000, 1000000)}),
        comment="Alibaba Model Studio all-or-nothing input-length tiers in USD; tier is selected by total input tokens.",
    ),
    Spec(
        key="dashscope/qwen4-max",
        provider="dashscope",
        currency="USD",
        effective_date="2026-12-29",
        list_price_per_million={
            "input_cost_per_token": 1.5,
            "output_cost_per_token": 4.5,
            "cache_read_input_token_cost": 0.075,
            "cache_creation_input_token_cost": 1.875,
            "cache_creation_input_token_cost_above_1hr": 3.0,
        },
        comment="Alibaba Model Studio list price in USD.",
    ),
    Spec(
        key="bigmodel/glm-5.3",
        provider="bigmodel",
        currency="CNY",
        fx_cny_per_usd=BIGMODEL_FX,
        effective_date="2026-10-27",
        list_price_per_million={
            "input_cost_per_token": 8.0,
            "output_cost_per_token": 28.0,
            "cache_read_input_token_cost": 2.0,
        },
        comment="Official BigModel list price in CNY, converted at 7.0 CNY/USD; cache storage is temporarily free.",
    ),
    Spec(
        key="bigmodel/glm-5.3-flash",
        provider="bigmodel",
        currency="CNY",
        fx_cny_per_usd=BIGMODEL_FX,
        effective_date="2026-10-27",
        list_price_per_million={
            "input_cost_per_token": 0.8,
            "output_cost_per_token": 2.8,
            "cache_read_input_token_cost": 0.23,
        },
        comment="Official BigModel list price in CNY, converted at 7.0 CNY/USD; cache storage is temporarily free.",
    ),
    Spec(
        key="bigmodel/glm-5.3-flashx",
        provider="bigmodel",
        currency="CNY",
        fx_cny_per_usd=BIGMODEL_FX,
        effective_date="2026-10-27",
        list_price_per_million={
            "input_cost_per_token": 2.0,
            "output_cost_per_token": 7.0,
            "cache_read_input_token_cost": 0.57,
        },
        comment="Official BigModel list price in CNY, converted at 7.0 CNY/USD; cache storage is temporarily free.",
    ),
    Spec(
        key="moonshot/kimi-k3.1-pro",
        provider="moonshot",
        currency="USD",
        effective_date="2026-12-29",
        list_price_per_million={
            "input_cost_per_token": 2.0,
            "output_cost_per_token": 10.0,
            "cache_read_input_token_cost": 0.2,
            "cache_creation_input_token_cost": 2.0,
            "cache_creation_input_token_cost_above_1hr": 4.0,
        },
        comment="Official Kimi list price in USD.",
    ),
    Spec(
        key="moonshot/kimi-k2.6",
        provider="moonshot",
        currency="USD",
        effective_date="2026-12-29",
        list_price_per_million={
            "input_cost_per_token": 0.95,
            "output_cost_per_token": 4.0,
            "cache_read_input_token_cost": 0.16,
        },
        comment="Official Kimi list price in USD.",
    ),
    Spec(
        key="minimax/MiniMax-M3",
        provider="minimax",
        currency="USD",
        effective_date="2026-12-29",
        list_price_per_million={
            "input_cost_per_token": 0.3,
            "output_cost_per_token": 1.2,
            "cache_read_input_token_cost": 0.06,
            "input_cost_per_token_above_512k_tokens": 0.6,
            "output_cost_per_token_above_512k_tokens": 2.4,
            "cache_read_input_token_cost_above_512k_tokens": 0.12,
        },
        comment="Official MiniMax list price in USD; prompts over 512K tokens bill at the doubled band.",
    ),
    Spec(
        key="minimax/MiniMax-M2.5",
        provider="minimax",
        currency="USD",
        effective_date="2026-12-29",
        list_price_per_million={
            "input_cost_per_token": 0.3,
            "output_cost_per_token": 1.2,
            "cache_read_input_token_cost": 0.03,
        },
        comment="Official MiniMax list price in USD.",
    ),
    Spec(
        key="volcengine/doubao-seed-2-1-pro-260915",
        provider="volcengine",
        currency="CNY",
        fx_cny_per_usd=VOLCENGINE_FX,
        effective_date="2026-09-15",
        list_price_per_million={
            "input_cost_per_token": 6.0,
            "output_cost_per_token": 30.0,
            "cache_read_input_token_cost": 1.2,
        },
        comment="Volcengine Ark list price in CNY, converted at 6.9565 CNY/USD like sibling 2.1 rows; 1024K context.",
    ),
    Spec(
        key="volcengine/doubao-seed-2-1-lite-260915",
        provider="volcengine",
        currency="CNY",
        fx_cny_per_usd=VOLCENGINE_FX,
        effective_date="2026-09-15",
        list_price_per_million={
            "input_cost_per_token": 0.8,
            "output_cost_per_token": 2.7,
            "cache_read_input_token_cost": 0.16,
        },
        comment="Volcengine Ark list price in CNY, converted at 6.9565 CNY/USD like sibling 2.1 rows; 1024K context.",
    ),
)

# --- New domestic model rows (ERNIE / StepFun) -------------------------------

NEW_ROWS: Final[tuple[Spec, ...]] = (
    Spec(
        key="qianfan/ernie-5.1",
        provider="qianfan",
        currency="CNY",
        fx_cny_per_usd=QIANFAN_FX,
        effective_date="2026-10-18",
        max_input_tokens=121856,
        max_output_tokens=65536,
        tiers=({"range": (0, 32768)}, {"range": (32768, 131072)}),
        list_price_per_million={
            "tiers": (
                {"input": 4.0, "output": 18.0},
                {"input": 6.0, "output": 22.0},
            ),
        },
        capabilities={
            "supports_function_calling": True,
            "supports_reasoning": True,
            "supports_response_schema": True,
            "supports_native_streaming": True,
        },
        comment="Baidu Qianfan ERNIE 5.1 CNY list price converted at 7.0 CNY/USD; 4/18 CNY per million tokens for input <=32K, 6/22 for 32K-128K.",
        source="https://cloud.baidu.com/doc/qianfan/s/wmh4sv6ya",
    ),
    Spec(
        key="qianfan/ernie-4.5-turbo-vl",
        provider="qianfan",
        currency="CNY",
        fx_cny_per_usd=QIANFAN_FX,
        effective_date="2026-10-18",
        max_input_tokens=125952,
        max_output_tokens=12288,
        list_price_per_million={
            "input_cost_per_token": 3.0,
            "output_cost_per_token": 9.0,
            "input_cost_per_token_batches": 1.2,
            "output_cost_per_token_batches": 3.6,
        },
        capabilities={
            "supports_function_calling": True,
            "supports_vision": True,
            "supports_native_streaming": True,
        },
        comment="Baidu Qianfan ERNIE 4.5 Turbo VL CNY list price converted at 7.0 CNY/USD; batch rates are 1.2/3.6 CNY per million tokens.",
        source="https://cloud.baidu.com/doc/qianfan/s/wmh4sv6ya",
    ),
    Spec(
        key="stepfun/step-5",
        provider="stepfun",
        currency="CNY",
        fx_cny_per_usd=STEPFUN_FX,
        effective_date="2026-12-29",
        max_input_tokens=1000000,
        max_output_tokens=65536,
        list_price_per_million={
            "input_cost_per_token": 7.0,
            "output_cost_per_token": 20.0,
            "cache_read_input_token_cost": 0.70,
        },
        capabilities={
            "supports_function_calling": True,
            "supports_prompt_caching": True,
            "supports_reasoning": True,
            "supports_response_schema": True,
            "supports_vision": True,
            "reasoning_effort_levels": ["low", "medium", "high", "xhigh", "max"],
        },
        comment="StepFun official CNY list price converted at 7.0 CNY/USD; 1M context and 64K max output.",
    ),
    Spec(
        key="stepfun/step-5-preview",
        provider="stepfun",
        currency="CNY",
        fx_cny_per_usd=STEPFUN_FX,
        effective_date="2026-10-14",
        max_input_tokens=1000000,
        max_output_tokens=65536,
        list_price_per_million={
            "input_cost_per_token": 7.0,
            "output_cost_per_token": 20.0,
            "cache_read_input_token_cost": 0.70,
        },
        capabilities={
            "supports_function_calling": True,
            "supports_prompt_caching": True,
            "supports_reasoning": True,
            "supports_response_schema": True,
            "supports_vision": True,
            "reasoning_effort_levels": ["low", "medium", "high"],
        },
        comment="StepFun official CNY list price converted at 7.0 CNY/USD; cache-hit rate adjusted from 0.35 to 0.70 CNY per million tokens effective 2026-10-14 00:30 CST.",
    ),
    Spec(
        key="stepfun/step-3.7-flash",
        provider="stepfun",
        currency="CNY",
        fx_cny_per_usd=STEPFUN_FX,
        effective_date="2026-12-29",
        max_input_tokens=262144,
        list_price_per_million={
            "input_cost_per_token": 1.35,
            "output_cost_per_token": 8.1,
            "cache_read_input_token_cost": 0.27,
        },
        capabilities={
            "supports_function_calling": True,
            "supports_prompt_caching": True,
            "supports_reasoning": True,
            "supports_vision": True,
            "reasoning_effort_levels": ["low", "medium", "high"],
        },
        comment="StepFun official CNY list price converted at 7.0 CNY/USD; 256K context, native image and video understanding.",
    ),
    Spec(
        key="stepfun/step-3.5-flash",
        provider="stepfun",
        currency="CNY",
        fx_cny_per_usd=STEPFUN_FX,
        effective_date="2026-12-29",
        max_input_tokens=262144,
        list_price_per_million={
            "input_cost_per_token": 0.7,
            "output_cost_per_token": 2.1,
            "cache_read_input_token_cost": 0.14,
        },
        capabilities={
            "supports_function_calling": True,
            "supports_prompt_caching": True,
            "supports_reasoning": True,
        },
        comment="StepFun official CNY list price converted at 7.0 CNY/USD; 256K context.",
    ),
    Spec(
        key="stepfun/step-3.5-flash-2603",
        provider="stepfun",
        currency="CNY",
        fx_cny_per_usd=STEPFUN_FX,
        effective_date="2026-12-29",
        max_input_tokens=262144,
        list_price_per_million={
            "input_cost_per_token": 0.7,
            "output_cost_per_token": 2.1,
            "cache_read_input_token_cost": 0.14,
        },
        capabilities={
            "supports_function_calling": True,
            "supports_prompt_caching": True,
            "supports_reasoning": True,
        },
        comment="StepFun official CNY list price converted at 7.0 CNY/USD; 256K context, agent-optimised variant.",
    ),
    Spec(
        key="stepfun/step-1o-turbo-vision",
        provider="stepfun",
        currency="CNY",
        fx_cny_per_usd=STEPFUN_FX,
        effective_date="2026-12-29",
        max_input_tokens=32768,
        list_price_per_million={
            "input_cost_per_token": 2.5,
            "output_cost_per_token": 8.0,
            "cache_read_input_token_cost": 0.5,
        },
        capabilities={
            "supports_vision": True,
            "supports_prompt_caching": True,
        },
        comment="StepFun official CNY list price converted at 7.0 CNY/USD; 32K context, image and video understanding.",
    ),
)

ALL_SPECS: Final[dict[str, Spec]] = {spec.key: spec for spec in (*ANNOTATIONS, *NEW_ROWS)}
NEW_ROW_KEYS: Final[frozenset[str]] = frozenset(spec.key for spec in NEW_ROWS)


def _close(a: float, b: float, rel: float = RATE_REL_TOL, abs_tol: float = 1e-15) -> bool:
    return abs(a - b) <= max(abs_tol, rel * max(abs(a), abs(b)))


def _iso_date(value: object) -> bool:
    if not isinstance(value, str):
        return False
    try:
        date.fromisoformat(value)
    except ValueError:
        return False
    return True


def _rate_fields(spec: Spec) -> dict[str, float | None]:
    """Expected USD per-token rates for the flat (or first-tier) part of a row."""
    fx = spec.fx_cny_per_usd if spec.currency == "CNY" else None
    prices = spec.list_price_per_million
    if spec.tiers:
        return {
            TIER_FIELD_MAP[short_field]: _price_per_token(per_million, spec.currency, fx)
            for short_field, per_million in prices["tiers"][0].items()
        }
    result: dict[str, float | None] = {}
    for field, per_million in prices.items():
        usd = _price_per_token(per_million, spec.currency, fx)
        if field == "input_cost_per_token_batches":
            result["input_cost_per_token_batches"] = usd
        elif field == "output_cost_per_token_batches":
            result["output_cost_per_token_batches"] = usd
        else:
            result[field] = usd
    return result


def validate_row(key: str, row: object, spec: Spec, errors: list[str]) -> None:
    def fail(msg: str) -> None:
        errors.append(f"{key}: {msg}")

    if not isinstance(row, dict):
        fail("entry is not an object")
        return
    if row.get("litellm_provider") != spec.provider:
        fail(f"litellm_provider={row.get('litellm_provider')!r}, expected {spec.provider!r}")
    if row.get("mode") != "chat":
        fail(f"mode={row.get('mode')!r}, expected 'chat'")
    for field in ("max_input_tokens", "max_output_tokens"):
        expected = getattr(spec, field)
        if expected is not None and row.get(field) != expected:
            fail(f"{field}={row.get(field)!r}, expected {expected}")
    max_in = row.get("max_input_tokens")
    max_out = row.get("max_output_tokens")
    if isinstance(max_in, int) and max_in <= 0:
        fail("max_input_tokens must be positive")
    if max_out is not None:
        if not isinstance(max_out, int) or max_out <= 0:
            fail("max_output_tokens must be a positive int when present")
        elif isinstance(max_in, int) and max_out > max_in:
            fail("max_output_tokens exceeds max_input_tokens")
    if key in NEW_ROW_KEYS:
        source = row.get("source")
        if not isinstance(source, str) or not source.startswith("https://"):
            fail("source must be an https URL")

    meta = row.get("metadata")
    if not isinstance(meta, dict):
        fail("metadata is missing or not an object")
        return
    if meta.get("currency") != spec.currency:
        fail(f"metadata.currency={meta.get('currency')!r}, expected {spec.currency!r}")
    if meta.get("effective_date") != spec.effective_date or not _iso_date(meta.get("effective_date")):
        fail(f"metadata.effective_date={meta.get('effective_date')!r}, expected {spec.effective_date!r}")
    if not _iso_date(meta.get("checked_date")):
        fail("metadata.checked_date is not an ISO date")
    if meta.get("list_price_per_million") != json.loads(json.dumps(spec.list_price_per_million)):
        fail("metadata.list_price_per_million does not match the curated catalog")
    expected_source = spec.source or SOURCES[spec.provider]
    if meta.get("source_pricing") != expected_source or not expected_source.startswith("https://"):
        fail("metadata.source_pricing does not match the official pricing page")
    if spec.currency == "CNY":
        if not _close(float(meta.get("fx_cny_per_usd") or 0), spec.fx_cny_per_usd or 0, rel=1e-9):
            fail(f"metadata.fx_cny_per_usd={meta.get('fx_cny_per_usd')!r}, expected {spec.fx_cny_per_usd}")
    elif "fx_cny_per_usd" in meta:
        fail("USD-denominated row must not declare fx_cny_per_usd")

    expected = _rate_fields(spec)
    for field, want in expected.items():
        got = row.get(field)
        if spec.tiers and got is None:
            # Tiered rows such as Dashscope's may intentionally declare only tiered_pricing.
            continue
        if not isinstance(got, (int, float)) or isinstance(got, bool) or not _close(float(got), want):
            fail(f"{field}={got!r}, expected {want:.12g} USD/token")
    base_in = row.get("input_cost_per_token")
    cache_read = row.get("cache_read_input_token_cost")
    if isinstance(base_in, (int, float)) and isinstance(cache_read, (int, float)) and cache_read > base_in:
        fail("cache_read_input_token_cost exceeds input_cost_per_token")

    if spec.tiers:
        tiers = row.get("tiered_pricing")
        if not isinstance(tiers, list) or len(tiers) != len(spec.tiers):
            fail(f"tiered_pricing must contain {len(spec.tiers)} tiers")
        else:
            fx = spec.fx_cny_per_usd if spec.currency == "CNY" else None
            for idx, (tier, tier_spec, prices) in enumerate(zip(tiers, spec.tiers, spec.list_price_per_million["tiers"])):
                if not isinstance(tier, dict) or tier.get("range") != list(tier_spec["range"]):
                    fail(f"tiered_pricing[{idx}].range mismatch")
                    continue
                for short_field, per_million in prices.items():
                    field = TIER_FIELD_MAP[short_field]
                    want = _price_per_token(per_million, spec.currency, fx)
                    got = tier.get(field)
                    if not isinstance(got, (int, float)) or isinstance(got, bool) or not _close(float(got), want):
                        fail(f"tiered_pricing[{idx}].{field}={got!r}, expected {want:.12g} USD/token")


def load_document(path: Path, errors: list[str]) -> dict[str, Any] | None:
    if not path.is_file():
        errors.append(f"missing price document: {path}")
        return None
    try:
        doc = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        errors.append(f"invalid price document {path}: {exc}")
        return None
    if not isinstance(doc, dict):
        errors.append(f"price document is not an object: {path}")
        return None
    return doc


def validate(errors: list[str]) -> None:
    docs: dict[Path, dict[str, Any]] = {}
    for path in PRICE_PATHS:
        doc = load_document(path, errors)
        if doc is not None:
            docs[path] = doc

    if PRIMARY_PATH in docs:
        for mirror in (DEPLOY_PATH, BACKUP_PATH):
            if mirror in docs and docs[mirror] != docs[PRIMARY_PATH]:
                errors.append(f"root and {mirror.relative_to(ROOT)} price documents are out of sync")

    for path, doc in docs.items():
        for key, spec in ALL_SPECS.items():
            row = doc.get(key)
            if row is None:
                errors.append(f"{path.name}: missing curated domestic key {key}")
                continue
            before = len(errors)
            validate_row(key, row, spec, errors)
            if len(errors) > before:
                errors[-1] = f"{path.name} :: {errors[-1]}"

    if PRIMARY_PATH in docs:
        coverage = Counter(k.split("/", 1)[0] for k in ALL_SPECS)
        missing = [provider for provider in PROVIDERS if coverage[provider] == 0]
        if missing:
            errors.append(f"domestic provider coverage missing: {', '.join(missing)}")


_ENTRY_RE: Final = re.compile(r'(?m)^    ("(?:[^"\\]|\\.)*"): (\{.*?\n    \})(,?)$', re.DOTALL)


def _format_entry(key: str, value: dict[str, Any], comma: str) -> str:
    body = json.dumps(value, indent=4, ensure_ascii=False).replace("\n", "\n    ")
    return f"    {json.dumps(key, ensure_ascii=False)}: {body}{comma}"


def patch_document_text(raw: str, updates: dict[str, dict[str, Any]]) -> str:
    """Patch only curated top-level entries, preserving all other bytes."""
    seen: set[str] = set()

    def replace(match: re.Match[str]) -> str:
        key = json.loads(match.group(1))
        if key not in updates:
            return match.group(0)
        seen.add(key)
        return _format_entry(key, updates[key], match.group(3))

    patched = _ENTRY_RE.sub(replace, raw)
    additions = {k: v for k, v in updates.items() if k not in seen}
    if additions:
        last = list(_ENTRY_RE.finditer(patched))[-1]
        if last.group(3) != ",":
            # The current last entry needs a trailing comma before appended entries.
            pos = last.end(3)
            patched = patched[:pos] + "," + patched[pos:]
        ordered = sorted(additions.items())
        insert = ""
        for idx, (key, value) in enumerate(ordered):
            insert += "\n" + _format_entry(key, value, "," if idx < len(ordered) - 1 else "")
        end = patched.rfind("\n}\n")
        if end < 0:
            raise ValueError("price document has no closing brace")
        patched = patched[:end] + insert + patched[end:]
    return patched


def apply_updates() -> None:
    updates = {spec.key: _metadata(spec) for spec in ANNOTATIONS}
    updates.update({spec.key: build_row(spec) for spec in NEW_ROWS})
    for path in PRICE_PATHS:
        if not path.is_file():
            raise FileNotFoundError(path)
        existing = json.loads(path.read_text(encoding="utf-8"))
        merged: dict[str, dict[str, Any]] = {}
        for key, patch in updates.items():
            if key in NEW_ROW_KEYS:
                row = build_row(ALL_SPECS[key])
            else:
                row = dict(existing[key])
                row["metadata"] = {**(row.get("metadata") or {}), **patch}
            merged[key] = row
        patched = patch_document_text(path.read_text(encoding="utf-8"), merged)
        # Verify the textual patch parses and matches the intended entries.
        reparsed = json.loads(patched)
        for key, want in merged.items():
            if reparsed.get(key) != want:
                raise AssertionError(f"textual patch did not preserve {key} in {path}")
        path.write_text(patched, encoding="utf-8")
    # Root, deploy manifest and bundled backup copies share the same authoritative document.
    DEPLOY_PATH.write_bytes(PRIMARY_PATH.read_bytes())
    BACKUP_PATH.write_bytes(PRIMARY_PATH.read_bytes())


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="apply the curated domestic catalog before validating")
    args = parser.parse_args()
    if args.apply:
        apply_updates()
    errors: list[str] = []
    validate(errors)
    if errors:
        lines = [
            f"Domestic pricing validation FAILED ({len(errors)} error(s)):",
            *(f"  {err}" for err in errors[:60]),
            *(("  ... and " + str(len(errors) - 60) + " more",) if len(errors) > 60 else ()),
        ]
        sys.stderr.write("\n".join(lines) + "\n")
        return 1
    sys.stdout.write(
        f"Domestic pricing validation passed: {len(ALL_SPECS)} curated rows across "
        f"{len(PROVIDERS)} providers in {len(PRICE_PATHS)} price documents\n"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
