"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/cva.config";
import { productNames } from "@/i18n/untranslated/productNames";
import aiGwLogo from "../../../public/assets/logos/ai_gw_logo.svg";
import aiGwLogoDark from "../../../public/assets/logos/ai_gw_logo_dark.svg";
import aiGwMonogram from "../../../public/assets/logos/ai_gw_monogram.svg";

// Admin-uploaded custom logos keep the horizontal wordmark proportions.
const LOGO_CLASS_NAME = "h-7 w-auto max-w-[180px] object-contain";
const COLLAPSED_LOGO_CLASS_NAME =
  "group-data-[collapsed=true]/sidebar:h-8 group-data-[collapsed=true]/sidebar:w-8";
// Bundled brand: enlarged monogram tile + product name text.
const MONOGRAM_CLASS_NAME = "h-9 w-9 flex-none rounded-md";

function bundledLogoSrc({ dark, monogram }: { dark: boolean; monogram: boolean }): string {
  if (monogram) return aiGwMonogram.src;
  return dark ? aiGwLogoDark.src : aiGwLogo.src;
}

// Brand imagery + product name, without navigation or layout chrome, so the
// sidebar and the top navigation bar render the same identity.
export function BrandMark({
  monogram = false,
  collapsed = false,
  className,
}: {
  monogram?: boolean;
  collapsed?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const { logoUrl, logoUrlDark } = useTheme();
  const [erroredDarkLogo, setErroredDarkLogo] = useState<string | null>(null);
  const brandName = t("shell.brand.name", { defaultValue: productNames.liteLLM });
  const customLogo = Boolean(logoUrl);
  const reachableDarkLogo = logoUrlDark === erroredDarkLogo ? null : logoUrlDark;
  const darkLogoSrc = reachableDarkLogo || logoUrl || bundledLogoSrc({ dark: true, monogram });
  return (
    <>
      {customLogo ? (
        <>
          <img
            src={logoUrl ?? undefined}
            alt={brandName}
            className={cn(LOGO_CLASS_NAME, collapsed && COLLAPSED_LOGO_CLASS_NAME, "dark:hidden")}
          />
          <img
            src={darkLogoSrc}
            alt=""
            aria-hidden
            onError={() => setErroredDarkLogo(logoUrlDark)}
            className={cn(LOGO_CLASS_NAME, collapsed && COLLAPSED_LOGO_CLASS_NAME, "hidden dark:block")}
          />
        </>
      ) : (
        <>
          <img src={aiGwMonogram.src} alt="" aria-hidden className={MONOGRAM_CLASS_NAME} />
          {!monogram && (
            <span className={cn("truncate text-lg font-semibold tracking-tight text-foreground")}>{brandName}</span>
          )}
        </>
      )}
    </>
  );
}
