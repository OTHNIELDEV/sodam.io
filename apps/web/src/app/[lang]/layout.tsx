import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isUiLocale, UI_LOCALES } from "@sodam/shared";
import { getDictionary } from "@/i18n/dictionaries";
import "../globals.css";

export function generateStaticParams() {
  return UI_LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isUiLocale(lang)) return {};
  const dict = getDictionary(lang);
  return {
    title: dict.meta.title,
    description: dict.meta.description,
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    alternates: {
      canonical: `/${lang}`,
      languages: Object.fromEntries(UI_LOCALES.map((l) => [l, `/${l}`])),
    },
    openGraph: { title: dict.meta.title, description: dict.meta.description, locale: lang, type: "website" },
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isUiLocale(lang)) notFound();
  return (
    <html lang={lang} className="antialiased">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
