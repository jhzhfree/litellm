import { oauth2FlowToFormValue, TRANSPORT, type MCPServer } from "@/components/mcp_tools/types";
import type { MountedFormValues } from "@/components/common_components/MountedFormField";

export const CREATE_DEFAULTS: MountedFormValues = {
  allow_all_keys: false,
  available_on_public_internet: true,
  skip_ssl_verification: false,
  delegate_auth_to_upstream: false,
  oauth_passthrough: false,
  proxy_url: "",
};

export const mapMcpEditDefaults = (server: MCPServer): MountedFormValues => ({
  ...server,
  transport: server.spec_path && server.transport !== "stdio" ? TRANSPORT.OPENAPI : server.transport,
  static_headers: Object.entries(server.static_headers ?? {}).map(([header, value]) => ({
    header,
    value: value != null ? String(value) : "",
  })),
  env_vars: Array.isArray(server.env_vars)
    ? server.env_vars.map((entry) => ({
        name: entry.name,
        value: entry.value ?? "",
        scope: entry.scope === "user" ? "user" : "global",
        description: entry.description ?? "",
      }))
    : [],
  extra_headers: server.extra_headers || [],
  skip_ssl_verification: server.mcp_info?.ssl_verify === false,
  proxy_url: server.mcp_info?.proxy_url ?? "",
  oauth_flow_type: oauth2FlowToFormValue(server.oauth2_flow),
  dcr_bridge: Boolean(server.dcr_bridge),
  token_validation_json: server.token_validation ? JSON.stringify(server.token_validation, null, 2) : undefined,
});
