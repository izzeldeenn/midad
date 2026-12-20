import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import "../globals.css";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, localeDirection, type Locale } from "@/lib/i18n/config";
import { arabicDisplay, arabicSans } from "@/lib/fonts";
import { getSession } from "@/lib/session";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";

const themeScript = `(function(){try{var t=localStorage.getItem('midad-theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}var el=document.documentElement;el.classList.toggle('dark',t==='dark');el.dataset.theme=t;el.style.colorScheme=t;}catch(e){}})();`;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0d111a" },
  ],
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "ar";
  const dict = await getDictionary(locale);

  return {
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    ),
    title: {
      default: dict.meta.title,
      template: `%s · ${dict.brand.name} ${dict.brand.latin}`,
    },
    description: dict.meta.description,
    applicationName: `${dict.brand.name} ${dict.brand.latin}`,
    icons: {
      icon: [
        { url: "/favicon.ico", type: "image/x-icon", sizes: "32x32" },
        { url: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      ],
      apple: [{ url: "/icon.svg", type: "image/svg+xml", sizes: "180x180" }],
    },
    openGraph: {
      type: "website",
      title: dict.meta.title,
      description: dict.meta.description,
      siteName: `${dict.brand.name} ${dict.brand.latin}`,
      locale: locale === "ar" ? "ar_EG" : "en_US",
    },
    twitter: {
      card: "summary",
      title: dict.meta.title,
      description: dict.meta.description,
    },
    alternates: {
      languages: {
        ar: "/ar",
        en: "/en",
      },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;

  const [dict, session, headerList] = await Promise.all([
    getDictionary(locale),
    getSession(),
    headers(),
  ]);
  const nonce = headerList.get("x-nonce") ?? undefined;

  return (
    <html
      lang={locale}
      dir={localeDirection[locale]}
      className={`${arabicDisplay.variable} ${arabicSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <Script
          id="midad-theme"
          strategy="beforeInteractive"
          nonce={nonce}
        >
          {themeScript}
        </Script>
      </head>
      <body className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--foreground)] antialiased">
        <a
          href="#main-content"
          className="sr-only z-50 rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
        >
          {dict.common.skipToContent}
        </a>
        <SiteHeader locale={locale} dict={dict} session={session} />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <SiteFooter locale={locale} dict={dict} />
      </body>
    </html>
  );
}
