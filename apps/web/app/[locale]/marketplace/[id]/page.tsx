import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ImageOff, Pencil, Store } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  buttonVariants,
} from "@midad/ui";
import { productIdSchema } from "@midad/shared";
import { formatDate, formatNumber, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import {
  fetchProductDetail,
  fetchProductInquiries,
  fetchProductMedia,
} from "@/lib/marketplace";
import { getSignedProductMediaUrls } from "@/lib/storage";
import { Avatar } from "@/components/ui/avatar";
import { SetupNotice } from "@/components/ui/setup-notice";
import { ReportForm } from "@/components/community/report-form";
import {
  DeleteProductButton,
  DeleteProductImageButton,
  ProductInquiryForm,
} from "@/components/marketplace/product-forms";

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale, id } = await params;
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
  const d = t.detail;
  const types = t.types as Record<string, string>;
  const statuses = t.statuses as Record<string, string>;
  const parsedId = productIdSchema.safeParse(id);
  const product = parsedId.success
    ? await fetchProductDetail(session.supabase, parsedId.data)
    : null;

  if (!product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
          <Store className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">{d.notFoundTitle}</h1>
        <p className="mt-2 text-[var(--muted-foreground)]">{d.notFoundBody}</p>
        <Link
          href={`/${locale}/marketplace`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {d.backToMarketplace}
        </Link>
      </div>
    );
  }

  const media = await fetchProductMedia(session.supabase, product.id);
  const signedUrls = await getSignedProductMediaUrls(
    session.supabase,
    media.map((item) => item.storagePath),
  );
  const inquiries =
    product.isManager || product.isSeller
      ? await fetchProductInquiries(session.supabase, product.id)
      : [];
  const canInquire =
    Boolean(session.user) &&
    !product.isSeller &&
    (product.status === "published" || product.status === "sold_out");

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/${locale}/marketplace`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
          {d.backToMarketplace}
        </Link>
        {product.isManager ? (
          <div className="flex flex-wrap items-start gap-2">
            <Link
              href={`/${locale}/marketplace/${product.id}/edit`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Pencil aria-hidden="true" />
              {d.edit}
            </Link>
            <DeleteProductButton
              locale={locale}
              dict={dict}
              productId={product.id}
            />
          </div>
        ) : null}
      </div>

      {query.created ? <Alert variant="success">{t.createdSuccess}</Alert> : null}
      {query.updated ? <Alert variant="success">{t.updatedSuccess}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--muted)]">
            {media.length > 0 ? (
              <div className="grid gap-1 sm:grid-cols-2">
                {media.map((item) => {
                  const url = signedUrls[item.storagePath];
                  return url ? (
                    <img
                      key={item.id}
                      src={url}
                      alt={product.title}
                      className="aspect-[4/3] w-full object-cover"
                    />
                  ) : null;
                })}
              </div>
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center text-[var(--muted-foreground)]">
                <ImageOff className="size-10" aria-hidden="true" />
              </div>
            )}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{d.descriptionTitle}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-line text-sm leading-8 text-[var(--muted-foreground)]">
                {product.description || d.noDescription}
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-4 px-5 py-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge>{types[product.productType] ?? product.productType}</Badge>
                <Badge variant={product.status === "published" ? "success" : "secondary"}>
                  {statuses[product.status] ?? product.status}
                </Badge>
              </div>
              <h1 className="font-display text-2xl font-bold">{product.title}</h1>
              <p className="text-xl font-bold text-[var(--primary)]">
                {formatNumber(product.price, locale)} {t.currency}
              </p>
              <p className="text-xs text-[var(--muted-foreground)]">
                {formatDate(product.updatedAt, locale)}
              </p>
              <div className="flex items-center gap-3 border-t border-[var(--border)] pt-4">
                <Avatar
                  name={product.sellerDisplayName}
                  src={product.sellerAvatarUrl}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {d.seller}
                  </p>
                  <p className="truncate font-semibold">
                    {product.sellerDisplayName}
                  </p>
                  <p className="truncate text-xs text-[var(--muted-foreground)]">
                    @{product.sellerUsername}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/${locale}/marketplace/seller/${product.sellerUsername}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  {d.sellerPage}
                </Link>
                <Link
                  href={`/${locale}/u/${product.sellerUsername}`}
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  {dict.nav.profile}
                </Link>
              </div>
              <p className="rounded-lg bg-[var(--muted)] p-3 text-xs leading-6 text-[var(--muted-foreground)]">
                {d.contactHint}
              </p>
            </CardContent>
          </Card>

          {canInquire ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{d.contactSeller}</CardTitle>
              </CardHeader>
              <CardContent>
                <ProductInquiryForm
                  locale={locale}
                  dict={dict}
                  productId={product.id}
                />
              </CardContent>
            </Card>
          ) : !session.user ? (
            <Alert variant="info">
              <Link
                href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/marketplace/${product.id}`)}`}
                className="font-semibold underline"
              >
                {d.contactSignIn}
              </Link>
            </Alert>
          ) : null}

          {product.isManager ? (
            <Alert variant="info">{d.ownProductHint}</Alert>
          ) : null}

          {session.user && !product.isSeller ? (
            <div className="flex justify-end">
              <ReportForm
                locale={locale}
                dict={dict}
                targetType="product"
                targetId={product.id}
              />
            </div>
          ) : null}
        </div>
      </div>

      {product.isManager ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{d.inquiriesTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {inquiries.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">
                {d.inquiriesEmpty}
              </p>
            ) : (
              inquiries.map((inquiry) => (
                <div
                  key={inquiry.id}
                  className="rounded-lg border border-[var(--border)] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">
                      {d.inquiryFrom}: {inquiry.buyerDisplayName} (@
                      {inquiry.buyerUsername})
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {formatDate(inquiry.createdAt, locale)}
                    </p>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm leading-7">
                    {inquiry.message}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      {media.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{d.imagesTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-3">
              {media.map((item) => {
                const url = signedUrls[item.storagePath];
                return (
                  <div
                    key={item.id}
                    className="overflow-hidden rounded-xl border border-[var(--border)]"
                  >
                    {url ? (
                      <img
                        src={url}
                        alt={product.title}
                        className="aspect-[4/3] w-full object-cover"
                      />
                    ) : null}
                    {product.isManager ? (
                      <div className="flex justify-end p-2">
                        <DeleteProductImageButton
                          locale={locale}
                          dict={dict}
                          productId={product.id}
                          mediaId={item.id}
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
