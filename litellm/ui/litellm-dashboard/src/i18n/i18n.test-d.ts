import type { TFunction } from "i18next";
import { expectTypeOf, test } from "vitest";

test("translation keys come from the English message file", () => {
  const t = {} as TFunction;

  expectTypeOf(t("shell.viewSwitcher.chat")).toBeString();
  // @ts-expect-error
  t("shell.viewSwitcher.chta");
});
