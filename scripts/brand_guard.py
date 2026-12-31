"""Guard the AI安全网关 / AI-SecurityGw product surfaces against legacy branding.

Run from the repository root::

    python3 scripts/brand_guard.py

The guard covers product-visible code, UI, deployment configuration, scripts,
CI definitions, and product documentation. Upstream SDK identifiers, Python
module paths, database table names, and legal notices are intentionally out of
scope so that API and dependency compatibility is preserved.
"""

import sys
from collections.abc import Iterable, Mapping
from pathlib import Path
from typing import Final

ROOT: Final = Path(__file__).resolve().parent.parent

FORBIDDEN_MARKERS: Final[tuple[str, ...]] = (
    "Security Gateway",
    "AI-GovernanceGw",
    "AI治理网关",
    "AI-Tokengw",
    "ai-tokengw",
    "ai_tokengw",
    "LiteLLM Proxy",
    "LiteLLM Policy Engine",
    "LiteLLM Admin",
    "LiteLLM Enterprise",
    "LiteLLM Model Cost Map",
    "LiteLLM Model Hub",
    "LiteLLM:",
    "LiteLLM Retried",
    "LiteLLM Max Retries",
    "LiteLLM.Logging",
    "LiteLLM.Success_Call Error",
    "LiteLLM Redis Cach",
    "LiteLLM Virtual Key",
    "LiteLLM prices above what",
    "POST Request Sent from LiteLLM",
    "Request Sent from LiteLLM",
    "Logging Details LiteLLM-",
)

FORBIDDEN_DEPLOY_ENV: Final[tuple[str, ...]] = (
    "LITELLM_MASTER_KEY",
    "LITELLM_MODEL_COST_MAP_PATH",
    "LITELLM_MODEL_COST_MAP_URL",
    "LITELLM_LOCAL_MODEL_COST_MAP",
    "LITELLM_POLICY_TEMPLATES_PATH",
    "LITELLM_GUARDRAIL_VIOLATION_MESSAGE_LOCALE",
    "LITELLM_UI_IDENTITY_ADMIN_URL",
    "LITELLM_UI_PROMETHEUS_URL",
    "LITELLM_BACKEND_URL",
    "LITELLM_OFFLINE_MODE",
    "LITELLM_TELEMETRY_DISABLED",
    "LITELLM_LOG",
    "LITELLM_LICENSE",
    "LITELLM_SUPPRESS_STARTUP_OUTPUT",
    "LITELLM_UI_PATH",
)

SCAN_ROOTS: Final[tuple[str, ...]] = (
    "litellm/ui/litellm-dashboard/src",
    "litellm/ui/litellm-dashboard/public",
    "litellm/proxy",
    "litellm/integrations",
    "litellm/_logging.py",
    "litellm/_product_env.py",
    "litellm/exceptions.py",
    "litellm/litellm_core_utils/litellm_logging.py",
    "litellm/caching/redis_cache.py",
    "litellm/constants.py",
    "litellm/budget_manager.py",
    "custom",
    "cockpit",
    "deploy",
    "scripts",
    "docs/adrs",
    "docs/product",
    "docs/deployment",
    "docs/identity",
    "docs/tooling",
    ".github/workflows",
)

TOP_LEVEL_DOCS: Final[tuple[str, ...]] = (
    "README.md",
    "README.zh.md",
    "LOCAL_DEV.md",
    "ARCHITECTURE.zh.md",
    "CONTRIBUTING.md",
    "CONTRIBUTING.zh.md",
    "SECURITY.md",
    "SECURITY.zh.md",
)

EXCLUDED_PARTS: Final[frozenset[str]] = frozenset(
    {
        "__pycache__",
        "node_modules",
        "_experimental",
        "out",
        ".next",
        "manual_images",
    }
)

EXCLUDED_FILES: Final[frozenset[str]] = frozenset(
    {
        "scripts/brand_guard.py",
        ".github/workflows/brand-guard.yml",
        "deploy/.env",
        "model_prices_and_context_window.json",
        "deploy/model_prices_and_context_window.json",
        "LICENSE",
        "NOTICE",
        "uv.lock",
    }
)

TEXT_SUFFIXES: Final[frozenset[str]] = frozenset(
    {".py", ".ts", ".tsx", ".js", ".jsx", ".json", ".yml", ".yaml", ".md", ".sh", ".conf", ".html", ".svg", ".css", ".txt"}
)

# Internal Python logger names remain LiteLLM* for upstream handler and test compatibility;
# the operator-facing log format in _logging.py renders AI-SecurityGw instead.
EXCLUDED_LINES: Final[Mapping[str, tuple[str, ...]]] = {
    "litellm/_logging.py": ('logging.getLogger("LiteLLM',),
    "litellm/integrations/otel/model/semconv.py": ("class LiteLLM:",),
    # Section 9.1 documents how pre-V1.1 deployments migrate their legacy project and volume names.
    "deploy/INSTALL_UBUNTU24.md": ("ai-tokengw", "ai_tokengw"),
}


def iter_targets() -> Iterable[Path]:
    seen: set[Path] = set()
    for rel in (*SCAN_ROOTS, *TOP_LEVEL_DOCS):
        path = ROOT / rel
        if path.is_file():
            candidates: Iterable[Path] = (path,)
        elif path.is_dir():
            candidates = (p for p in path.rglob("*") if p.is_file())
        else:
            continue
        for candidate in candidates:
            if EXCLUDED_PARTS.intersection(candidate.relative_to(ROOT).parts):
                continue
            rel_name = candidate.relative_to(ROOT).as_posix()
            if rel_name in EXCLUDED_FILES or candidate.suffix not in TEXT_SUFFIXES:
                continue
            if candidate not in seen:
                seen.add(candidate)
                yield candidate


def scan() -> tuple[list[str], int]:
    violations: list[str] = []
    checked = 0
    for path in iter_targets():
        checked += 1
        rel_name = path.relative_to(ROOT).as_posix()
        markers: tuple[str, ...] = (
            FORBIDDEN_DEPLOY_ENV if rel_name.startswith("deploy/") and path.suffix != ".md" else FORBIDDEN_MARKERS
        )
        try:
            content = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        allowed = EXCLUDED_LINES.get(rel_name, ())
        for line_no, line in enumerate(content.splitlines(), start=1):
            if any(fragment in line for fragment in allowed):
                continue
            for marker in markers:
                if marker in line:
                    violations.append(f"{rel_name}:{line_no}: {marker}")
    return violations, checked


def main() -> int:
    violations, checked = scan()
    if violations:
        sys.stdout.write(f"Brand guard failed: {len(violations)} violation(s) in {checked} files\n")
        for entry in violations[:50]:
            sys.stdout.write(f"  {entry}\n")
        if len(violations) > 50:
            sys.stdout.write(f"  ... and {len(violations) - 50} more\n")
        return 1
    sys.stdout.write(f"Brand guard passed: {checked} files checked, 0 legacy brand markers\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
