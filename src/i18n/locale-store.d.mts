export type Locale = "en" | "ja";
export const LOCALE_STORAGE_KEY: string;
export function isLocale(value: unknown): value is Locale;
export function resolveLocale(saved: unknown, languages?: readonly string[]): Locale;
export function createLocaleStore(host?: Window): {
  getSnapshot(): Locale;
  getServerSnapshot(): Locale;
  setLocale(locale: Locale): void;
  subscribe(listener: () => void): () => void;
};
