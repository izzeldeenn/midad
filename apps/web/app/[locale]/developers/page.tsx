import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Code2,
  Database,
  ExternalLink as ExternalLinkIcon,
  GitFork,
  Languages,
  MessageSquare,
  Palette,
  Sparkles,
} from "lucide-react";
import { buttonVariants, cn } from "@midad/ui";
import {
  isLocale,
  type Locale,
} from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import {
  searchArtworks,
  type SearchArtworkRow,
} from "@/lib/community";
import { getSignedMediaUrls } from "@/lib/storage";

const REPO_URL = "https://github.com/izzeldeenn/midad";
const SPEC_URL = `${REPO_URL}/blob/main/docs/PRODUCT_SPEC.md`;
const CONTRIBUTING_URL = `${REPO_URL}/blob/main/docs/CONTRIBUTING.md`;

const whyMeta = [
  { key: "art", icon: Palette },
  { key: "feedback", icon: MessageSquare },
  { key: "open", icon: GitFork },
  { key: "access", icon: Languages },
] as const;

const trackMeta = [
  { key: "frontend", icon: Code2 },
  { key: "backend", icon: Database },
  { key: "design", icon: Palette },
  { key: "docs", icon: BookOpen },
] as const;

const stepKeys = ["one", "two", "three"] as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "ar";
  const dict = await getDictionary(locale);

  return {
    title: dict.developers.metaTitle,
    description: dict.developers.metaDescription,
  };
}

function DeveloperVisual({
  labels,
}: {
  labels: { code: string; art: string };
}) {
  return (
    <div
      className="symmetrical-art relative mx-auto aspect-square w-full max-w-[620px]"
      aria-hidden="true"
    >
      <div className="absolute inset-[8%] rounded-full border border-[var(--new-border)]" />
      <div className="absolute inset-[19%] rounded-full border border-[var(--new-border)]" />
      <div className="absolute left-1/2 top-[8%] h-[84%] w-px -translate-x-1/2 bg-[var(--new-border)]" />
      <div className="absolute left-[8%] top-1/2 h-px w-[84%] -translate-y-1/2 bg-[var(--new-border)]" />

      <div className="absolute left-1/2 top-1/2 size-[38%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--new-ink)] shadow-[0_24px_70px_rgba(36,44,80,0.18)]">
        <div className="absolute left-1/2 top-1/2 size-[58%] -translate-x-1/2 -translate-y-1/2 rounded-full border-[clamp(10px,2vw,20px)] border-[var(--new-violet)]" />
        <Sparkles className="absolute left-1/2 top-1/2 size-9 -translate-x-1/2 -translate-y-1/2 text-[var(--new-paper)]" />
      </div>

      <div
        dir="ltr"
        className="symmetry-float absolute start-[4%] top-[15%] w-[53%] -rotate-3 rounded-xl border border-[var(--new-border)] bg-[var(--new-paper)] p-4 shadow-[12px_12px_0_rgba(93,76,145,0.12)]"
      >
        <div className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[var(--new-coral)]" />
          <span className="size-2 rounded-full bg-[var(--new-violet)]" />
          <span className="size-2 rounded-full bg-[var(--new-mint)]" />
        </div>
        <div className="mt-5 space-y-2">
          <div className="h-1.5 w-4/5 rounded-full bg-[var(--new-violet)]/60" />
          <div className="h-1.5 w-3/5 rounded-full bg-[var(--new-ink)]/40" />
          <div className="h-1.5 w-2/3 rounded-full bg-[var(--new-coral)]/70" />
          <div className="h-1.5 w-1/2 rounded-full bg-[var(--new-ink)]/40" />
        </div>
        <span className="mt-5 block text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--new-ink)]">
          {labels.code}
        </span>
      </div>

      <div className="symmetry-float-reverse absolute end-[4%] bottom-[13%] w-[54%] rotate-3 rounded-xl border border-[var(--new-border)] bg-[var(--new-coral)] p-4 shadow-[12px_12px_0_rgba(36,44,80,0.12)]">
        <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden border border-[var(--new-ink)]/30 bg-[var(--new-paper)]">
          <div className="absolute size-[58%] rotate-45 border border-[var(--new-ink)]" />
          <div className="absolute size-[30%] rounded-full bg-[var(--new-violet)]" />
          <div className="absolute bottom-[12%] end-[12%] size-6 rounded-full bg-[var(--new-coral)]" />
        </div>
        <span className="mt-3 block text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--new-ink)]">
          {labels.art}
        </span>
      </div>

      <div className="absolute start-[4%] top-1/2 flex -translate-y-1/2 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--new-ink)]">
        <span className="size-2 rounded-full bg-[var(--new-coral)]" />
        <span>01 / 03</span>
      </div>
    </div>
  );
}

function SectionHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <div className="grid items-end gap-8 border-b border-[var(--new-border)] pb-10 lg:grid-cols-[1fr_auto]">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--new-violet)]">
          <span className="inline-flex items-center gap-2">
            <Code2 className="size-3.5" aria-hidden="true" />
            {"</>"}
          </span>
        </p>
        <h2 className="new-display mt-4 max-w-3xl text-balance text-5xl leading-[0.95] tracking-[-0.04em] text-[var(--new-ink)] sm:text-6xl">
          {title}
        </h2>
        <p className="mt-5 max-w-2xl text-sm leading-7 text-[var(--new-muted)]">
          {subtitle}
        </p>
      </div>
      <Sparkles
        className="hidden size-16 text-[var(--new-coral)] lg:block"
        strokeWidth={1}
      />
    </div>
  );
}

export default async function DevelopersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;

  const [dict, session] = await Promise.all([
    getDictionary(locale),
    getSession(),
  ]);
  const t = dict.developers;
  const ForwardIcon = locale === "ar" ? ArrowLeft : ArrowRight;

  let artworks: SearchArtworkRow[] = [];
  let artworkUrls: Record<string, string> = {};

  if (session.configured && session.supabase) {
    artworks = await searchArtworks(session.supabase, "", 4);
    artworkUrls = await getSignedMediaUrls(
      session.supabase,
      artworks
        .map((artwork) => artwork.cover_path)
        .filter((path): path is string => Boolean(path)),
    );
  }

  return (
    <div className="new-landing overflow-hidden">
      <section className="relative min-h-[680px] border-b border-[var(--new-border)] px-3 py-10 sm:min-h-[760px] sm:px-6 sm:py-16 lg:flex lg:min-h-[780px] lg:items-center lg:px-10">
        <div className="new-grid absolute inset-0 opacity-55" aria-hidden="true" />
        <div
          className="absolute inset-x-0 top-1/2 hidden h-px -translate-y-1/2 bg-[var(--new-border)] lg:block"
          aria-hidden="true"
        />

        <div className="relative mx-auto grid w-full max-w-[1280px] items-center gap-12 lg:grid-cols-2">
          <div className="mx-auto max-w-[590px] text-center lg:mx-0 lg:text-start">
            <div className="mx-auto mb-8 flex w-fit items-center gap-3 rounded-full border border-[var(--new-border)] bg-[var(--new-paper)] px-4 py-2 lg:mx-0">
              <GitFork className="size-4 text-[var(--new-violet)]" aria-hidden="true" />
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--new-ink)]">
                {t.eyebrow}
              </span>
            </div>

            <h1 className="new-display text-balance text-[clamp(2.65rem,12vw,7rem)] font-medium leading-[1.02] tracking-[-0.035em] text-[var(--new-ink)] sm:text-[clamp(3.7rem,7vw,7rem)]">
              <span className="block px-1 py-1">{t.titleLine1}</span>
              <span className="mt-3 block px-1 py-1 italic text-[var(--new-violet)]">
                {t.titleLine2}
              </span>
            </h1>

            <p className="mx-auto mt-8 max-w-[520px] text-pretty text-base leading-8 text-[var(--new-muted)] sm:text-lg lg:mx-0">
              {t.subtitle}
            </p>

            <div className="mt-9 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center lg:justify-start">
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ size: "lg" }), "new-primary gap-2")}
              >
                <GitFork className="size-4" aria-hidden="true" />
                {t.repoCta}
                <ExternalLinkIcon className="size-4" aria-hidden="true" />
              </a>
              <Link
                href={`/${locale}/feed`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "new-secondary gap-2",
                )}
              >
                {t.communityCta}
                <ForwardIcon className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <DeveloperVisual
            labels={{ code: t.visualCode, art: t.visualArt }}
          />
        </div>
      </section>

      <section className="border-y border-[var(--new-border)] bg-[var(--new-ink)] text-[var(--new-paper)]">
        <div className="mx-auto grid max-w-[1280px] lg:grid-cols-[0.7fr_1.3fr]">
          <div className="flex min-h-[380px] flex-col justify-between border-b border-white/15 p-8 sm:p-12 lg:border-b-0 lg:border-e">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--new-coral)]">
              {t.eyebrow}
            </p>
            <h2 className="new-display max-w-sm text-balance text-5xl leading-none tracking-[-0.04em]">
              {t.whyTitle}
            </h2>
            <p className="max-w-sm text-sm leading-7 text-black">
              {t.whySubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2">
            {whyMeta.map((item) => {
              const info = t.why[item.key];
              const Icon = item.icon;
              return (
                <article
                  key={item.key}
                  className="group min-h-[190px] border-b border-white/15 p-6 sm:p-8 sm:[&:nth-child(odd)]:border-e"
                >
                  <Icon
                    className="size-5 text-[var(--new-coral)]"
                    strokeWidth={1.5}
                  />
                  <h3 className="mt-7 font-bold">{info.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-black">
                    {info.body}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-4 py-24 sm:px-6 lg:py-32">
        <SectionHeading title={t.stackTitle} subtitle={t.stackSubtitle} />

        <div className="mt-10 grid gap-px bg-[var(--new-border)] sm:grid-cols-2 lg:grid-cols-3">
          {t.stack.map((item, index) => (
            <article
              key={item.name}
              className="min-h-[170px] bg-[var(--new-paper)] p-6"
            >
              <div className="flex items-center justify-between">
                <span className="size-2.5 rounded-full bg-[var(--new-coral)]" />
                <span className="new-display text-3xl text-[var(--new-coral)]">
                  0{index + 1}
                </span>
              </div>
              <h3
                dir="ltr"
                className="mt-10 text-lg font-bold text-[var(--new-ink)]"
              >
                {item.name}
              </h3>
              <p className="mt-2 text-sm leading-6 text-[var(--new-muted)]">
                {item.note}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-[var(--new-border)] bg-[var(--new-mint)]">
        <div className="mx-auto max-w-[1280px] px-4 py-24 sm:px-6 lg:py-32">
          <SectionHeading title={t.tracksTitle} subtitle={t.tracksSubtitle} />

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {trackMeta.map((track, index) => {
              const info = t.tracks[track.key];
              const Icon = track.icon;
              return (
                <article
                  key={track.key}
                  className="border border-[var(--new-border)] bg-[var(--new-paper)] p-6"
                >
                  <div className="flex items-center justify-between">
                    <Icon
                      className="size-6 text-[var(--new-violet)]"
                      strokeWidth={1.5}
                    />
                    <span className="new-display text-3xl italic text-[var(--new-coral)]">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-10 text-lg font-bold text-[var(--new-ink)]">
                    {info.title}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-[var(--new-muted)]">
                    {info.body}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-4 py-24 sm:px-6 lg:py-32">
        <SectionHeading
          title={t.galleryTitle}
          subtitle={t.gallerySubtitle}
        />

        {artworks.length > 0 ? (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {artworks.map((artwork) => {
              const coverUrl = artwork.cover_path
                ? (artworkUrls[artwork.cover_path] ?? null)
                : null;
              return (
                <Link
                  key={artwork.id}
                  href={`/${locale}/artworks/${artwork.id}`}
                  className="group overflow-hidden border border-[var(--new-border)] bg-[var(--new-paper)]"
                >
                  <div className="flex aspect-[4/3] items-center justify-center bg-[var(--new-muted)]">
                    {coverUrl ? (
                      <img
                        decoding="async"
                        src={coverUrl}
                        alt={artwork.title}
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <Palette
                        className="size-7 text-[var(--new-muted-foreground)]"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="space-y-1 p-4">
                    <p className="truncate text-sm font-bold text-[var(--new-ink)]">
                      {artwork.title}
                    </p>
                    <p className="truncate text-xs text-[var(--new-muted)]">
                      {artwork.author_display_name}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="mt-10 border border-dashed border-[var(--new-border)] bg-[var(--new-paper)] px-4 py-10 text-center text-sm text-[var(--new-muted)]">
            {t.galleryEmpty}
          </p>
        )}
      </section>

      <section className="border-t border-[var(--new-border)] px-4 py-24 sm:px-6 lg:py-32">
        <div className="mx-auto max-w-[1280px]">
          <div className="text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--new-violet)]">
              {t.eyebrow}
            </p>
            <h2 className="new-display mt-4 text-balance text-[clamp(2.5rem,10vw,3.75rem)] leading-[0.95] tracking-[-0.04em] text-[var(--new-ink)] sm:text-6xl">
              {t.stepsTitle}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[var(--new-muted)]">
              {t.stepsSubtitle}
            </p>
          </div>

          <div className="relative mt-16 grid gap-px bg-[var(--new-border)] md:grid-cols-3">
            {stepKeys.map((key, index) => {
              const step = t.steps[key];
              return (
                <article
                  key={key}
                  className="relative min-h-[260px] bg-[var(--new-paper)] p-7"
                >
                  <span className="new-display text-5xl italic text-[var(--new-coral)]">
                    0{index + 1}
                  </span>
                  <h3 className="mt-10 font-bold text-[var(--new-ink)]">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-[var(--new-muted)]">
                    {step.body}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t border-[var(--new-border)] bg-[var(--new-violet)] text-[var(--new-paper)]">
        <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1fr] lg:px-10">
          <h2 className="new-display text-balance text-5xl leading-none tracking-[-0.04em] sm:text-6xl">
            {t.finalTitle}
          </h2>
          <div>
            <p className="max-w-lg text-pretty text-base font-bold leading-8">
              {t.finalBody}
            </p>
            <div className="mt-8 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "new-primary gap-2",
                )}
              >
                <GitFork className="size-4" aria-hidden="true" />
                {t.repoCta}
                <ExternalLinkIcon className="size-4" aria-hidden="true" />
              </a>
              <a
                href={SPEC_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "new-secondary gap-2",
                )}
              >
                <BookOpen className="size-4" aria-hidden="true" />
                {t.specCta}
                <ExternalLinkIcon className="size-4" aria-hidden="true" />
              </a>
              <a
                href={CONTRIBUTING_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "new-secondary gap-2",
                )}
              >
                <GitFork className="size-4" aria-hidden="true" />
                {t.contributingCta}
                <ExternalLinkIcon className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
