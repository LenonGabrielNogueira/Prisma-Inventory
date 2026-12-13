import { defineRouting } from "next-intl/routing";
import { idiomas } from "@/lib/i18n/config";

export const routing = defineRouting({
  locales: idiomas,
  defaultLocale: "pt-BR",
  localePrefix: "never",
});
