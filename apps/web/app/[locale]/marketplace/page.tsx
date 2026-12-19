import Link from "next/link";
import { notFound } from "next/navigation";
import { ImageOff, Plus, Search, ShoppingBag } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import { PRODUCT_TYPES } from "@midad/shared";
import { formatNumber, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchProducts, type ProductView } from "@/lib/marketplace";
import { getSignedProductMediaUrls } from "@/lib/storage";
import { SetupNotice } from "@/components/ui/setup-notice";

function ProductCard({
  locale,
  dict,
  product,
  coverUrl,
}: {
  locale: Locale;
  dict: Awaited<ReturnType<typeof getDictionary>>;
  product: ProductView;
  coverUrl: string | null;
}) {
  const t = dict.marketplace;
  const types = t.types as Record<string, string>;
  const statuses = t.statuses as Record<string, string>;
  return (
    <Link href={`/${locale}/marketplace/${product.id}`}>
      <Card className="h-full overflow-hidden transition-colors hover:border-[var(--primary)]">
        <div className="relative aspect-[4/3] overflow-hidden bg-[var(--muted)]">
          {coverUrl ? (
            <img
              decoding="async"
              src={coverUrl}
              alt={product.title}
              loading="lazy"
              className="size-full object-cover"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-[var(--muted-foreground)]">
              <ImageOff className="size-9" aria-hidden="true" />
            </span>
          )}
        </div>
        <CardContent className="space-y-2 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{types[product.productType] ?? product.productType}</Badge>
            {product.status !== "published" ? (
              <Badge variant="secondary">
                {statuses[product.status] ?? product.status}
              </Badge>
            ) : null}
          </div>
          <h3 className="line-clamp-1 font-display text-lg font-bold">
            {product.title}
          </h3>
          <p className="text-sm font-semibold text-[var(--primary)]">
            {formatNumber(product.price, locale)} {t.currency}
          </p>
          <p className="text-xs text-[var(--muted-foreground)]">
            {product.sellerDisplayName} · @{product.sellerUsername}
          </p>
        </CardContent>
      </Card>
    </Link>
  );
}

export default async function MarketplacePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const query = await searchParams;

  const [dict, session] = await Promise.all([
    getDictionary(locale),
    getSession(),
  ]);
  if (!session.configured || !session.supabase) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <SetupNotice
          title={dict.common.notConfiguredTitle}
          body={dict.common.notConfiguredBody}
        />
      </div>
    );
  }

  const t = dict.marketplace;
  const types = t.types as Record<string, string>;
  const rawQuery = Array.isArray(query.q) ? query.q[0] : query.q;
  const queryText = (rawQuery ?? "").trim().slice(0, 80);
  const rawType = Array.isArray(query.type) ? query.type[0] : query.type;
  const activeType =
    rawType && (PRODUCT_TYPES as readonly string[]).includes(rawType)
      ? rawType
      : null;

  const { rows } = await fetchProducts(session.supabase, {
    productType: activeType,
    query: queryText || null,
    limit: 24,
  });
  const coverPaths = rows
    .map((row) => row.coverPath)
    .filter((path): path is string => Boolean(path));
  const signedUrls = await getSignedProductMediaUrls(session.supabase, coverPaths);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
      {query.deleted ? <Alert variant="success">{t.deletedSuccess}</Alert> : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <Badge variant="outline">
            <ShoppingBag className="size-3" aria-hidden="true" />
            {t.currency}
          </Badge>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {t.title}
          </h1>
          <p className="leading-8 text-[var(--muted-foreground)]">{t.subtitle}</p>
        </div>
        {session.user ? (
          <Link
            href={`/${locale}/marketplace/new`}
            className={buttonVariants()}
          >
            <Plus aria-hidden="true" />
            {t.createProduct}
          </Link>
        ) : (
          <Link
            href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/marketplace/new`)}`}
            className={buttonVariants()}
          >
            <Plus aria-hidden="true" />
            {t.createProduct}
          </Link>
        )}
      </div>

      <form
        method="get"
        action={`/${locale}/marketplace`}
        className="flex flex-wrap items-end gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] p-3"
      >
        <div className="min-w-[12rem] flex-1">
          <label className="sr-only" htmlFor="marketplace-q">
            {t.searchPlaceholder}
          </label>
          <input
            id="marketplace-q"
            name="q"
            defaultValue={queryText}
            placeholder={t.searchPlaceholder}
            maxLength={80}
            className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--input-background)] px-3.5 text-sm"
          />
        </div>
        <select
          name="type"
          defaultValue={activeType ?? ""}
          aria-label={t.fieldType}
          className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--input-background)] px-3 text-sm"
        >
          <option value="">{t.filterAll}</option>
          {PRODUCT_TYPES.map((type) => (
            <option key={type} value={type}>
              {types[type] ?? type}
            </option>
          ))}
        </select>
        <button type="submit" className={buttonVariants({ variant: "outline" })}>
          <Search aria-hidden="true" />
          {t.searchButton}
        </button>
      </form>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="px-6 py-12 text-center">
            <ShoppingBag
              className="mx-auto size-10 text-[var(--muted-foreground)]"
              aria-hidden="true"
            />
            <h2 className="mt-3 font-display text-xl font-bold">
              {queryText || activeType ? t.noResultsTitle : t.emptyTitle}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              {queryText || activeType ? t.noResultsBody : t.emptyBody}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((product) => (
            <ProductCard
              key={product.id}
              locale={locale}
              dict={dict}
              product={product}
              coverUrl={
                product.coverPath ? (signedUrls[product.coverPath] ?? null) : null
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
