# ADR 003: DB-backed per-provider model pricing overrides applied on the live cost map

Status: Accepted

## Context

The gateway loads its baseline price table from `model_prices_and_context_window.json`, which is compiled into the Rust catalog and published as `litellm.model_cost` at import. The dashboard only exposes price data reload and scheduled refresh. Operators need to set input, output, and cache rates for a specific provider and model pair from the dashboard so spend logs and budgets reflect their negotiated or internal rates.

Overriding the bundled JSON file directly would require a rebuild or a mounted file per host and would be overwritten by a price data reload. Calling `litellm.register_model` with `persist_across_reloads=True` survives reloads only inside one process, so other workers and restarted containers would keep billing with the catalog price.

## Decision

The core stores admin-authored pricing overrides in `AI-SecurityGw_ConfigOverrides` under the dedicated `config_type` `model_pricing_overrides`, separate from the cockpit-owned `cockpit_system_config` row defined in ADR 002. A monotonically increasing revision guards each saved document.

The management API accepts and returns rates per million tokens, matching the dashboard's input units, and converts them to per-token rates when writing to the cost map. Accepting per-million field names also keeps pricing edits outside the request-body guard that bans per-token price fields on client inference calls.

The core applies the saved document through `litellm.register_model(..., persist_across_reloads=False)` using the provider-scoped key `<provider>/<model>` and a `litellm_provider` field. This lets `cost_per_token` and `get_model_info` select the override for that provider while leaving the same model name on other providers at their catalog rates. A replay hook on the runtime cost registrations re-asserts the current overrides after any price data reload. Removing an override re-adopts the installed catalog table before applying the remaining overrides, which restores the catalog rate for the removed pair without touching router deployment pricing or other runtime registrations.

Every worker reloads the document on startup, on each periodic config reload poll, and on `litellm_configoverrides` Redis pub/sub notifications. Management endpoints `GET /model/pricing`, `PUT /model/pricing`, and `DELETE /model/pricing/{provider}/{model:path}` are restricted to `PROXY_ADMIN`.

## Alternatives Considered

Editing or mounting a custom `model_prices_and_context_window.json`. This gives one authoritative file but requires filesystem access on every worker and is replaced by the periodic remote or local catalog reload.

Using `litellm.register_model` with `persist_across_reloads=True` from the management endpoint. This is simpler but keeps overrides in process memory only, so they vanish on restart and diverge across workers.

Storing pricing in cockpit's system config snapshot. Cockpit governs deployment and system settings on an internal-only port, while model pricing is an operational setting managed in the serving console by the same admins who manage budgets and cost tracking. Keeping a separate `config_type` preserves the single-writer rule for each row.

## Consequences

Benefits:

- Dashboard edits persist across restarts and price data reloads, and propagate to every worker through the existing config sync paths
- Provider-scoped keys prevent an override for one provider from changing the price of the same model served through another provider
- No schema migration or extra table is needed, and cockpit's config authority is untouched

Costs:

- Workers without Redis pick up changes on the periodic config reload interval rather than immediately
- Overrides apply to `<provider>/<model>` cost lookups, so provider-specific calculators that ignore `litellm.model_cost` for special rate cards are not affected
