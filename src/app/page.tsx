import { ArchitectureDashboard } from "@/components/architecture/architecture-dashboard";
import { LanguageSwitcher } from "@/i18n/language-switcher";

export default function Home() {
  return (
    <main className="architecture-page min-h-screen bg-ui-page text-ui-body-strong">
      <div className="architecture-page-content mx-auto flex w-full max-w-[var(--theme-page-width)] flex-col gap-6 px-4 py-5 sm:px-6 lg:px-8">
        <LanguageSwitcher />
        <ArchitectureDashboard projectPackId={process.env.NEXT_PUBLIC_PROJECT_PACK_ID} />
      </div>
    </main>
  );
}
