from collections.abc import Mapping
from os import environ, getenv
from types import MappingProxyType
from typing import Final

CANONICAL_ENV_PREFIX: Final = "AI_SECURITYGW_"
LEGACY_ENV_PREFIX: Final = "LITELLM_"

PRODUCT_ENV_ALIASES: Final[Mapping[str, str]] = MappingProxyType(
    {
        "AI_SECURITYGW_MASTER_KEY": "LITELLM_MASTER_KEY",
        "AI_SECURITYGW_MODEL_COST_MAP_PATH": "LITELLM_MODEL_COST_MAP_PATH",
        "AI_SECURITYGW_MODEL_COST_MAP_URL": "LITELLM_MODEL_COST_MAP_URL",
        "AI_SECURITYGW_LOCAL_MODEL_COST_MAP": "LITELLM_LOCAL_MODEL_COST_MAP",
        "AI_SECURITYGW_POLICY_TEMPLATES_PATH": "LITELLM_POLICY_TEMPLATES_PATH",
        "AI_SECURITYGW_GUARDRAIL_VIOLATION_MESSAGE_LOCALE": "LITELLM_GUARDRAIL_VIOLATION_MESSAGE_LOCALE",
        "AI_SECURITYGW_UI_IDENTITY_ADMIN_URL": "LITELLM_UI_IDENTITY_ADMIN_URL",
        "AI_SECURITYGW_UI_PROMETHEUS_URL": "LITELLM_UI_PROMETHEUS_URL",
        "AI_SECURITYGW_LOG": "LITELLM_LOG",
        "AI_SECURITYGW_SUPPRESS_STARTUP_OUTPUT": "LITELLM_SUPPRESS_STARTUP_OUTPUT",
        "AI_SECURITYGW_DISABLE_REDACT_SECRETS": "LITELLM_DISABLE_REDACT_SECRETS",
        "AI_SECURITYGW_DISABLE_ACCESS_LOG_PATHS": "LITELLM_DISABLE_ACCESS_LOG_PATHS",
        "AI_SECURITYGW_DONT_SHOW_FEEDBACK_BOX": "LITELLM_DONT_SHOW_FEEDBACK_BOX",
        "AI_SECURITYGW_BANNER": "LITELLM_BANNER",
        "AI_SECURITYGW_SALT_KEY": "LITELLM_SALT_KEY",
        "AI_SECURITYGW_PGBOUNCER_ENABLED": "LITELLM_PGBOUNCER_ENABLED",
        "AI_SECURITYGW_ENABLE_PYROSCOPE": "LITELLM_ENABLE_PYROSCOPE",
        "AI_SECURITYGW_OFFLINE_MODE": "LITELLM_OFFLINE_MODE",
        "AI_SECURITYGW_TELEMETRY_DISABLED": "LITELLM_TELEMETRY_DISABLED",
        "AI_SECURITYGW_BACKEND_URL": "LITELLM_BACKEND_URL",
        "AI_SECURITYGW_LICENSE": "LITELLM_LICENSE",
        "AI_SECURITYGW_UI_PATH": "LITELLM_UI_PATH",
        "AI_SECURITYGW_CORS_ORIGINS": "LITELLM_CORS_ORIGINS",
        "AI_SECURITYGW_NON_ROOT": "LITELLM_NON_ROOT",
        "AI_SECURITYGW_WORKER_LOG_CONFIG": "LITELLM_WORKER_LOG_CONFIG",
        "AI_SECURITYGW_WORKER_STARTUP_HOOKS": "LITELLM_WORKER_STARTUP_HOOKS",
        "AI_SECURITYGW_CONFIG_BUCKET_NAME": "LITELLM_CONFIG_BUCKET_NAME",
        "AI_SECURITYGW_CONTROL_PLANE": "LITELLM_CONTROL_PLANE",
        "AI_SECURITYGW_ENABLE_MCP_STDIO": "LITELLM_ENABLE_MCP_STDIO",
    }
)


def _legacy_env_name(canonical_name: str) -> str | None:
    explicit: Final = PRODUCT_ENV_ALIASES.get(canonical_name)
    if explicit is not None:
        return explicit
    if canonical_name.startswith(CANONICAL_ENV_PREFIX) and len(canonical_name) > len(CANONICAL_ENV_PREFIX):
        return LEGACY_ENV_PREFIX + canonical_name.removeprefix(CANONICAL_ENV_PREFIX)
    return None


def get_product_env(canonical_name: str, default: str | None = None) -> str | None:
    """Read the canonical AI_SECURITYGW_* name, falling back to its legacy LITELLM_* alias."""
    canonical_value: Final = getenv(canonical_name)
    if canonical_value is not None and canonical_value != "":
        return canonical_value
    legacy_name: Final = _legacy_env_name(canonical_name)
    if legacy_name is not None:
        legacy_value: Final = getenv(legacy_name)
        if legacy_value is not None and legacy_value != "":
            return legacy_value
    return default


def product_env_defaults(current_env: Mapping[str, str]) -> Mapping[str, str]:
    """Legacy aliases to populate so every existing LITELLM_* reader honors the canonical name."""
    return MappingProxyType(
        {
            LEGACY_ENV_PREFIX + canonical_name.removeprefix(CANONICAL_ENV_PREFIX): value
            for canonical_name, value in current_env.items()
            if value
            and canonical_name.startswith(CANONICAL_ENV_PREFIX)
            and len(canonical_name) > len(CANONICAL_ENV_PREFIX)
        }
    )


def apply_product_env_defaults() -> None:
    environ.update(product_env_defaults(environ))
