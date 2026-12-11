import { Select as SelectPrimitive } from "@base-ui/react/select";
import { CheckIcon, Languages } from "lucide-react";
import { useId } from "react";
import { Trans, useTranslation } from "react-i18next";

import BetaBadge from "@/components/BetaBadge";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  browserLanguageStore,
  DEFAULT_LANGUAGE,
  englishName,
  LanguageStore,
  Locales,
  LOCALES,
  nativeName,
  supportedLanguages,
} from "@/i18n/languages";

const TRANSLATIONS_URL = "/docs";

type LanguageFieldProps = {
  locales?: Locales;
  store?: LanguageStore;
  reload?: () => void;
  variant?: "panel" | "compact";
};

export default function LanguageField({
  locales = LOCALES,
  store = browserLanguageStore,
  reload = () => window.location.reload(),
  variant = "panel",
}: LanguageFieldProps) {
  const { t, i18n } = useTranslation();
  const controlId = useId();
  const languages = supportedLanguages(locales);
  const label = t("shell.sidebarAccountMenu.language.label");
  if (languages.length < 2) return null;

  const choose = (language: string | null) => {
    if (language === null || language === i18n.language) return;
    store.write(language);
    reload();
  };

  const items = languages.map((language) => ({ value: language, label: nativeName(language) }));
  const selectContent = (
    <SelectContent align="start" className="w-auto min-w-(--anchor-width)">
      {languages.map((language) => (
        <SelectPrimitive.Item
          key={language}
          value={language}
          className="flex w-full cursor-default items-center gap-1.5 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground"
        >
          <SelectPrimitive.ItemText className="whitespace-nowrap">{nativeName(language)}</SelectPrimitive.ItemText>
          <SelectPrimitive.ItemIndicator className="flex">
            <CheckIcon className="size-4" />
          </SelectPrimitive.ItemIndicator>
          {language !== DEFAULT_LANGUAGE && (
            <span className="ml-auto pl-6 whitespace-nowrap text-muted-foreground">{englishName(language)}</span>
          )}
        </SelectPrimitive.Item>
      ))}
    </SelectContent>
  );

  if (variant === "compact") {
    return (
      <Select items={items} value={i18n.language} onValueChange={choose}>
        <SelectTrigger id={controlId} aria-label={label} size="sm" className="w-auto gap-1.5">
          <Languages className="size-4" aria-hidden />
          <span className="hidden sm:inline">{nativeName(i18n.language)}</span>
        </SelectTrigger>
        {selectContent}
      </Select>
    );
  }

  return (
    <Field className="gap-1.5 px-3 pt-2 pb-2.5">
      <FieldLabel htmlFor={controlId} className="text-[13px] font-normal">
        <BetaBadge>{label}</BetaBadge>
      </FieldLabel>
      <Select items={items} value={i18n.language} onValueChange={choose}>
        <SelectTrigger id={controlId} size="sm" className="w-full">
          <SelectValue />
        </SelectTrigger>
        {selectContent}
      </Select>
      <FieldDescription className="text-xs">
        <Trans
          i18nKey="shell.sidebarAccountMenu.language.fallbackNote"
          components={{
            githubLink: (
              <a href={TRANSLATIONS_URL} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap" />
            ),
          }}
        />
      </FieldDescription>
    </Field>
  );
}
