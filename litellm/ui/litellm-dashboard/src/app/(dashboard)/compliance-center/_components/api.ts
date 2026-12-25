import { apiClient } from "@/components/networking";

export interface StandardItem {
  standard_id: string;
  title: string;
  title_zh: string;
  title_en: string;
  scope: "domestic" | "foreign";
  summary: string;
  summary_zh: string;
  summary_en: string;
  default_enabled: boolean;
  enabled: boolean;
  template_ids: string[];
  tags: string[];
  reference: string | null;
}

export interface RecommendedTemplateItem {
  template_id: string;
  name: string;
  name_zh: string;
  description: string;
  description_zh: string;
  standards: string[];
  guardrail_name: string;
  guardrail_class: string;
  mode: string;
  params: Record<string, unknown>;
}

export interface KeywordLibraryItem {
  id: string;
  language: "zh" | "en";
  standard_id?: string | null;
  category: string;
  keywords: string[];
  source_url: string | null;
  source_format: "text" | "json" | "yaml" | null;
  version: string | null;
  last_updated_at: string | null;
  enabled: boolean;
}

export interface ComplianceStandardsResponse {
  standards: StandardItem[];
  recommended_templates: RecommendedTemplateItem[];
}

export interface KeywordLibraryPayload {
  language: "zh" | "en";
  standard_id?: string | null;
  category: string;
  keywords: string[];
  source_url: string | null;
  source_format: "text" | "json" | "yaml" | null;
  version: string | null;
  enabled: boolean;
}

export const getComplianceStandards = (accessToken: string | null, language: "zh" | "en") =>
  apiClient.get<ComplianceStandardsResponse>("/compliance/standards", {
    accessToken,
    query: { language },
  });

export const setStandardEnabled = (accessToken: string | null, standardId: string, enabled: boolean) =>
  apiClient.post(`/compliance/standards/${standardId}/toggle`, {
    accessToken,
    body: { enabled },
  });

export const getKeywordLibraries = (accessToken: string | null, language: "zh" | "en") =>
  apiClient.get<KeywordLibraryItem[]>("/compliance/keyword-libraries", {
    accessToken,
    query: { language },
  });

export const upsertKeywordLibrary = (accessToken: string | null, payload: KeywordLibraryPayload) =>
  apiClient.put<KeywordLibraryItem>("/compliance/keyword-libraries", { accessToken, body: payload });

export const deleteKeywordLibrary = (accessToken: string | null, libraryId: string) =>
  apiClient.delete<{ deleted: boolean }>(`/compliance/keyword-libraries/${libraryId}`, { accessToken });

export const refreshKeywordLibrary = (accessToken: string | null, libraryId: string) =>
  apiClient.post<KeywordLibraryItem>(`/compliance/keyword-libraries/${libraryId}/refresh`, { accessToken });
