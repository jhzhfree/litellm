import React, { useEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import type { ParseKeys } from "i18next";
import { Trans, useTranslation } from "react-i18next";
import { productNames } from "@/i18n/untranslated/productNames";
import i18n from "@/i18n/i18n";
import { apiClient } from "@/components/networking";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AgentFormField, type AgentFormValues } from "./AgentFormKit";
import {
  entraTenantFromIssuer,
  IDENTITY_UUID_PATTERN,
  isBoundIdentityProvider,
  OKTA_ISSUER_PATTERN,
} from "./agent_identity";
import { codeSamples } from "@/i18n/untranslated/codeSamples";

const EXECUTION_MODE_OPTIONS: { value: string; labelKey: ParseKeys }[] = [
  { value: "autonomous", labelKey: "agents.identityFields.executionModes.autonomous" },
  { value: "delegated", labelKey: "agents.identityFields.executionModes.delegated" },
  { value: "both", labelKey: "agents.identityFields.executionModes.both" },
];
const EXECUTION_OPTIONS: { value: string; labelKey: ParseKeys }[] = [
  { value: "enabled", labelKey: "agents.identityFields.execution.enabled" },
  { value: "disabled", labelKey: "agents.identityFields.execution.disabled" },
];

type IssuerList = { issuers?: string[]; error?: string };

export const AgentIdentityFields = ({ accessToken }: { accessToken: string | null }) => {
  const { t } = useTranslation();
  const providerOptions = [
    { value: "none", label: t("agents.identityFields.providers.none") },
    { value: "microsoft_entra", label: "Microsoft Entra ID" },
    { value: "okta", label: productNames.okta },
    { value: "external_oidc", label: t("agents.identityFields.providers.externalOidc") },
  ];
  const provider = useWatch<AgentFormValues>({ name: "identity_provider" });
  const mode = useWatch<AgentFormValues>({ name: "execution_mode" });
  const external = provider === "external_oidc";
  const { setValue } = useFormContext<AgentFormValues>();
  const showScopes = mode !== "autonomous" && mode !== undefined;
  const [byProvider, setByProvider] = useState<Partial<Record<string, IssuerList>>>({});
  const current = typeof provider === "string" ? byProvider[provider] : undefined;
  const issuers = current?.issuers ?? [];
  const error = current?.error ?? null;
  const tenants = issuers.flatMap((issuer) => {
    const tenant = entraTenantFromIssuer(issuer);
    if (external) return tenant ? [] : [issuer];
    return tenant ? [tenant] : [];
  });

  useEffect(() => {
    if (!accessToken || typeof provider !== "string" || !isBoundIdentityProvider(provider)) return;
    let active = true;
    const path =
      provider === "okta"
        ? "/v1/agents/identity/providers/okta"
        : "/v1/agents/identity/providers";
    apiClient
      .get<string[]>(path, { accessToken })
      .then((issuers) => {
        if (active) setByProvider((all) => ({ ...all, [provider]: { issuers } }));
      })
      .catch(() => {
        const failure = i18n.t("agents.identityFields.errors.providersLoadFailed");
        if (active) setByProvider((all) => ({ ...all, [provider]: { ...all[provider], error: failure } }));
      });
    return () => {
      active = false;
    };
  }, [accessToken, provider]);

  const changeProvider = (next: string | null, onChange: (value: unknown) => void) => {
    onChange(next);
    setValue("identity_tenant_id", "");
    setValue("identity_client_id", "");
    setValue("identity_service_principal_id", "");
    setValue("identity_required_roles", "");
    setValue("identity_required_scopes", next === "external_oidc" ? "gateway.invoke" : "user_impersonation");
    setValue("execution_mode", "autonomous");
  };

  const identityText = (entraKey: ParseKeys, externalKey: ParseKeys): string =>
    t(external ? externalKey : entraKey);

  return (
    <>
      <section
        aria-label={t("agents.identityFields.regionLabel")}
        className="my-6 space-y-4 rounded-lg border border-border p-4"
      >
        <div>
          <h3 className="font-medium">{t("agents.identityFields.title")}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t("agents.identityFields.description")}</p>
        </div>
        <AgentFormField name="identity_provider" label={t("agents.identityFields.provider")} defaultValue="none">
          {({ value, onChange, id }) => (
            <Select
              items={providerOptions}
              value={typeof value === "string" ? value : "none"}
              onValueChange={(next) => changeProvider(next, onChange)}
            >
              <SelectTrigger id={id}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {providerOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </AgentFormField>
        {(provider === "microsoft_entra" || external) && (
          <>
            <AgentFormField
              name="identity_tenant_id"
              label={identityText(
                "agents.identityFields.tenant.label",
                "agents.identityFields.external.issuer",
              )}
              rules={{
                required: identityText(
                  "agents.identityFields.tenant.required",
                  "agents.identityFields.external.issuerRequired",
                ),
              }}
            >
              {({ value, onChange, id }) => (
                <Select value={typeof value === "string" ? value : ""} onValueChange={onChange}>
                  <SelectTrigger id={id}>
                    <SelectValue
                      placeholder={identityText(
                        "agents.identityFields.tenant.placeholder",
                        "agents.identityFields.external.issuerRequired",
                      )}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {tenants.map((tenant) => (
                      <SelectItem key={tenant} value={tenant}>
                        {tenant}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </AgentFormField>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            {!error && tenants.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {identityText(
                  "agents.identityFields.tenant.noneAvailable",
                  "agents.identityFields.external.noIssuers",
                )}
              </p>
            )}
            <AgentFormField
              name="identity_client_id"
              label={t("agents.identityFields.clientId.label")}
              rules={{
                required: identityText(
                  "agents.identityFields.clientId.required",
                  "agents.identityFields.external.clientRequired",
                ),
                ...(external
                  ? {}
                  : {
                      pattern: {
                        value: IDENTITY_UUID_PATTERN,
                        message: t("agents.identityFields.clientId.invalid"),
                      },
                    }),
              }}
              description={
                external ? (
                  t("agents.identityFields.external.claimNote")
                ) : (
                  <Trans
                    i18nKey="agents.identityFields.clientId.description"
                    components={{
                      registrations: (
                        <a className="underline" href="https://entra.microsoft.com/" target="_blank" rel="noreferrer" />
                      ),
                    }}
                  />
                )
              }
            >
              {({ value, onChange, ref, ...control }) => (
                <Input
                  {...control}
                  ref={ref}
                  value={typeof value === "string" ? value : ""}
                  onChange={onChange}
                  placeholder={external ? "" : "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"}
                />
              )}
            </AgentFormField>
            <ExecutionModeField autonomousOnly={external} />
            <AgentFormField
              name="identity_service_principal_id"
              label={identityText(
                "agents.identityFields.servicePrincipal.label",
                "agents.identityFields.external.subject",
              )}
              rules={{
                required:
                  external || mode !== "delegated"
                    ? identityText(
                        "agents.identityFields.servicePrincipal.required",
                        "agents.identityFields.external.subjectRequired",
                      )
                    : false,
                ...(external
                  ? {}
                  : {
                      pattern: {
                        value: IDENTITY_UUID_PATTERN,
                        message: t("agents.identityFields.servicePrincipal.invalid"),
                      },
                    }),
              }}
              description={
                external ? (
                  t("agents.identityFields.external.claimNote")
                ) : (
                  <Trans
                    i18nKey="agents.identityFields.servicePrincipal.description"
                    components={{
                      enterprise: (
                        <a
                          className="underline"
                          href="https://entra.microsoft.com/#view/Microsoft_AAD_IAM/StartboardApplicationsMenuBlade/~/AppAppsPreview"
                          target="_blank"
                          rel="noreferrer"
                        />
                      ),
                    }}
                  />
                )
              }
            >
              {({ value, onChange, ref, ...control }) => (
                <Input {...control} ref={ref} value={typeof value === "string" ? value : ""} onChange={onChange} />
              )}
            </AgentFormField>

            {!external && (
              <AgentFormField
                name="identity_required_roles"
                label={t("agents.identityFields.requiredRoles.label")}
                description={t("agents.identityFields.requiredRoles.description")}
              >
                {({ value, onChange, ref, ...control }) => (
                  <Input
                    {...control}
                    ref={ref}
                    value={typeof value === "string" ? value : ""}
                    onChange={onChange}
                    placeholder={codeSamples.agents.identityScope}
                  />
                )}
              </AgentFormField>
            )}

            {(external || showScopes) && (
              <>
                <AgentFormField
                  name="identity_required_scopes"
                  label={t("agents.identityFields.requiredScopes.label")}
                  defaultValue={external ? "gateway.invoke" : "user_impersonation"}
                  rules={{ required: t("agents.identityFields.requiredScopes.required") }}
                >
                  {({ value, onChange, ref, ...control }) => (
                    <Input
                      {...control}
                      ref={ref}
                      value={
                        typeof value === "string"
                          ? value
                          : external
                            ? "gateway.invoke"
                            : "user_impersonation"
                      }
                      onChange={onChange}
                    />
                  )}
                </AgentFormField>
                <p className="text-sm text-muted-foreground">{t("agents.identityFields.requiredScopes.note")}</p>
              </>
            )}
            <ExecutionField />
            <p className="text-sm text-muted-foreground">{t("agents.identityFields.verificationNote")}</p>
          </>
        )}
        {provider === "okta" && (
          <OktaIdentityFields
            issuers={issuers.filter((issuer) => OKTA_ISSUER_PATTERN.test(issuer))}
            loaded={current?.issuers !== undefined}
            error={error}
          />
        )}
      </section>
    </>
  );
};

const ExecutionModeField = ({ autonomousOnly = false }: { autonomousOnly?: boolean }) => {
  const { t } = useTranslation();
  const options = autonomousOnly ? EXECUTION_MODE_OPTIONS.slice(0, 1) : EXECUTION_MODE_OPTIONS;
  return (
    <AgentFormField name="execution_mode" label={t("agents.identityFields.executionMode")} defaultValue="autonomous">
      {({ value, onChange, id }) => (
        <Select
          items={options.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
          value={typeof value === "string" ? value : "autonomous"}
          onValueChange={onChange}
        >
          <SelectTrigger id={id}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {t(option.labelKey)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </AgentFormField>
  );
};

const ExecutionField = () => {
  const { t } = useTranslation();
  return (
    <AgentFormField name="enabled" label={t("agents.identityFields.executionLabel")} defaultValue={true}>
      {({ value, onChange, id }) => (
        <Select
          items={EXECUTION_OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
          value={value === false ? "disabled" : "enabled"}
          onValueChange={(next) => onChange(next === "enabled")}
        >
          <SelectTrigger id={id}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {EXECUTION_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {t(option.labelKey)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </AgentFormField>
  );
};

const OktaIdentityFields = ({
  issuers,
  loaded,
  error,
}: {
  issuers: string[];
  loaded: boolean;
  error: string | null;
}) => {
  const { t } = useTranslation();
  const noneAvailable = !error && loaded && issuers.length === 0;
  return (
    <>
      <AgentFormField
        name="identity_okta_issuer"
        label={t("agents.identityFields.okta.issuer.label")}
        rules={{
          required: t("agents.identityFields.okta.issuer.required"),
          validate: (issuer, values) => {
            if ((values.execution_mode ?? "autonomous") === "delegated") return true;
            if (typeof issuer === "string" && issuer.includes("/oauth2/")) return true;
            return t("agents.identityFields.okta.issuer.autonomousRequiresCustom");
          },
        }}
        description={t("agents.identityFields.okta.issuer.description")}
      >
        {({ value, onChange, id }) => (
          <Select value={typeof value === "string" ? value : ""} onValueChange={onChange}>
            <SelectTrigger id={id}>
              <SelectValue placeholder={t("agents.identityFields.okta.issuer.placeholder")} />
            </SelectTrigger>
            <SelectContent>
              {issuers.map((issuer) => (
                <SelectItem key={issuer} value={issuer}>
                  {issuer}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </AgentFormField>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {noneAvailable && (
        <p className="text-sm text-muted-foreground">{t("agents.identityFields.okta.issuer.noneAvailable")}</p>
      )}
      <AgentFormField
        name="identity_okta_client_id"
        label={t("agents.identityFields.okta.clientId.label")}
        rules={{
          required: t("agents.identityFields.okta.clientId.required"),
          validate: (value) =>
            (typeof value === "string" && value.trim() !== "") || t("agents.identityFields.okta.clientId.required"),
        }}
        description={t("agents.identityFields.okta.clientId.description")}
      >
        {({ value, onChange, ref, ...control }) => (
          <Input {...control} ref={ref} value={typeof value === "string" ? value : ""} onChange={onChange} />
        )}
      </AgentFormField>
      <AgentFormField
        name="identity_okta_required_scopes"
        label={t("agents.identityFields.okta.requiredScopes.label")}
        description={t("agents.identityFields.okta.requiredScopes.description")}
      >
        {({ value, onChange, ref, ...control }) => (
          <Input {...control} ref={ref} value={typeof value === "string" ? value : ""} onChange={onChange} />
        )}
      </AgentFormField>
      <ExecutionModeField />
      <ExecutionField />
      <p className="text-sm text-muted-foreground">{t("agents.identityFields.okta.verificationNote")}</p>
    </>
  );
};
