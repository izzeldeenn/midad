import Link from "next/link";
import { notFound } from "next/navigation";
import { ImageOff, Store } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import { formatNumber, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import {
  fetchPublicSellerProfile,
  fetchSellerProducts,
} from "@/lib/marketplace";
import { getSignedProductMediaUrls } from "@/lib/storage";
import { Avatar } from "@/components/ui/avatar";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function SellerPage({
  params,
}: {
  params: Promise<{ locale: string; username: string }>;
}) {
  const { locale: rawLocale, username } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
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
  const s = t.seller;
  const types = t.types as Record<string, string>;
  const profile = await fetchPublicSellerProfile(session.supabase, username);
  if (!profile) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
          <Store className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">{s.notFoundTitle}</h1>
        <p className="mt-2 text-[var(--muted-foreground)]">{s.notFoundBody}</p>
        <Link
          href={`/${locale}/marketplace`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {s.backToMarketplace}
        </Link>
      </div>
    );
  }

  const products = await fetchSellerProducts(session.supabase, profile.username, 48);
  const signedUrls = await getSignedProductMediaUrls(
    session.supabase,
    products
      .map((item) => item.coverPath)
      .filter((path): path is string => Boolean(path)),
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <Link
        href={`/${locale}/marketplace`}
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        {s.backToMarketplace}
      </Link>
      <Card>
        <CardContent className="flex flex-wrap items-center gap-4 px-5 py-5">
          <Avatar
            name={profile.displayName}
            src={profile.avatarUrl}
            size="lg"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <Badge variant="outline">{s.title}</Badge>
            <h1 className="font-display text-2xl font-bold">
              {profile.displayName}
            </h1>
            <p className="text-sm text-[var(--muted-foreground)]">
              @{profile.username}
            </p>
            {profile.bio ? (
              <p className="text-sm leading-7 text-[var(--muted-foreground)]">
                {profile.bio}
              </p>
            ) : null}
          </div>
          <Link
            href={`/${locale}/u/${profile.username}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {dict.nav.profile}
          </Link>
        </CardContent>
      </Card>

      <div className="space-y-1">
        <h2 className="font-display text-2xl font-bold">{s.productsTitle}</h2>
        <p className="text-sm text-[var(--muted-foreground)]">{s.subtitle}</p>
      </div>

      {products.length === 0 ? (
        <Alert variant="info">
          <p className="font-semibold">{s.emptyTitle}</p>
          <p className="mt-1 text-sm">{s.emptyBody}</p>
        </Alert>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const coverUrl = product.coverPath
              ? signedUrls[product.coverPath]
              : null;
            return (
              <Link key={product.id} href={`/${locale}/marketplace/${product.id}`}>
                <Card className="h-full overflow-hidden transition-colors hover:border-[var(--primary)]">
                  <div className="aspect-[4/3] bg-[var(--muted)]">
                    {coverUrl ? (
                      <img
                        src={coverUrl}
                        alt={product.title}
                        className="size-full object-cover"
                      />
                    ) : (
                      <span className="flex size-full items-center justify-center text-[var(--muted-foreground)]">
                        <ImageOff className="size-8" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <CardContent className="space-y-2 px-5 py-4">
                    <Badge variant="outline">
                      {types[product.productType] ?? product.productType}
                    </Badge>
                    <h3 className="line-clamp-1 font-display text-lg font-bold">
                      {product.title}
                    </h3>
                    <p className="text-sm font-semibold text-[var(--primary)]">
                      {formatNumber(product.price, locale)} {t.currency}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
