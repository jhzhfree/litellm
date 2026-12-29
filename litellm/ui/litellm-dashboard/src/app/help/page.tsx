"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Layers,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  HELP_ARTICLES,
  HELP_CATEGORIES,
  helpArticlesForCategory,
  helpCategoryById,
  matchesHelpSearch,
  type HelpArticle,
  type HelpCategoryId,
  type HelpLanguage,
  type HelpRole,
  type HelpRoleFilter,
  type LocalizedText,
} from "@/components/help/helpContent";
import { cn } from "@/lib/cva.config";
import { uiHref } from "@/utils/uiHref";

const ROLE_FILTERS: readonly HelpRoleFilter[] = ["all", "ops", "security", "user"];
const ROLE_LABEL_KEYS: Record<HelpRoleFilter, "help.roles.all" | "help.roles.ops" | "help.roles.security" | "help.roles.user"> = {
  all: "help.roles.all",
  ops: "help.roles.ops",
  security: "help.roles.security",
  user: "help.roles.user",
};
const CATEGORY_LABEL_KEYS: Record<
  HelpCategoryId,
  | "help.categories.deployment"
  | "help.categories.models"
  | "help.categories.keysBudgets"
  | "help.categories.auditLogs"
  | "help.categories.mcp"
  | "help.categories.devicesAuth"
  | "help.categories.troubleshooting"
> = {
  deployment: "help.categories.deployment",
  models: "help.categories.models",
  "keys-budgets": "help.categories.keysBudgets",
  "audit-logs": "help.categories.auditLogs",
  mcp: "help.categories.mcp",
  "devices-auth": "help.categories.devicesAuth",
  troubleshooting: "help.categories.troubleshooting",
};

const pickText = (text: LocalizedText, language: HelpLanguage): string => text[language];

export default function HelpPage() {
  const { t, i18n } = useTranslation();
  const language: HelpLanguage = (i18n.resolvedLanguage ?? i18n.language).startsWith("zh") ? "zh" : "en";

  const [category, setCategory] = useState<HelpCategoryId | "all">("all");
  const [role, setRole] = useState<HelpRoleFilter>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filteredArticles = useMemo(() => {
    const byCategory = helpArticlesForCategory(category);
    const byRole =
      role === "all" ? byCategory : byCategory.filter((article) => article.roles.includes(role as HelpRole));
    return byRole.filter((article) => matchesHelpSearch(article, language, query));
  }, [category, role, query, language]);

  const activeArticle: HelpArticle | null =
    filteredArticles.find((article) => article.id === selectedId) ?? filteredArticles[0] ?? null;

  const resetFilters = () => {
    setCategory("all");
    setRole("all");
    setQuery("");
    setSelectedId(null);
  };

  const selectCategory = (next: HelpCategoryId | "all") => {
    setCategory(next);
    setSelectedId(null);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/60">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-primary/10 text-primary">
              <BookOpen className="size-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">{t("help.ui.title")}</h1>
              <p className="text-sm text-muted-foreground">{t("help.ui.subtitle")}</p>
            </div>
          </div>
          <a
            href={uiHref("home")}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-background px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            {t("help.ui.backToDashboard")}
          </a>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-[220px_320px_minmax(0,1fr)]">
        {/* Category navigation */}
        <aside aria-label={t("help.ui.categoryTitle")} className="space-y-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Layers className="size-3.5" />
              {t("help.ui.categoryTitle")}
            </p>
            <nav className="flex flex-col gap-1">
              <button
                type="button"
                aria-pressed={category === "all"}
                onClick={() => selectCategory("all")}
                className={cn(
                  "flex items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors",
                  category === "all"
                    ? "bg-primary/15 font-medium text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <span>{t("help.ui.allCategories")}</span>
                <span className="text-xs opacity-75">{HELP_ARTICLES.length}</span>
              </button>
              {HELP_CATEGORIES.map((item) => {
                const count = helpArticlesForCategory(item.id).length;
                const active = category === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => selectCategory(item.id)}
                    className={cn(
                      "flex items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors",
                      active
                        ? "bg-primary/15 font-medium text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <span>{t(CATEGORY_LABEL_KEYS[item.id])}</span>
                    <span className="text-xs opacity-75">{count}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <Separator />

          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <ShieldCheck className="size-3.5" />
              {t("help.ui.roleTitle")}
            </p>
            <div role="group" aria-label={t("help.ui.roleTitle")} className="flex flex-wrap gap-1.5">
              {ROLE_FILTERS.map((item) => (
                <Button
                  key={item}
                  type="button"
                  size="xs"
                  variant={role === item ? "default" : "outline"}
                  aria-pressed={role === item}
                  onClick={() => {
                    setRole(item);
                    setSelectedId(null);
                  }}
                >
                  {t(ROLE_LABEL_KEYS[item])}
                </Button>
              ))}
            </div>
          </div>
        </aside>

        {/* Search and article list */}
        <section aria-label={t("help.ui.articlesTitle")} className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label={t("help.ui.searchLabel")}
              placeholder={t("help.ui.searchPlaceholder")}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSelectedId(null);
              }}
              className="pl-9 pr-9"
            />
            {query.length > 0 && (
              <button
                type="button"
                aria-label={t("help.ui.clearSearch")}
                onClick={() => {
                  setQuery("");
                  setSelectedId(null);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <p className="text-xs text-muted-foreground" aria-live="polite">
            {t("help.ui.resultsCount", { count: filteredArticles.length })}
          </p>

          {filteredArticles.length === 0 ? (
            <Card>
              <CardContent className="space-y-3 py-8 text-center">
                <p className="font-medium">{t("help.ui.emptyTitle")}</p>
                <p className="text-sm text-muted-foreground">{t("help.ui.emptyHint")}</p>
                <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                  {t("help.ui.resetFilters")}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <ul className="space-y-2">
              {filteredArticles.map((article) => {
                const active = activeArticle?.id === article.id;
                const categoryLabel = helpCategoryById(article.category);
                return (
                  <li key={article.id}>
                    <button
                      type="button"
                      aria-current={active ? "true" : undefined}
                      onClick={() => setSelectedId(article.id)}
                      className={cn(
                        "w-full rounded-lg border p-3 text-left transition-colors",
                        active
                          ? "border-primary/50 bg-primary/10"
                          : "border-border bg-card hover:border-primary/30 hover:bg-muted/40",
                      )}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <Badge variant="secondary">{categoryLabel ? t(CATEGORY_LABEL_KEYS[article.category]) : article.category}</Badge>
                        <ChevronRight className="size-3.5 text-muted-foreground" />
                      </div>
                      <p className="text-sm font-medium leading-snug">{pickText(article.title, language)}</p>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {pickText(article.summary, language)}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {article.roles.map((item) => (
                          <Badge key={item} variant="outline" className="text-[10px]">
                            {t(ROLE_LABEL_KEYS[item])}
                          </Badge>
                        ))}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Article reader */}
        <article aria-label={t("help.ui.contentsLabel")} className="min-w-0">
          {activeArticle === null ? (
            <Card>
              <CardContent className="flex min-h-[360px] items-center justify-center text-sm text-muted-foreground">
                {t("help.ui.selectPrompt")}
              </CardContent>
            </Card>
          ) : (
            <Card className="h-full">
              <CardContent className="space-y-6 p-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">
                      {t(CATEGORY_LABEL_KEYS[activeArticle.category])}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{t("help.ui.roleLabel")}:</span>
                    {activeArticle.roles.map((item) => (
                      <Badge key={item} variant="outline">
                        {t(ROLE_LABEL_KEYS[item])}
                      </Badge>
                    ))}
                  </div>
                  <h2 className="text-2xl font-semibold tracking-tight">{pickText(activeArticle.title, language)}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {pickText(activeArticle.summary, language)}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeArticle.tags.map((tag) => (
                      <code
                        key={pickText(tag, language)}
                        className="rounded border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
                      >
                        {pickText(tag, language)}
                      </code>
                    ))}
                  </div>
                </div>

                <Separator />

                <div className="space-y-6">
                  {activeArticle.sections.map((section, index) => (
                    <section key={`${activeArticle.id}-${index}`} className="space-y-3">
                      <h3 className="text-base font-semibold">{pickText(section.title, language)}</h3>
                      <p className="text-sm leading-7 text-foreground/90">{pickText(section.body, language)}</p>
                      {section.bullets && (
                        <ul className="list-disc space-y-2 pl-5 text-sm leading-7 text-foreground/90">
                          {section.bullets.map((bullet, bulletIndex) => (
                            <li key={bulletIndex}>{pickText(bullet, language)}</li>
                          ))}
                        </ul>
                      )}
                      {section.code && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                            {t("help.ui.codeLabel")}
                          </p>
                          <pre className="overflow-x-auto rounded-lg border border-border bg-muted/60 p-4 font-mono text-xs leading-6 text-foreground">
                            <code>{pickText(section.code, language)}</code>
                          </pre>
                        </div>
                      )}
                    </section>
                  ))}
                </div>

                <Separator />

                <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>{t("help.ui.productNote")}</span>
                  <span>{t("help.ui.offlineNote")}</span>
                </footer>
              </CardContent>
            </Card>
          )}
        </article>
      </main>
    </div>
  );
}
