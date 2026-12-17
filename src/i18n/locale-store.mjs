export const LOCALE_STORAGE_KEY = "node-red-wrapper.locale.v1";

export function isLocale(value) {
  return value === "en" || value === "ja";
}

export function resolveLocale(saved, languages = []) {
  if (isLocale(saved)) return saved;
  for (const language of languages) {
    const base = language.toLowerCase().split("-")[0];
    if (isLocale(base)) return base;
  }
  return "en";
}

// Browser preferences are read only on the client; SSR always starts in English.
export function createLocaleStore(host) {
  let choice;
  const listeners = new Set();
  const notify = () => listeners.forEach(listener => listener());
  const onStorage = event => {
    if (event.key === LOCALE_STORAGE_KEY || event.key === null) {
      choice = undefined;
      notify();
    }
  };
  return {
    getSnapshot() {
      if (!host) return "en";
      let saved;
      try { saved = host.localStorage.getItem(LOCALE_STORAGE_KEY); } catch {}
      return choice ?? resolveLocale(saved, host.navigator.languages);
    },
    getServerSnapshot: () => "en",
    setLocale(locale) {
      if (!host || !isLocale(locale)) return;
      choice = locale;
      try { host.localStorage.setItem(LOCALE_STORAGE_KEY, locale); } catch {}
      notify();
    },
    subscribe(listener) {
      if (!host) return () => {};
      if (!listeners.size) {
        host.addEventListener("storage", onStorage);
        host.addEventListener("languagechange", notify);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {
          host.removeEventListener("storage", onStorage);
          host.removeEventListener("languagechange", notify);
        }
      };
    },
  };
}
