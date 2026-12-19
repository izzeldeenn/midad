import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Check,
  Compass,
  Copyright,
  Heart,
  Image as ImageIcon,
  Palette,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";
import { Badge, buttonVariants, cn } from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";

const pillarMeta = [
  { key: "identity", icon: UserRound, accent: "var(--art-1)" },
  { key: "portfolio", icon: ImageIcon, accent: "var(--art-2)" },
  { key: "community", icon: Users, accent: "var(--art-3)" },
  { key: "challenges", icon: Trophy, accent: "var(--art-1)" },
  { key: "future", icon: BookOpen, accent: "var(--art-3)" },
] as const;

const valueMeta = [
  { key: "freedom", icon: Palette },
  { key: "knowledge", icon: BookOpen },
  { key: "ownership", icon: Copyright },
  { key: "transparency", icon: ShieldCheck },
] as const;

const journeyKeys = ["step1", "step2", "step3", "step4"] as const;
const roadmapKeys = ["phase0", "phase1", "phase2", "phase3"] as const;

function HeroArt({
  labels,
}: {
  labels: { portfolio: string; community: string; challenges: string };
}) {
  return (
    <div className="relative mx-auto w-full max-w-lg" aria-hidden="true">
      <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-[radial-gradient(circle_at_30%_20%,rgba(217,164,65,0.28),transparent_55%),radial-gradient(circle_at_75%_80%,rgba(163,58,31,0.2),transparent_55%)] blur-2xl" />

      <div className="relative rounded-[2rem] border border-[var(--border)] bg-[var(--card)] p-5 shadow-soft">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-[var(--art-1)]" />
            <span className="size-2.5 rounded-full bg-[var(--art-2)]" />
            <span className="size-2.5 rounded-full bg-[var(--art-3)]" />
          </div>
          <Badge variant="outline" className="gap-1">
            <Sparkles className="size-3" />
            MIDĀD
          </Badge>
        </div>

        <div className="grid grid-cols-5 gap-3">
          <div className="col-span-3 overflow-hidden rounded-2xl bg-gradient-to-br from-[#f3d9a6] via-[#e7a76b] to-[#a33a1f] p-4">
            <div className="flex h-44 flex-col justify-between rounded-xl border border-white/30 bg-white/10 p-4 backdrop-blur-sm sm:h-52">
              <div className="ms-auto size-12 rounded-full bg-[#fff8ec]/85 sm:size-16" />
              <svg
                viewBox="0 0 220 90"
                className="w-full text-[#fff8ec]"
                fill="none"
              >
                <path
                  d="M8 78C38 30 64 22 92 50C116 74 140 24 168 38C188 48 202 64 214 78"
                  stroke="currentColor"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <path
                  d="M20 88C52 66 84 70 112 80C142 90 178 78 208 88"
                  stroke="#3b2318"
                  strokeWidth="3"
                  strokeLinecap="round"
                  opacity="0.55"
                />
              </svg>
            </div>
          </div>

          <div className="col-span-2 flex flex-col gap-3">
            <div className="flex flex-1 flex-col justify-between rounded-2xl bg-[#2f6f68] p-3 text-[#fff8ec]">
              <Palette className="size-6 opacity-90" />
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] opacity-80">
                {labels.portfolio}
              </p>
            </div>
            <div className="flex flex-1 flex-col justify-between rounded-2xl bg-[var(--muted)] p-3">
              <div className="flex -space-x-2 rtl:space-x-reverse">
                {["#a33a1f", "#d9a441", "#2f6f68"].map((color) => (
                  <span
                    key={color}
                    className="size-7 rounded-full border-2 border-[var(--card)]"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)]">
                {labels.community}
              </p>
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--card)] px-3 py-2.5">
              <Trophy className="size-5 text-[var(--accent-strong)]" />
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                {labels.challenges}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl bg-[var(--muted)]/70 px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]">
            <BadgeCheck className="size-4 text-[var(--success)]" />
            <span>{labels.portfolio}</span>
          </div>
          <div className="flex gap-1.5">
            {["var(--art-1)", "var(--art-2)", "var(--art-3)", "var(--art-4)"].map(
              (color) => (
                <span
                  key={color}
                  className="size-3.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
              ),
            )}
          </div>
        </div>
      </div>

      <div className="absolute -bottom-5 -start-4 flex rotate-[-3deg] items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 shadow-soft">
        <span className="inline-flex size-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-strong)]">
          <Heart className="size-4" />
        </span>
        <span className="text-xs font-semibold">{labels.community}</span>
      </div>
    </div>
  );
}

export default async function LandingPage({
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
  const t = dict.landing;
  const ForwardIcon = locale === "ar" ? ArrowLeft : ArrowRight;
  const primaryHref =
    session.user && session.profile
      ? `/${locale}/u/${session.profile.username}`
      : `/${locale}/register`;
  const primaryLabel =
    session.user && session.profile ? dict.nav.profile : t.ctaPrimary;
  const secondaryHref = session.user
    ? `/${locale}/settings/profile`
    : `/${locale}/login`;
  const secondaryLabel = session.user ? dict.nav.settings : t.ctaSecondary;

  return (
    <div className="overflow-hidden">
      {/* Hero */}
      <section className="hero-wash relative border-b border-[var(--border)]">
        <div className="bg-paper-grid absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:pb-28 lg:pt-24">
          <div className="space-y-7">
            <Badge variant="outline" className="gap-2 bg-[var(--card)]/70 px-3 py-1 backdrop-blur">
              <span className="size-1.5 rounded-full bg-[var(--primary)]" />
              {t.eyebrow}
            </Badge>

            <h1 className="text-balance font-display text-4xl font-bold leading-[1.15] tracking-tight sm:text-5xl lg:text-6xl">
              <span className="block">{t.titleLine1}</span>
              <span className="mt-1 block text-gradient-ink">{t.titleLine2}</span>
            </h1>

            <p className="max-w-xl text-pretty text-base leading-8 text-[var(--muted-foreground)] sm:text-lg">
              {t.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={primaryHref}
                className={buttonVariants({ size: "lg" })}
              >
                <UserPlus className="size-4" aria-hidden="true" />
                {primaryLabel}
                <ForwardIcon className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href={secondaryHref}
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                {secondaryLabel}
              </Link>
            </div>

            <ul className="flex flex-col gap-2.5 pt-2 text-sm text-[var(--muted-foreground)] sm:flex-row sm:flex-wrap sm:gap-x-6">
              {[t.trustFree, t.trustOwnership, t.trustIndependent].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="inline-flex size-5 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
                    <Check className="size-3" aria-hidden="true" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <HeroArt
            labels={{
              portfolio: dict.nav.profile,
              community: dict.nav.feed,
              challenges: dict.nav.challenges,
            }}
          />
        </div>
      </section>

      {/* Pillars */}
      <section id="pillars" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--primary)]">
            {t.eyebrow}
          </p>
          <h2 className="mt-3 text-balance font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {t.pillarsTitle}
          </h2>
          <p className="mt-4 text-pretty leading-8 text-[var(--muted-foreground)]">
            {t.pillarsSubtitle}
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {pillarMeta.map((pillar, index) => {
            const info = t.pillars[pillar.key];
            const Icon = pillar.icon;
            const featured = index === 0;
            return (
              <article
                key={pillar.key}
                className={cn(
                  "group relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-soft transition-transform duration-300 hover:-translate-y-1",
                  featured && "md:col-span-2 lg:col-span-1",
                )}
              >
                <div
                  className="absolute inset-x-0 top-0 h-1 opacity-80"
                  style={{ backgroundColor: pillar.accent }}
                  aria-hidden="true"
                />
                <div className="mb-5 flex items-center justify-between">
                  <span
                    className="inline-flex size-11 items-center justify-center rounded-xl text-[var(--primary-foreground)]"
                    style={{ backgroundColor: pillar.accent }}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="font-display text-2xl font-bold text-[var(--border-strong)]">
                    0{index + 1}
                  </span>
                </div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--muted-foreground)]">
                  {info.kicker}
                </p>
                <h3 className="mt-1.5 text-lg font-bold">{info.title}</h3>
                <p className="mt-2.5 text-sm leading-7 text-[var(--muted-foreground)]">
                  {info.body}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Values band */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-[2rem] bg-[var(--foreground)] px-6 py-14 text-[var(--background)] sm:px-10 lg:px-14">
          <div
            className="pointer-events-none absolute -end-16 -top-16 size-64 rounded-full bg-[var(--art-2)] opacity-25 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] opacity-65">
                {t.eyebrow}
              </p>
              <h2 className="mt-3 text-balance font-display text-3xl font-bold leading-tight sm:text-4xl">
                {t.valuesTitle}
              </h2>
              <p className="mt-4 max-w-md leading-8 opacity-70">
                {t.valuesSubtitle}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {valueMeta.map((value) => {
                const info = t.values[value.key];
                const Icon = value.icon;
                return (
                  <div
                    key={value.key}
                    className="rounded-2xl border border-[var(--background)]/15 bg-[var(--background)]/10 p-5 backdrop-blur-sm"
                  >
                    <Icon className="size-5 opacity-80" aria-hidden="true" />
                    <h3 className="mt-4 font-semibold">{info.title}</h3>
                    <p className="mt-1.5 text-sm leading-6 opacity-70">
                      {info.body}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Journey */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-balance font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {t.journeyTitle}
          </h2>
          <p className="mt-4 leading-8 text-[var(--muted-foreground)]">
            {t.journeySubtitle}
          </p>
        </div>

        <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {journeyKeys.map((key, index) => {
            const step = t.journey[key];
            return (
              <li
                key={key}
                className="relative rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6"
              >
                <span className="font-display text-4xl font-bold text-[var(--art-2)]">
                  {index + 1}
                </span>
                <h3 className="mt-3 font-bold">{step.title}</h3>
                <p className="mt-2 text-sm leading-7 text-[var(--muted-foreground)]">
                  {step.body}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Roadmap */}
      <section className="border-y border-[var(--border)] bg-[var(--card)]/50">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <h2 className="text-balance font-display text-3xl font-bold tracking-tight sm:text-4xl">
                {t.roadmapTitle}
              </h2>
              <p className="mt-3 leading-8 text-[var(--muted-foreground)]">
                {t.roadmapSubtitle}
              </p>
            </div>
            <Compass className="hidden size-10 text-[var(--border-strong)] md:block" aria-hidden="true" />
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {roadmapKeys.map((key, index) => {
              const phase = t.roadmap[key];
              const active = index <= 1;
              return (
                <article
                  key={key}
                  className={cn(
                    "rounded-2xl border p-5",
                    active
                      ? "border-[var(--primary)]/40 bg-[var(--accent-soft)]/40"
                      : "border-[var(--border)] bg-[var(--card)]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                      {phase.label}
                    </span>
                    <Badge variant={active ? "default" : "secondary"}>
                      {phase.status}
                    </Badge>
                  </div>
                  <h3 className="mt-3 font-bold">{phase.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-[var(--muted-foreground)]">
                    {phase.body}
                  </p>
                </article>
              );
            })}
          </div>

          <div className="mt-8 hidden items-center gap-2 sm:flex" aria-hidden="true">
            {roadmapKeys.map((key, index) => (
              <span
                key={key}
                className={cn(
                  "h-1.5 flex-1 rounded-full",
                  index <= 1 ? "bg-[var(--primary)]" : "bg-[var(--border)]",
                )}
              />
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="hero-wash relative overflow-hidden rounded-[2rem] border border-[var(--border)] px-6 py-14 text-center shadow-soft sm:px-12">
          <div className="bg-paper-grid absolute inset-0 opacity-40" aria-hidden="true" />
          <div className="relative mx-auto max-w-2xl space-y-5">
            <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] shadow-soft">
              <Sparkles className="size-5" aria-hidden="true" />
            </span>
            <h2 className="text-balance font-display text-3xl font-bold sm:text-4xl">
              {t.ctaTitle}
            </h2>
            <p className="text-pretty leading-8 text-[var(--muted-foreground)]">
              {t.ctaBody}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href={primaryHref}
                className={buttonVariants({ size: "lg" })}
              >
                <UserPlus className="size-4" aria-hidden="true" />
                {session.user && session.profile ? dict.nav.profile : t.ctaButton}
              </Link>
              <Link
                href={secondaryHref}
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                {session.user ? dict.nav.settings : t.ctaSecondary}
                <ForwardIcon className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
