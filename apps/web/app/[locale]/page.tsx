import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  Copyright,
  Image as ImageIcon,
  Palette,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";
import { buttonVariants } from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { searchPublicProfiles } from "@/lib/community";
import { FeaturedArtistsCarousel } from "@/components/landing/featured-artists-carousel";

const pillarMeta = [
  { key: "identity", icon: UserRound },
  { key: "portfolio", icon: ImageIcon },
  { key: "community", icon: Users },
  { key: "challenges", icon: Trophy },
  { key: "future", icon: BookOpen },
] as const;

const visiblePillars = pillarMeta.filter(
  (pillar) => pillar.key !== "challenges" && pillar.key !== "future",
);

const valueMeta = [
  { key: "freedom", icon: Palette },
  { key: "knowledge", icon: BookOpen },
  { key: "ownership", icon: Copyright },
  { key: "transparency", icon: ShieldCheck },
] as const;

function SymmetricalArtwork({ labels }: { labels: { community: string; portfolio: string } }) {
  return (
    <div className="symmetrical-art relative mx-auto aspect-square w-full max-w-[620px]" aria-hidden="true">
      <div className="absolute inset-[8%] rounded-full border border-[var(--new-border)]" />
      <div className="absolute inset-[17%] rounded-full border border-[var(--new-border)]" />
      <div className="absolute left-1/2 top-[8%] h-[84%] w-px -translate-x-1/2 bg-[var(--new-border)]" />
      <div className="absolute left-[8%] top-1/2 h-px w-[84%] -translate-y-1/2 bg-[var(--new-border)]" />

      <div className="absolute left-1/2 top-1/2 size-[54%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--new-ink)] shadow-[0_24px_70px_rgba(36,44,80,0.18)]">
        <div className="absolute left-1/2 top-1/2 size-[64%] -translate-x-1/2 -translate-y-1/2 rounded-full border-[clamp(12px,2vw,24px)] border-[var(--new-violet)]" />
        <div className="absolute left-1/2 top-1/2 size-[24%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--new-coral)] symmetry-pulse" />
      </div>

      <div className="symmetry-float absolute start-[2%] top-[13%] h-[27%] w-[27%] rotate-45 border border-[var(--new-border)] bg-[var(--new-paper)] shadow-[12px 12px 0 rgba(93,76,145,0.12)]">
        <div className="absolute inset-[18%] rotate-[-45deg] border border-[var(--new-violet)]" />
        <span className="absolute bottom-3 end-3 rotate-[-45deg] text-[10px] font-bold tracking-[0.18em] text-[var(--new-ink)]">
          {labels.portfolio}
        </span>
      </div>

      <div className="symmetry-float-reverse absolute end-[2%] top-[13%] h-[27%] w-[27%] rotate-45 border border-[var(--new-border)] bg-[var(--new-coral)] shadow-[12px 12px 0 rgba(36,44,80,0.12)]">
        <div className="absolute inset-[22%] rounded-full border border-[var(--new-ink)]" />
        <span className="absolute bottom-3 end-3 rotate-[-45deg] text-[10px] font-bold tracking-[0.18em] text-[var(--new-ink)]">
          {labels.community}
        </span>
      </div>

      <div className="symmetry-float absolute bottom-[7%] start-1/2 h-[24%] w-[38%] -translate-x-1/2 border border-[var(--new-border)] bg-[var(--new-mint)]">
        <div className="absolute inset-x-[12%] top-1/2 h-px -translate-y-1/2 bg-[var(--new-ink)]" />
        <div className="absolute left-1/2 top-1/2 size-16 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-[var(--new-ink)] bg-[var(--new-paper)]" />
      </div>

      <div className="absolute start-[3%] top-1/2 flex -translate-y-1/2 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--new-ink)]">
        <span className="size-2 rounded-full bg-[var(--new-coral)]" />
        <span>01 / 04</span>
      </div>

      <Sparkles className="absolute end-[5%] bottom-[4%] size-7 text-[var(--new-violet)]" />
    </div>
  );
}

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;

  const [dict, session] = await Promise.all([getDictionary(locale), getSession()]);
  const t = dict.landing;
  const ForwardIcon = locale === "ar" ? ArrowLeft : ArrowRight;
  const primaryHref = session.user && session.profile ? `/${locale}/u/${session.profile.username}` : `/${locale}/register`;
  const primaryLabel = session.user && session.profile ? dict.nav.profile : t.ctaPrimary;
  const secondaryHref = session.user ? `/${locale}/settings/profile` : `/${locale}/login`;
  const secondaryLabel = session.user ? dict.nav.settings : t.ctaSecondary;

  const featuredArtists = session.configured && session.supabase
    ? await searchPublicProfiles(session.supabase, "", 6)
    : [];

  return (
    <div className="new-landing overflow-hidden">
      <section className="relative min-h-[680px] border-b border-[var(--new-border)] px-3 py-10 sm:min-h-[760px] sm:px-6 sm:py-16 lg:flex lg:min-h-[780px] lg:items-center lg:px-10">
        <div className="new-grid absolute inset-0 opacity-55" aria-hidden="true" />
        <div className="absolute inset-x-0 top-1/2 hidden h-px -translate-y-1/2 bg-[var(--new-border)] lg:block" />

        <div className="relative mx-auto grid w-full max-w-[1280px] items-center gap-12 lg:grid-cols-2">
          <div className="mx-auto max-w-[590px] text-center lg:mx-0 lg:text-start">
            <div className="mx-auto mb-8 flex w-fit items-center gap-3 rounded-full border border-[var(--new-border)] bg-[var(--new-paper)] px-4 py-2 lg:mx-0">
              <span className="size-2 rounded-full bg-[var(--new-coral)]" />
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--new-ink)]">{t.eyebrow}</span>
            </div>

            <h1 className="new-display text-balance text-[clamp(2.65rem,12vw,7rem)] font-medium leading-[1.02] tracking-[-0.035em] text-[var(--new-ink)] sm:text-[clamp(3.7rem,7vw,7rem)]">
              <span className="block px-1 py-1">{t.titleLine1}</span>
              <span className="mt-3 block px-1 py-1 italic text-[var(--new-violet)]">{t.titleLine2}</span>
            </h1>

            <p className="mx-auto mt-8 max-w-[520px] text-pretty text-base leading-8 text-[var(--new-muted)] sm:text-lg lg:mx-0">
              {t.subtitle}
            </p>

            <div className="mt-9 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center lg:justify-start">
              <Link href={primaryHref} className={buttonVariants({ size: "lg" }) + " new-primary"}>
                <UserPlus className="size-4" />
                {primaryLabel}
                <ForwardIcon className="size-4" />
              </Link>
              <Link href={secondaryHref} className={buttonVariants({ variant: "outline", size: "lg" }) + " new-secondary"}>
                {secondaryLabel}
              </Link>
            </div>
          </div>

          <SymmetricalArtwork labels={{ portfolio: dict.nav.profile, community: dict.nav.feed }} />
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-4 py-24 sm:px-6 lg:py-32">
        <div className="grid items-end gap-8 border-b border-[var(--new-border)] pb-10 lg:grid-cols-[1fr_auto]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--new-violet)]">{t.eyebrow}</p>
            <h2 className="new-display mt-4 max-w-3xl text-balance text-5xl leading-[0.95] tracking-[-0.04em] text-[var(--new-ink)] sm:text-6xl">
              {t.pillarsTitle}
            </h2>
          </div>
          <Compass className="hidden size-16 text-[var(--new-coral)] lg:block" strokeWidth={1} />
        </div>

        <div className="mt-12 grid md:grid-cols-2 lg:grid-cols-3">
          {visiblePillars.map((pillar, index) => {
            const info = t.pillars[pillar.key];
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.key}
                className="group min-h-[280px] border border-e-0 border-[var(--new-border)] p-6 first:border-e md:[&:nth-child(even)]:border-e lg:border-e-0 lg:first:border-e"
              >
                <div className="flex items-center justify-between">
                  <Icon className="size-6 text-[var(--new-violet)]" strokeWidth={1.5} />
                  <span className="new-display text-3xl text-[var(--new-coral)]">0{index + 1}</span>
                </div>
                <p className="mt-12 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--new-muted)]">{info.kicker}</p>
                <h3 className="mt-3 text-xl font-bold text-[var(--new-ink)]">{info.title}</h3>
                <p className="mt-3 text-sm leading-7 text-[var(--new-muted)]">{info.body}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-[var(--new-border)] bg-[var(--new-ink)] text-[var(--new-paper)]">
        <div className="mx-auto grid max-w-[1280px] lg:grid-cols-[0.7fr_1.3fr]">
          <div className="flex min-h-[380px] flex-col justify-between border-b border-white/15 p-8 sm:p-12 lg:border-b-0 lg:border-e">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--new-coral)]">Principles</p>
            <h2 className="new-display max-w-sm text-balance text-5xl leading-none tracking-[-0.04em]">{t.valuesTitle}</h2>
            <p className="max-w-sm text-sm leading-7 text-[var(--new-paper)] opacity-65">{t.valuesSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2">
            {valueMeta.map((value) => {
              const info = t.values[value.key];
              const Icon = value.icon;
              return (
                <article key={value.key} className="group min-h-[190px] border-b border-white/15 p-6 sm:p-8 sm:[&:nth-child(odd)]:border-e">
                  <Icon className="size-5 text-[var(--new-coral)]" strokeWidth={1.5} />
                  <h3 className="mt-7 font-bold">{info.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--new-paper)] opacity-60">{info.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {featuredArtists.length > 0 ? (
        <section className="mx-auto max-w-[1280px] px-3 py-16 sm:px-6 sm:py-24 lg:py-32">
          <div className="flex flex-col gap-6 border-b border-[var(--new-border)] pb-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--new-violet)]">
                {t.eyebrow}
              </p>
              <h2 className="new-display mt-4 max-w-2xl text-balance text-[clamp(2.5rem,9vw,4.5rem)] leading-[0.95] tracking-[-0.04em] text-[var(--new-ink)]">
                {t.artistsTitle}
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-[var(--new-muted)]">
                {t.artistsSubtitle}
              </p>
            </div>
            <Link href={`/${locale}/search`} className={buttonVariants({ variant: "outline", size: "lg" }) + " new-secondary shrink-0"}>
              {t.artistsViewAll}
              <ForwardIcon className="size-4" />
            </Link>
          </div>

          <FeaturedArtistsCarousel locale={locale} artists={featuredArtists.slice(0, 6)} />
        </section>
      ) : null}

      <section className="mx-auto max-w-[1280px] px-4 py-24 sm:px-6 lg:py-32">
        <div className="text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--new-violet)]">The path</p>
          <h2 className="new-display mt-4 text-balance text-[clamp(2.5rem,10vw,3.75rem)] leading-[0.95] tracking-[-0.04em] text-[var(--new-ink)] sm:text-6xl">{t.journeyTitle}</h2>
        </div>

        <div className="relative mt-16 grid gap-px bg-[var(--new-border)] md:grid-cols-2 lg:grid-cols-4">
          {["step1", "step2", "step3", "step4"].map((key, index) => {
            const step = t.journey[key as keyof typeof t.journey];
            return (
              <article key={key} className="relative min-h-[250px] bg-[var(--new-paper)] p-7">
                <span className="new-display text-5xl italic text-[var(--new-coral)]">0{index + 1}</span>
                {index < 3 ? <span className="absolute end-[-10px] top-10 z-10 hidden size-5 rotate-45 border-b border-e border-[var(--new-border)] bg-[var(--new-paper)] lg:block" /> : null}
                <h3 className="mt-10 font-bold text-[var(--new-ink)]">{step.title}</h3>
                <p className="mt-3 text-sm leading-7 text-[var(--new-muted)]">{step.body}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-t border-[var(--new-border)] bg-[var(--new-mint)]">
        <div className="mx-auto grid max-w-[1280px] px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1fr] lg:px-10">
          <div className="border-b border-[var(--new-border)] pb-12 lg:border-b-0 lg:border-e lg:pb-0 lg:pe-12">
            <h2 className="new-display text-balance text-5xl leading-none tracking-[-0.04em] text-[var(--new-ink)] sm:text-6xl">{t.ctaTitle}</h2>
          </div>
          <div className="pt-12 lg:ps-12 lg:pt-0">
            <p className="max-w-lg text-pretty text-base font-bold leading-8 text-[var(--new-ink)]">
              {t.ctaBody}
            </p>
            <div className="mt-8 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
              <Link href={primaryHref} className={buttonVariants({ size: "lg" }) + " new-primary"}>
                <UserPlus className="size-4" />
                {session.user && session.profile ? dict.nav.profile : t.ctaButton}
              </Link>
              <Link href={secondaryHref} className={buttonVariants({ variant: "outline", size: "lg" }) + " new-secondary"}>
                {session.user ? dict.nav.settings : t.ctaSecondary}
                <ForwardIcon className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
