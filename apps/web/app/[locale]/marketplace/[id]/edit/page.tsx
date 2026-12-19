import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { buttonVariants } from "@midad/ui";
import { productIdSchema } from "@midad/shared";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchProductDetail, fetchProductMedia } from "@/lib/marketplace";
import { getSignedProductMediaUrls } from "@/lib/storage";
import { ProductForm } from "@/components/marketplace/product-form";
import { DeleteProductImageButton } from "@/components/marketplace/product-forms";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: rawLocale, id } = await params;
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
  if (!session.user) {
    redirect(
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/marketplace/${id}/edit`)}`,
    );
  }
  const t = dict.marketplace;
  const parsedId = productIdSchema.safeParse(id);
  const product = parsedId.success
    ? await fetchProductDetail(session.supabase, parsedId.data)
    : null;
  if (!product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-3xl font-bold">
          {t.detail.notFoundTitle}
        </h1>
        <p className="mt-2 text-[var(--muted-foreground)]">
          {t.detail.notFoundBody}
        </p>
      </div>
    );
  }
  if (!product.isManager) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--destructive-soft)] text-[var(--destructive)]">
          <ShieldAlert className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">
          {dict.errors.not_authorized}
        </h1>
        <Link
          href={`/${locale}/marketplace/${product.id}`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
          {t.detail.backToMarketplace}
        </Link>
      </div>
    );
  }

  const media = await fetchProductMedia(session.supabase, product.id);
  const signedUrls = await getSignedProductMediaUrls(
    session.supabase,
    media.map((item) => item.storagePath),
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <h1 className="font-display text-3xl font-bold tracking-tight">
        {t.editTitle}
      </h1>
      {media.length > 0 ? (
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
                <div className="flex justify-end p-2">
                  <DeleteProductImageButton
                    locale={locale}
                    dict={dict}
                    productId={product.id}
                    mediaId={item.id}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
      <ProductForm
        locale={locale}
        dict={dict}
        mode="edit"
        product={{
          id: product.id,
          title: product.title,
          description: product.description,
          productType: product.productType,
          price: product.price,
          status: product.status,
        }}
      />
    </div>
  );
}
