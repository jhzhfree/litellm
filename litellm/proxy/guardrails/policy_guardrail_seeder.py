import json
import os
import re
from collections.abc import Awaitable, Callable
from typing import TYPE_CHECKING, Final

from litellm._logging import verbose_proxy_logger

if TYPE_CHECKING:
    from litellm.proxy.utils import PrismaClient

SEED_MARKER: Final = "policy_template_guardrails_seeded"
_PLACEHOLDER: Final = re.compile(r"\{\{.*?\}\}")


def _resolve_placeholders(value: object, key: str = "") -> object:
    if isinstance(value, str):
        if key == "blocked_words" and _PLACEHOLDER.fullmatch(value.strip()):
            return []
        return _PLACEHOLDER.sub("", value)
    if isinstance(value, dict):
        return {k: _resolve_placeholders(v, k) for k, v in value.items()}
    if isinstance(value, list):
        kept: Final = [
            item
            for item in value
            if not (
                isinstance(item, dict)
                and isinstance(item.get("keyword"), str)
                and _PLACEHOLDER.search(item["keyword"])
            )
        ]
        return [_resolve_placeholders(item) for item in kept]
    return value


def _policy_templates_path() -> str:
    configured: Final = os.getenv("LITELLM_POLICY_TEMPLATES_PATH", "").strip()
    if configured:
        return configured
    repo_root: Final = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
    deployed: Final = os.path.join(repo_root, "deploy", "policy_templates.json")
    return deployed if os.path.isfile(deployed) else os.path.join(repo_root, "policy_templates_backup.json")


def load_policy_guardrail_definitions(path: str | None = None) -> tuple[object, ...]:
    templates_path: Final = path or _policy_templates_path()
    if not os.path.isfile(templates_path):
        return ()
    with open(templates_path, encoding="utf-8") as f:
        templates: Final = json.load(f)
    if not isinstance(templates, list):
        return ()
    definitions: dict[str, object] = {}
    for template in templates:
        if not isinstance(template, dict):
            continue
        for definition in template.get("guardrailDefinitions") or ():
            if not isinstance(definition, dict):
                continue
            name = definition.get("guardrail_name")
            if isinstance(name, str) and name and name not in definitions:
                definitions[name] = definition
    return tuple(definitions.values())


async def _persist_guardrail(guardrail: object, prisma_client: "PrismaClient") -> object:
    from litellm.proxy.guardrails.guardrail_endpoints import GUARDRAIL_REGISTRY
    from litellm.proxy.guardrails.guardrail_registry import mounted_guardrail_class

    return await GUARDRAIL_REGISTRY.add_guardrail_to_db(
        guardrail=guardrail,
        prisma_client=prisma_client,
        activated_mounted_class=mounted_guardrail_class(guardrail),
    )


async def seed_policy_guardrails(
    prisma_client: "PrismaClient",
    *,
    force: bool = False,
    save_guardrail: Callable[..., Awaitable[object]] | None = None,
) -> int:
    from litellm.repositories.config_repository import ConfigRepository

    if save_guardrail is None:
        save_guardrail = _persist_guardrail

    config_repository: Final = ConfigRepository(prisma_client)
    if not force and await config_repository.get_param(SEED_MARKER) is not None:
        return 0

    definitions: Final = load_policy_guardrail_definitions()
    created: int = 0
    for definition in definitions:
        guardrail: Final = dict(definition)
        params: Final = dict(_resolve_placeholders(guardrail.get("litellm_params") or {}))
        params["default_on"] = False
        guardrail["litellm_params"] = params
        info: Final = dict(_resolve_placeholders(guardrail.get("guardrail_info") or {}))
        info["source"] = "policy_template"
        guardrail["guardrail_info"] = info
        name: Final = guardrail.get("guardrail_name")
        try:
            existing: Final = await prisma_client.db.litellm_guardrailstable.find_unique(
                where={"guardrail_name": name}
            )
            if existing is not None:
                continue
            await save_guardrail(guardrail=guardrail, prisma_client=prisma_client)
            created += 1
        except Exception as exc:
            verbose_proxy_logger.warning("Failed to seed policy guardrail %s: %s", name, exc)

    await config_repository.set_param(SEED_MARKER, {"created": created})
    return created
