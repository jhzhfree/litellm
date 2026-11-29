"""
Mount-point contract between the OSS proxy server and litellm_custom.

The proxy server wires the package through guarded imports; a missing symbol
there silently no-ops the whole enterprise feature surface (empty router, no
hooks). These tests pin every symbol the trunk imports so a rename inside the
package cannot ship unnoticed again.

The trunk import graph is discovered by scanning the litellm source tree for
``from litellm_custom...`` statements (AST-based), so new imports are picked
up automatically instead of a hand-maintained list drifting out of date.
"""

from __future__ import annotations

import ast
import importlib
import asyncio
import os
from typing import Final

import pytest

import litellm_custom.proxy.proxy_server as custom_proxy_server
from litellm_custom.proxy.proxy_server import EnterpriseProxyConfig

_TRUNK_ROOTS: Final[tuple[str, ...]] = ("litellm",)
_SKIP_DIRS: Final[frozenset[str]] = frozenset({"__pycache__", "node_modules", "tests"})


def _collect_trunk_litellm_custom_imports() -> list[tuple[str, tuple[str, ...], str]]:
    """
    Scan the trunk source tree for ``from litellm_custom...`` imports.

    Returns a list of (module_path, imported_names, source_file) tuples.
    """
    repo_root = os.path.normpath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
    findings: list[tuple[str, tuple[str, ...], str]] = []

    for root_name in _TRUNK_ROOTS:
        for dirpath, dirnames, filenames in os.walk(os.path.join(repo_root, root_name)):
            dirnames[:] = [d for d in dirnames if d not in _SKIP_DIRS]
            for filename in filenames:
                if not filename.endswith(".py"):
                    continue
                source_path = os.path.join(dirpath, filename)
                with open(source_path, "r", encoding="utf-8") as f:
                    source = f.read()
                tree = ast.parse(source)
                for node in ast.walk(tree):
                    if isinstance(node, ast.ImportFrom) and node.module and node.module.startswith("litellm_custom"):
                        names = tuple(alias.name for alias in node.names)
                        findings.append((node.module, names, os.path.relpath(source_path, repo_root)))
    return findings


def test_proxy_server_exports_enterprise_proxy_config() -> None:
    config = EnterpriseProxyConfig()
    assert hasattr(config, "load_enterprise_config")
    assert hasattr(config, "get_custom_docs_description")


def test_load_enterprise_config_stores_custom_auth_settings() -> None:
    config = EnterpriseProxyConfig()
    asyncio.run(
        config.load_enterprise_config({"custom_auth_settings": {"mode": "auto"}})
    )
    # Must read through the module: `from ... import custom_auth_settings`
    # binds the pre-load None value and never sees the global rebinding.
    stored = custom_proxy_server.custom_auth_settings
    assert stored is not None
    assert stored["mode"] == "auto"


def test_trunk_scans_find_litellm_custom_imports() -> None:
    """
    Sanity check for the scanner itself: if the trunk no longer imports from
    litellm_custom at all, the contract scan below would pass vacuously.
    """
    findings = _collect_trunk_litellm_custom_imports()
    assert len(findings) > 10, (
        "Expected the trunk to import many symbols from litellm_custom; "
        f"found {len(findings)}. Did the import style change?"
    )


def test_every_trunk_litellm_custom_import_resolves() -> None:
    """
    Import each module the trunk references and resolve every imported symbol.

    A failure here means a trunk import will hit ImportError and the guarded
    import blocks in the proxy server will silently disable that feature.
    """
    findings = _collect_trunk_litellm_custom_imports()
    failures: list[str] = []

    for module_path, names, source_file in findings:
        try:
            module = importlib.import_module(module_path)
        except Exception as exc:  # noqa: BLE001 - report every failure mode
            failures.append(f"{source_file}: cannot import module '{module_path}': {exc!r}")
            continue
        for name in names:
            if not hasattr(module, name):
                failures.append(f"{source_file}: '{module_path}' does not export '{name}'")

    assert not failures, "Broken litellm_custom imports from the trunk:\n" + "\n".join(failures)


@pytest.mark.parametrize(
    "hook_module_name",
    [
        "litellm_custom.enterprise_hooks.banned_keywords",
        "litellm_custom.enterprise_hooks.blocked_user_list",
        "litellm_custom.enterprise_hooks.openai_moderation",
        "litellm_custom.enterprise_hooks.google_text_moderation",
    ],
)
def test_enterprise_hooks_are_importable(hook_module_name: str) -> None:
    importlib.import_module(hook_module_name)
