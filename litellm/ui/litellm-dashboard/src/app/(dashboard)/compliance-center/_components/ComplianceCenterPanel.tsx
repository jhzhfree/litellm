import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { PageContent, PageTabs, PageTabsBar, PageTabsTrigger } from "@/components/shared/Page";
import { PageHeader, PageHeaderDescription, PageHeaderTitle } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { createGuardrailCall, getGuardrailsList, updateGuardrailCall } from "@/components/networking";
import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import {
  deleteKeywordLibrary,
  getComplianceStandards,
  getKeywordLibraries,
  refreshKeywordLibrary,
  setStandardEnabled,
  upsertKeywordLibrary,
  type KeywordLibraryItem,
  type KeywordLibraryPayload,
  type RecommendedTemplateItem,
  type StandardItem,
} from "./api";

interface ExistingGuardrail {
  guardrail_id?: string;
  guardrail_name: string;
  litellm_params?: Record<string, unknown>;
}

const ALL_STANDARDS_SENTINEL = "__all__";

const EMPTY_FORM = {
  category: "",
  standard_id: ALL_STANDARDS_SENTINEL,
  keywords: "",
  source_url: "",
  source_format: "text" as "text" | "json" | "yaml",
  enabled: true,
};

export default function ComplianceCenterPanel() {
  const { t, i18n } = useTranslation();
  const { accessToken } = useAuthorized();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("standards");
  const [language, setLanguage] = useState<"zh" | "en">(() => (i18n.language.startsWith("zh") ? "zh" : "en"));
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const standardsQuery = useQuery({
    queryKey: ["compliance-standards", accessToken, language],
    queryFn: () => getComplianceStandards(accessToken, language),
    enabled: Boolean(accessToken),
  });
  const guardrailsQuery = useQuery({
    queryKey: ["compliance-guardrails", accessToken],
    queryFn: () => getGuardrailsList(accessToken),
    enabled: Boolean(accessToken),
  });
  const librariesQuery = useQuery({
    queryKey: ["compliance-keyword-libraries", accessToken, language],
    queryFn: () => getKeywordLibraries(accessToken, language),
    enabled: Boolean(accessToken),
  });

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["compliance-standards"] }),
      queryClient.invalidateQueries({ queryKey: ["compliance-guardrails"] }),
      queryClient.invalidateQueries({ queryKey: ["compliance-keyword-libraries"] }),
    ]);
  };

  const standards = standardsQuery.data?.standards ?? [];
  const templates = standardsQuery.data?.recommended_templates ?? [];
  const existingGuardrails = (guardrailsQuery.data?.guardrails ?? []) as ExistingGuardrail[];
  const libraries = librariesQuery.data ?? [];

  const runAction = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await invalidateAll();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStandard = (standard: StandardItem, enabled: boolean) =>
    runAction(async () => {
      await setStandardEnabled(accessToken, standard.standard_id, enabled);
    });

  const isTemplateEnabled = (template: RecommendedTemplateItem): boolean => {
    const match = existingGuardrails.find((g) => g.guardrail_name === template.guardrail_name);
    return match?.litellm_params?.default_on === true;
  };

  const handleToggleTemplate = (template: RecommendedTemplateItem, enabled: boolean) =>
    runAction(async () => {
      const match = existingGuardrails.find((g) => g.guardrail_name === template.guardrail_name);
      if (match?.guardrail_id) {
        const updateData = {
          litellm_params: { ...(match.litellm_params ?? {}), default_on: enabled },
        };
        await updateGuardrailCall(accessToken, match.guardrail_id, updateData);
      } else if (enabled) {
        const payload = {
          guardrail_name: template.guardrail_name,
          litellm_params: {
            guardrail: template.guardrail_class,
            mode: template.mode,
            ...template.params,
          },
          guardrail_info: { description: template.description },
        };
        await createGuardrailCall(accessToken, payload);
      }
    });

  const startEdit = (library: KeywordLibraryItem) => {
    const nextForm = {
      category: library.category,
      standard_id: library.standard_id ?? ALL_STANDARDS_SENTINEL,
      keywords: library.keywords.join("\n"),
      source_url: library.source_url ?? "",
      source_format: library.source_format ?? "text",
      enabled: library.enabled,
    };
    setEditingId(library.id);
    setForm(nextForm);
  };

  const handleSaveLibrary = () =>
    runAction(async () => {
      const payload: KeywordLibraryPayload = {
        language,
        standard_id: form.standard_id === ALL_STANDARDS_SENTINEL ? null : form.standard_id,
        category: form.category.trim(),
        keywords: form.keywords
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        source_url: form.source_url.trim() || null,
        source_format: form.source_url.trim() ? form.source_format : null,
        version: null,
        enabled: form.enabled,
      };
      await upsertKeywordLibrary(accessToken, payload);
      setForm(EMPTY_FORM);
      setEditingId(null);
    });

  const handleRefresh = (libraryId: string) =>
    runAction(async () => {
      await refreshKeywordLibrary(accessToken, libraryId);
    });

  const handleDelete = (libraryId: string) =>
    runAction(async () => {
      await deleteKeywordLibrary(accessToken, libraryId);
      if (editingId === libraryId) {
        setEditingId(null);
        setForm(EMPTY_FORM);
      }
    });

  const renderStandard = (standard: StandardItem) => (
    <div key={standard.standard_id} className="flex items-center justify-between gap-4 border-b py-3 last:border-b-0">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="font-medium">{standard.title}</span>
          <Badge variant="outline">{standard.standard_id}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">{standard.summary}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">
          {standard.enabled ? t("complianceCenter.enabled") : t("complianceCenter.disabled")}
        </span>
        <Switch
          checked={standard.enabled}
          disabled={busy}
          onCheckedChange={(checked) => void handleToggleStandard(standard, checked)}
        />
      </div>
    </div>
  );

  return (
    <PageContent>
      <PageHeader>
        <PageHeaderTitle>{t("complianceCenter.title")}</PageHeaderTitle>
        <PageHeaderDescription>{t("complianceCenter.description")}</PageHeaderDescription>
      </PageHeader>
      <div className="flex items-center gap-3">
        <Label htmlFor="compliance-language">{t("complianceCenter.language")}</Label>
        <Select value={language} onValueChange={(value) => setLanguage(value as "zh" | "en")}>
          <SelectTrigger id="compliance-language" className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="zh">{t("complianceCenter.languageZh")}</SelectItem>
            <SelectItem value="en">{t("complianceCenter.languageEn")}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <PageTabs value={activeTab} onValueChange={setActiveTab}>
        <PageTabsBar>
          <PageTabsTrigger value="standards">{t("complianceCenter.standardsTab")}</PageTabsTrigger>
          <PageTabsTrigger value="templates">{t("complianceCenter.templatesTab")}</PageTabsTrigger>
          <PageTabsTrigger value="keywords">{t("complianceCenter.keywordsTab")}</PageTabsTrigger>
        </PageTabsBar>
        <TabsContent value="standards" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{language === "zh" ? t("complianceCenter.domestic") : t("complianceCenter.foreign")}</CardTitle>
            </CardHeader>
            <CardContent>{standards.map(renderStandard)}</CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="templates" className="space-y-4">
          {templates.map((template) => {
            const enabled = isTemplateEnabled(template);
            return (
              <Card key={template.template_id}>
                <CardHeader>
                  <CardTitle>{template.name}</CardTitle>
                  <CardDescription>{template.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex items-center justify-between gap-4">
                  <div className="flex flex-wrap gap-1">
                    {template.standards.map((s) => (
                      <Badge key={s} variant="secondary">
                        {s}
                      </Badge>
                    ))}
                  </div>
                  <Button
                    variant={enabled ? "destructive" : "default"}
                    disabled={busy}
                    onClick={() => void handleToggleTemplate(template, !enabled)}
                  >
                    {enabled ? t("complianceCenter.disable") : t("complianceCenter.enable")}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>
        <TabsContent value="keywords" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{form.category ? t("complianceCenter.save") : t("complianceCenter.add")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="library-category">{t("complianceCenter.category")}</Label>
                <Input
                  id="library-category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="cn_core_values_zh"
                />
              </div>
              <div className="flex items-center gap-3">
                <Label htmlFor="library-standard">{t("complianceCenter.standard")}</Label>
                <Select
                  value={form.standard_id}
                  onValueChange={(value) => setForm({ ...form, standard_id: value ?? ALL_STANDARDS_SENTINEL })}
                >
                  <SelectTrigger id="library-standard" className="w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_STANDARDS_SENTINEL}>{t("complianceCenter.allStandards")}</SelectItem>
                    {standards.map((s) => (
                      <SelectItem key={s.standard_id} value={s.standard_id}>
                        {s.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="library-keywords">{t("complianceCenter.keywords")}</Label>
                <Textarea
                  id="library-keywords"
                  rows={5}
                  value={form.keywords}
                  onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="library-source-url">{t("complianceCenter.sourceUrl")}</Label>
                <Input
                  id="library-source-url"
                  value={form.source_url}
                  onChange={(e) => setForm({ ...form, source_url: e.target.value })}
                  placeholder="https://example.com/keywords.txt"
                />
              </div>
              <div className="flex items-center gap-3">
                <Label htmlFor="library-source-format">{t("complianceCenter.sourceFormat")}</Label>
                <Select
                  value={form.source_format}
                  onValueChange={(value) => setForm({ ...form, source_format: value as "text" | "json" | "yaml" })}
                >
                  <SelectTrigger id="library-source-format" className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="text">{t("complianceCenter.formatText")}</SelectItem>
                    <SelectItem value="json">{t("complianceCenter.formatJson")}</SelectItem>
                    <SelectItem value="yaml">{t("complianceCenter.formatYaml")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={form.enabled} onCheckedChange={(checked) => setForm({ ...form, enabled: checked })} />
                <Label>{t("complianceCenter.enabledState")}</Label>
              </div>
              <div className="flex gap-2">
                <Button disabled={busy || !form.category.trim()} onClick={() => void handleSaveLibrary()}>
                  {t("complianceCenter.save")}
                </Button>
                {editingId && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEditingId(null);
                      setForm(EMPTY_FORM);
                    }}
                  >
                    {t("complianceCenter.cancel")}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
          {error && <p className="text-sm text-destructive">{error}</p>}
          {libraries.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("complianceCenter.noLibraries")}</p>
          ) : (
            libraries.map((library) => (
              <Card key={library.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{library.category}</CardTitle>
                    <Badge variant={library.enabled ? "default" : "secondary"}>
                      {library.keywords.length} {t("complianceCenter.keywordCount")}
                    </Badge>
                  </div>
                  <CardDescription>
                    {library.standard_id ?? t("complianceCenter.allStandards")}
                    {library.source_url ? ` | ${library.source_url}` : ""}
                    {library.version ? ` | ${t("complianceCenter.version")}: ${library.version}` : ""}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  <Button variant="outline" disabled={busy} onClick={() => startEdit(library)}>
                    {t("complianceCenter.save")}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy || !library.source_url}
                    onClick={() => void handleRefresh(library.id)}
                  >
                    {t("complianceCenter.refresh")}
                  </Button>
                  <Button variant="destructive" disabled={busy} onClick={() => void handleDelete(library.id)}>
                    {t("complianceCenter.delete")}
                  </Button>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </PageTabs>
    </PageContent>
  );
}
