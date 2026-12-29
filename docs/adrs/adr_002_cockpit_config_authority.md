# ADR 002: Cockpit as an independent system config service with authoritative push-down

Status: Accepted

## Context

The domestic enterprise gateway product plan calls for system-level configuration (deployment settings, certificates, backup and upgrade policy, offline operations, license and SBOM metadata, policy version publishing) to be manageable separately from the model-serving console. The target deployment is single-enterprise private delivery on the `ai-gw-2` fork, where the proxy core and the Next.js dashboard already run as split images behind `deploy/nginx.split.conf`.

The fork has no Go governance plane and no Vue3 console. Rebuilding the data plane in another language would duplicate the router, auth, and cost machinery already present and would break the image build and deployment chain used for 22.6. We therefore extend the existing fork.

Two requirements shape the config path. Cockpit must be isolated from the serving console and reachable only on the internal network on a configurable port. Config must have one writer so a concurrent edit from the dashboard cannot silently overwrite a cockpit change.

## Decision

Cockpit is a standalone FastAPI service in `cockpit/` built as its own image `ai-gw/cockpit:1` and exposed on a configurable internal port (`COCKPIT_PORT`, default 4002, bound to the internal interface only). It does not share the core process or the dashboard port.

System configuration is authoritative in cockpit. Cockpit stores versioned config in its own file store on a mounted volume and pushes a snapshot to the core over an internal endpoint `POST /internal/v1/cockpit/config`, authenticated by a shared secret `COCKPIT_INTERNAL_TOKEN` that is never exposed outside the internal network. The core writes the received snapshot into `AI-SecurityGw_ConfigOverrides` under a dedicated `config_type` and never accepts direct edits to that key from management endpoints, so there is a single writer and no dual-write conflict. A monotonic revision on each snapshot lets the core reject stale pushes, and `config_sync_pubsub` already propagates `litellm_configoverrides` changes to other workers.

Identity reuses the `identity-platform` Keycloak realm. Cockpit validates the JWT against `JWT_PUBLIC_KEY_URL`, `JWT_ISSUER`, and `JWT_AUDIENCE` from `gateway-sso.env` and restricts system config mutations to admin roles. Cockpit does not implement a second IdP.

The RMB authoritative ledger described in the product plan is deferred to stage 4. Until then the core's spend logs remain diagnostic and reconciliation data, not a billing authority.

## Alternatives Considered

Building a separate Go governance executor and Vue3 console as the plan originally sketched. This would match the plan's control-plane/data-plane split on paper, but requires standing up a second runtime, duplicating auth and routing, and maintaining two build chains for a single-enterprise private deployment. The fork already provides the required primitives, so the cost is not justified for this delivery.

Hosting cockpit as a route inside the existing dashboard and sharing its port. This is simpler to deploy, but couples system config availability and access control to the serving UI, and cannot satisfy the requirement for an independent service on a configurable internal port.

Letting cockpit and the core both write `AI-SecurityGw_ConfigOverrides` directly against the shared database. This avoids an internal HTTP hop, but creates two writers for the same config rows and makes conflict resolution and audit attribution unreliable. Pushing from one authority keeps the write path single and auditable.

## Consequences

Benefits:

- System config has one writer and an explicit push-down path, so dashboard edits cannot clobber cockpit state
- Cockpit can be restarted, scaled, or taken offline on its own port without touching model serving
- Reusing Keycloak and the existing `AI-SecurityGw_ConfigOverrides` sync path keeps new code and new tables to a minimum

Costs:

- The core needs a new internal endpoint guarded by a shared secret, and that secret must be provisioned in both services on deployment
- Config propagation is eventually consistent across workers through `config_sync_pubsub`, so cockpit should surface push acknowledgements rather than assume instant global effect
- Cockpit keeps its own versioned config store on a mounted volume, so that volume is an additional backup target alongside the core database
