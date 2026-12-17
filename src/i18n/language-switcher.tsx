"use client";

import { Languages } from "lucide-react";
import { isLocale } from "./locale-store.mjs";
import { useI18n } from "./provider";

export function LanguageSwitcher() {
  const { locale, t, setLocale } = useI18n();
  return (
    <div className="flex justify-end">
      <div className="flex items-center gap-2 text-sm text-ui-body-soft">
        <Languages className="size-4" aria-hidden="true" />
        <label htmlFor="interface-language">{t("Language")}</label>
        <select
          id="interface-language" name="language" value={locale}
          onChange={event => { if (isLocale(event.target.value)) setLocale(event.target.value); }}
          className="h-9 rounded-lg border border-ui-outline/20 bg-ui-input px-2 text-ui-body-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/70"
        >
          <option value="en" lang="en">English</option>
          <option value="ja" lang="ja">日本語</option>
        </select>
      </div>
    </div>
  );
}
