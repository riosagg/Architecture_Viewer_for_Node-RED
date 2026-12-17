import type { Metadata } from "next";
import { I18nProvider } from "@/i18n/provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Architecture Viewer for Node-RED",
  description: "Reusable dashboard for Node-RED architecture run result exports",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full bg-ui-page antialiased">
      <body className="min-h-full flex flex-col bg-ui-page"><I18nProvider>{children}</I18nProvider></body>
    </html>
  );
}
