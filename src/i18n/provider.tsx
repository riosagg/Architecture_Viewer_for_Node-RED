"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createLocaleStore, type Locale } from "./locale-store.mjs";
import { translate, type Translate } from "./messages";

const store = createLocaleStore(typeof window === "undefined" ? undefined : window);
export const I18nContext = createContext<{ locale: Locale; t: Translate; setLocale: (locale: Locale) => void }>({
  locale: "en", t: (key, values) => translate("en", key, values), setLocale: () => {},
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  return (
    <I18nContext value={{ locale, t: (key, values) => translate(locale, key, values), setLocale: store.setLocale }}>
      {children}
    </I18nContext>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
