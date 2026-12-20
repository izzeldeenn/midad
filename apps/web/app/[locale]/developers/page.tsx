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
} from "lucide-react";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";

const REPO_URL = "https://github.com/izzeldeenn/midad";
const SPEC_URL = `${REPO_URL}/blob/main/docs/PRODUCT_SPEC.md`;
const CONTRIBUTING_URL = `${REPO_URL}/blob/main/docs/CONTRIBUTING.md`;

const FRAME =
  "linear-gradient(135deg, var(--dev-frame-a) 0%, var(--dev-frame-b) 26%, var(--dev-frame-c) 50%, var(--dev-frame-b) 76%, var(--dev-frame-a) 100%)";
const DARK_FRAME =
  "linear-gradient(135deg, var(--dev-frame-a) 0%, var(--dev-frame-c) 32%, var(--dev-frame-a) 58%, var(--dev-frame-c) 82%, var(--dev-frame-b) 100%)";

interface MetPainting {
  id: number;
  src: string;
  title: string;
  artist: string;
  year: string;
}

/**
 * Public-domain (CC0) oil paintings from The Met Open Access.
 * All images verified as public domain via The Met Collection API.
 * https://www.metmuseum.org/about-the-met/policies-and-documents/open-access
 */
const MET_PAINTINGS: readonly MetPainting[] = [
  {
    id: 436535,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP-42549-001.jpg",
    title: "Wheat Field with Cypresses",
    artist: "Vincent van Gogh",
    year: "1889",
  },
  {
    id: 437980,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP130999.jpg",
    title: "Cypresses",
    artist: "Vincent van Gogh",
    year: "1889",
  },
  {
    id: 435809,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP119115.jpg",
    title: "The Harvesters",
    artist: "Pieter Bruegel the Elder",
    year: "1565",
  },
  {
    id: 438012,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DT1877.jpg",
    title: "Bouquet of Chrysanthemums",
    artist: "Auguste Renoir",
    year: "1881",
  },
  {
    id: 436947,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP-25466-001.jpg",
    title: "Boating",
    artist: "Édouard Manet",
    year: "1874",
  },
  {
    id: 435581,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP120669.jpg",
    title: "Portrait of a Young Man",
    artist: "Antonello da Messina",
    year: "ca. 1470",
  },
  {
    id: 436095,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP-21027-001.jpg",
    title: "The Third-Class Carriage",
    artist: "Honoré Daumier",
    year: "1864",
  },
  {
    id: 437192,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP146485.jpg",
    title: "Sports on a Frozen River",
    artist: "Aert van der Neer",
    year: "ca. 1660",
  },
  {
    id: 436140,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP-14936-033.jpg",
    title: "Dancers, Pink and Green",
    artist: "Edgar Degas",
    year: "ca. 1890",
  },
  {
    id: 436322,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP-1014-001.jpg",
    title: "The Love Letter",
    artist: "Jean Honoré Fragonard",
    year: "early 1770s",
  },
  {
    id: 437854,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP-13360-001.jpg",
    title: "Whalers",
    artist: "Joseph Mallord William Turner",
    year: "ca. 1845",
  },
  {
    id: 435923,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP164805.jpg",
    title: "Stoke-by-Nayland",
    artist: "John Constable",
    year: "ca. 1810–11",
  },
  {
    id: 436297,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DT1979.jpg",
    title: "Self-Portrait",
    artist: "Henri Fantin-Latour",
    year: "ca. 1858",
  },
  {
    id: 437524,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DT7932.jpg",
    title: "The Coronation of the Virgin",
    artist: "Peter Paul Rubens",
    year: "ca. 1632–33",
  },
  {
    id: 904366,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP-46877-001.jpg",
    title: "A Woman Seated on a Balustrade",
    artist: "Marie Denise Villers",
    year: "ca. 1801",
  },
  {
    id: 435904,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP145929.jpg",
    title: "Still Life with a Skull and a Writing Quill",
    artist: "Pieter Claesz",
    year: "1628",
  },
  {
    id: 438722,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DT1503.jpg",
    title: "The Potato Peeler",
    artist: "Vincent van Gogh",
    year: "1885",
  },
  {
    id: 436483,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP-14201-005.jpg",
    title: "Pygmalion and Galatea",
    artist: "Jean-Léon Gérôme",
    year: "ca. 1890",
  },
  {
    id: 436347,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP-17630-001.jpg",
    title: "Trompe l'oeil with Palettes and Miniature",
    artist: "Jean François de Le Motte",
    year: "17th century",
  },
  {
    id: 436327,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP-1017-01.jpg",
    title: "Allegory of Vigilance",
    artist: "Jean Honoré Fragonard",
    year: "ca. 1772",
  },
  {
    id: 189656,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP-44694-001.jpg",
    title: "Allegory of Smell",
    artist: "Joseph Marie Vien",
    year: "1775–81",
  },
  {
    id: 437865,
    src: "https://images.metmuseum.org/CRDImages/ep/web-large/DP-12951-001.jpg",
    title: "Halt of the Hunt",
    artist: "Carle Vanloo",
    year: "ca. 1737",
  },
];

function pickRandomPaintings(count: number): MetPainting[] {
  const pool = [...MET_PAINTINGS];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

const whyMeta = [
  { key: "art", icon: Palette, numeral: "I" },
  { key: "feedback", icon: MessageSquare, numeral: "II" },
  { key: "open", icon: GitFork, numeral: "III" },
  { key: "access", icon: Languages, numeral: "IV" },
] as const;

const stepKeys = ["one", "two", "three"] as const;
const numerals = ["I", "II", "III"] as const;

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

function PaintingCaption({
  painting,
  credit,
  align = "center",
  tone = "default",
}: {
  painting: { title: string; artist: string; year: string };
  credit: string;
  align?: "center" | "start";
  tone?: "default" | "overlay";
}) {
  const titleColor =
    tone === "overlay" ? "#f6f1e6" : "var(--new-ink)";
  const mutedColor =
    tone === "overlay" ? "rgba(246,241,230,0.78)" : "var(--new-muted)";
  const creditColor =
    tone === "overlay" ? "rgba(246,241,230,0.62)" : "var(--new-violet)";

  return (
    <div dir="ltr" className={align === "center" ? "text-center" : "text-start"}>
      <p
        className="font-display text-sm italic leading-snug"
        style={{ color: titleColor }}
      >
        {painting.title}
      </p>
      <p
        className="mt-1 text-[10px] uppercase tracking-[0.18em]"
        style={{ color: mutedColor }}
      >
        {painting.artist} · {painting.year}
      </p>
      <p
        className="mt-0.5 text-[9px] uppercase tracking-[0.16em]"
        style={{ color: creditColor }}
      >
        {credit}
      </p>
    </div>
  );
}

function SectionHeading({
  index,
  title,
  subtitle,
}: {
  index: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="max-w-3xl">
      <p className="flex items-center gap-4 text-[11px] font-semibold uppercase tracking-[0.3em] text-[var(--new-violet)]">
        <span
          className="h-px w-10 bg-[var(--new-violet)]"
          aria-hidden="true"
        />
        <span dir="ltr">{index}</span>
      </p>
      <h2 className="font-display mt-6 text-balance text-[clamp(2.1rem,4.5vw,3.6rem)] font-medium leading-[1.08] tracking-[-0.02em] text-[var(--new-ink)]">
        {title}
      </h2>
      <p className="mt-5 max-w-2xl text-sm leading-8 text-[var(--new-muted)] sm:text-base">
        {subtitle}
      </p>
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

  const dict = await getDictionary(locale);
  const t = dict.developers;
  const ForwardIcon = locale === "ar" ? ArrowLeft : ArrowRight;

  // Picked fresh on every request so the gallery wall changes between visits.
  const [
    heroPainting,
    secondaryPainting,
    bandPainting,
    designPainting,
    docsPainting,
  ] = pickRandomPaintings(5);

  const trackMeta = [
    { key: "frontend", icon: Code2, painting: heroPainting },
    { key: "backend", icon: Database, painting: bandPainting },
    { key: "design", icon: Palette, painting: designPainting },
    { key: "docs", icon: BookOpen, painting: docsPainting },
  ] as const;

  const primaryBtn =
    "inline-flex items-center justify-center gap-2 bg-[var(--new-ink)] px-6 py-3.5 font-display text-sm font-medium tracking-wide text-[var(--new-paper)] transition hover:bg-[var(--new-violet)] hover:text-[var(--new-paper)]";
  const ghostBtn =
    "inline-flex items-center justify-center gap-2 border border-[var(--new-border)] px-6 py-3.5 font-display text-sm font-medium tracking-wide text-[var(--new-ink)] transition hover:bg-[var(--muted)]";
  const container = "mx-auto w-full max-w-[1240px]";
  const pad = "px-4 py-20 sm:px-8 sm:py-28 lg:px-12";

  return (
    <div
      className="dev-page overflow-hidden bg-[var(--background)] text-[var(--new-ink)]"
    >
      {/* Hero */}
      <section className="relative">
        <div
          className="pointer-events-none absolute inset-0"
          aria-hidden="true"
          style={{
            background:
              "radial-gradient(60% 70% at 78% 30%, var(--ring-soft), transparent 70%), radial-gradient(50% 60% at 10% 85%, var(--accent-soft), transparent 72%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 top-16 h-px bg-[var(--new-border)] opacity-60"
          aria-hidden="true"
        />

        <div
          className={`relative ${container} ${pad} grid items-center gap-16 pt-16 sm:pt-20 lg:grid-cols-[1.02fr_0.98fr] lg:pb-32`}
        >
          <div className="text-start">
            <p className="flex items-center gap-4 text-[11px] font-semibold uppercase tracking-[0.3em] text-[var(--new-violet)]">
              <span
                className="h-px w-10 bg-[var(--new-violet)]"
                aria-hidden="true"
              />
              {t.eyebrow}
            </p>

            <h1 className="font-display mt-7 text-balance text-[clamp(2.7rem,6.4vw,5rem)] font-medium leading-[1.02] tracking-[-0.025em] text-[var(--new-ink)]">
              <span className="block">{t.titleLine1}</span>
              <span className="mt-2 block italic text-[var(--new-violet)]">
                {t.titleLine2}
              </span>
            </h1>

            <p className="mt-8 max-w-xl text-pretty text-base leading-8 text-[var(--new-muted)] sm:text-[1.05rem]">
              {t.subtitle}
            </p>

            <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={primaryBtn}
              >
                <GitFork className="size-4" aria-hidden="true" />
                {t.repoCta}
                <ExternalLinkIcon className="size-4" aria-hidden="true" />
              </a>
              <Link href={`/${locale}/feed`} className={ghostBtn}>
                {t.communityCta}
                <ForwardIcon className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] uppercase tracking-[0.18em] text-[var(--new-muted)]">
              <span className="inline-flex items-center gap-2">
                <span
                  className="size-1.5 rounded-full bg-[var(--new-coral)]"
                  aria-hidden="true"
                />
                {t.visualCode}
              </span>
              <span className="inline-flex items-center gap-2">
                <span
                  className="size-1.5 rounded-full bg-[var(--new-violet)]"
                  aria-hidden="true"
                />
                {t.visualArt}
              </span>
            </div>
          </div>

          {/* Salon wall */}
          <div className="relative mx-auto w-full max-w-[480px]">
            <div
              className="relative z-10 p-[10px] shadow-[0_40px_70px_-40px_rgba(36,44,80,0.55)]"
              style={{ background: FRAME }}
            >
              <div className="bg-[#f1ebdd] p-3">
                <img
                  src={heroPainting.src}
                  alt={`${heroPainting.title} — ${heroPainting.artist}`}
                  loading="eager"
                  decoding="async"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>

            <div className="mx-auto mt-5 w-fit max-w-full border border-[var(--new-border)] bg-[var(--card)] px-5 py-3 backdrop-blur-sm">
              <PaintingCaption
                painting={heroPainting}
                credit={t.publicDomain}
              />
            </div>

            <div
              className="absolute -end-6 -top-10 z-20 hidden w-[38%] rotate-[3deg] p-[7px] shadow-[0_28px_50px_-28px_rgba(36,44,80,0.6)] sm:block lg:-end-14"
              style={{ background: DARK_FRAME }}
            >
              <div className="bg-[#e9e2d1] p-2">
                <img
                  src={secondaryPainting.src}
                  alt={`${secondaryPainting.title} — ${secondaryPainting.artist}`}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[3/4] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why */}
      <section className="border-t border-[var(--new-border)] bg-[var(--card)]">
        <div className={`${container} ${pad}`}>
          <SectionHeading
            index="01"
            title={t.whyTitle}
            subtitle={t.whySubtitle}
          />

          <div className="mt-14 grid gap-px bg-[var(--new-border)] sm:grid-cols-2 lg:grid-cols-4">
            {whyMeta.map((item) => {
              const info = t.why[item.key];
              const Icon = item.icon;
              return (
                <article
                  key={item.key}
                  className="group relative bg-[var(--card)] p-7 transition duration-500 hover:bg-[var(--muted)] sm:p-8"
                >
                  <div className="flex items-start justify-between">
                    <span
                      className="font-display text-4xl italic leading-none text-[var(--new-coral)]"
                      aria-hidden="true"
                    >
                      {item.numeral}
                    </span>
                    <Icon
                      className="size-5 text-[var(--new-violet)] transition duration-500 group-hover:scale-110"
                      strokeWidth={1.4}
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="font-display mt-12 text-xl font-medium text-[var(--new-ink)]">
                    {info.title}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-[var(--new-muted)]">
                    {info.body}
                  </p>
                  <span
                    className="mt-7 block h-px w-0 bg-[var(--new-violet)] transition-all duration-500 group-hover:w-full"
                    aria-hidden="true"
                  />
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Full-bleed painting band */}
      <section
        className="relative border-y border-[var(--new-border)]"
        aria-label={`${bandPainting.title} — ${bandPainting.artist}`}
      >
        <div className="relative h-[240px] overflow-hidden sm:h-[320px]">
          <img
            src={bandPainting.src}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            aria-hidden="true"
            style={{
              background:
                "linear-gradient(to top, rgba(15,18,28,0.94) 0%, rgba(15,18,28,0.32) 45%, rgba(15,18,28,0.08) 100%)",
            }}
          />
          <div className="absolute bottom-5 start-5 border border-white/20 bg-[#0f121c]/70 px-4 py-3 backdrop-blur-sm sm:bottom-8 sm:start-10">
            <PaintingCaption
              painting={bandPainting}
              credit={t.publicDomain}
              align="start"
              tone="overlay"
            />
          </div>
        </div>
      </section>

      {/* Stack */}
      <section className={pad}>
        <div
          className={`${container} grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20`}
        >
          <SectionHeading
            index="02"
            title={t.stackTitle}
            subtitle={t.stackSubtitle}
          />

          <div className="self-center">
            {t.stack.map((item, index) => (
              <div
                key={item.name}
                className="group flex flex-col gap-1 border-b border-[var(--new-border)] py-5 transition sm:flex-row sm:items-baseline sm:gap-8"
              >
                <span
                  dir="ltr"
                  className="font-display w-10 shrink-0 text-sm italic text-[var(--new-violet)]"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span
                  dir="ltr"
                  className="font-display min-w-[190px] text-xl font-medium text-[var(--new-ink)] sm:w-60"
                >
                  {item.name}
                </span>
                <span className="text-sm leading-7 text-[var(--new-muted)]">
                  {item.note}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tracks */}
      <section className="border-t border-[var(--new-border)] bg-[var(--card)]">
        <div className={`${container} ${pad}`}>
          <SectionHeading
            index="03"
            title={t.tracksTitle}
            subtitle={t.tracksSubtitle}
          />

          <div className="mt-14 grid gap-8 md:grid-cols-2">
            {trackMeta.map((track, index) => {
              const info = t.tracks[track.key];
              const Icon = track.icon;
              return (
                <article key={track.key} className="group">
                  <div
                    className="p-[6px] shadow-[0_28px_50px_-32px_rgba(36,44,80,0.5)] transition duration-500 group-hover:p-[9px]"
                    style={{ background: FRAME }}
                  >
                    <div className="overflow-hidden bg-[var(--new-paper)] p-2">
                      <img
                        src={track.painting.src}
                        alt={`${track.painting.title} — ${track.painting.artist}`}
                        loading="lazy"
                        decoding="async"
                        className="aspect-[16/9] w-full object-cover transition duration-700 group-hover:scale-[1.03]"
                      />
                    </div>
                  </div>

                  <div className="mt-6 flex items-center gap-3">
                    <Icon
                      className="size-4 text-[var(--new-violet)]"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                    <span
                      dir="ltr"
                      className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--new-violet)]"
                    >
                      {String(index + 1).padStart(2, "0")} — {track.key}
                    </span>
                  </div>
                  <h3 className="font-display mt-3 text-2xl font-medium text-[var(--new-ink)]">
                    {info.title}
                  </h3>
                  <p className="mt-3 max-w-lg text-sm leading-8 text-[var(--new-muted)]">
                    {info.body}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Steps */}
      <section className="border-t border-[var(--new-border)] bg-[var(--card)]">
        <div className={`${container} ${pad}`}>
          <SectionHeading
            index="04"
            title={t.stepsTitle}
            subtitle={t.stepsSubtitle}
          />

          <ol className="mt-14 grid gap-10 md:grid-cols-3 md:gap-0">
            {stepKeys.map((key, index) => {
              const step = t.steps[key];
              return (
                <li
                  key={key}
                  className={
                    index === 0
                      ? "md:pe-10"
                      : "border-t border-[var(--new-border)] pt-8 md:border-s md:border-t-0 md:px-10 md:pt-0" +
                        (index === 2 ? " md:pe-0" : "")
                  }
                >
                  <span
                    className="font-display block text-5xl italic leading-none text-[var(--new-coral)]"
                    aria-hidden="true"
                  >
                    {numerals[index]}
                  </span>
                  <h3 className="font-display mt-6 text-2xl font-medium text-[var(--new-ink)]">
                    {step.title}
                  </h3>
                  <p className="mt-3 max-w-sm text-sm leading-8 text-[var(--new-muted)]">
                    {step.body}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Final CTA */}
      <section className={pad}>
        <div
          className={`${container} grid overflow-hidden border border-[var(--new-border)] bg-[var(--card)] lg:grid-cols-[1.08fr_0.92fr]`}
        >
          <div className="p-8 sm:p-12 lg:p-14">
            <p className="flex items-center gap-4 text-[11px] font-semibold uppercase tracking-[0.3em] text-[var(--new-violet)]">
              <span
                className="h-px w-10 bg-[var(--new-violet)]"
                aria-hidden="true"
              />
              {t.eyebrow}
            </p>
            <h2 className="font-display mt-6 text-balance text-[clamp(2rem,4vw,3.3rem)] font-medium leading-[1.1] tracking-[-0.02em] text-[var(--new-ink)]">
              {t.finalTitle}
            </h2>
            <p className="mt-5 max-w-lg text-pretty text-sm leading-8 text-[var(--new-muted)] sm:text-base">
              {t.finalBody}
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={primaryBtn}
              >
                <GitFork className="size-4" aria-hidden="true" />
                {t.repoCta}
                <ExternalLinkIcon className="size-4" aria-hidden="true" />
              </a>
              <a
                href={SPEC_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={ghostBtn}
              >
                <BookOpen className="size-4" aria-hidden="true" />
                {t.specCta}
                <ExternalLinkIcon className="size-4" aria-hidden="true" />
              </a>
              <a
                href={CONTRIBUTING_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={ghostBtn}
              >
                <GitFork className="size-4" aria-hidden="true" />
                {t.contributingCta}
                <ExternalLinkIcon className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="relative hidden min-h-[380px] lg:block">
            <img
              src={secondaryPainting.src}
              alt={`${secondaryPainting.title} — ${secondaryPainting.artist}`}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 size-full object-cover"
            />
            <div
              className="absolute inset-0"
              aria-hidden="true"
              style={{
                background:
                  "linear-gradient(to right, var(--card) 0%, transparent 65%)",
              }}
            />
            <div className="absolute bottom-6 end-6 border border-white/20 bg-[#0f121c]/70 px-4 py-3 text-end backdrop-blur-sm">
              <PaintingCaption
                painting={secondaryPainting}
                credit={t.publicDomain}
                tone="overlay"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
