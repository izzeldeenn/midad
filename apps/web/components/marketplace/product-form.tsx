"use client";

import { useActionState } from "react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Select,
  Textarea,
} from "@midad/ui";
import {
  MAX_PRODUCT_DESCRIPTION_LENGTH,
  MAX_PRODUCT_IMAGES,
  MAX_PRODUCT_PRICE,
  MAX_PRODUCT_TITLE_LENGTH,
  PRODUCT_TYPES,
} from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import {
  createProductAction,
  updateProductAction,
} from "@/modules/marketplace/actions";

export function ProductForm({
  locale,
  dict,
  mode,
  product,
}: {
  locale: Locale;
  dict: Dictionary;
  mode: "create" | "edit";
  product?: {
    id: string;
    title: string;
    description: string;
    productType: string;
    price: number;
    status: string;
  };
}) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createProductAction : updateProductAction,
    initialFormState,
  );
  const t = dict.marketplace;
  const types = t.types as Record<string, string>;
  const statuses = t.statuses as Record<string, string>;

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="locale" value={locale} />
      {product ? <input type="hidden" name="productId" value={product.id} /> : null}
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>
            {mode === "create" ? t.createTitle : t.editTitle}
          </CardTitle>
          <p className="text-sm text-[var(--muted-foreground)]">
            {mode === "create" ? t.createSubtitle : t.editSubtitle}
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <Field label={t.fieldTitle} htmlFor="product-title">
            <Input
              id="product-title"
              name="title"
              defaultValue={product?.title ?? ""}
              placeholder={t.fieldTitlePlaceholder}
              maxLength={MAX_PRODUCT_TITLE_LENGTH}
              required
            />
          </Field>
          <Field label={t.fieldDescription} htmlFor="product-description">
            <Textarea
              id="product-description"
              name="description"
              defaultValue={product?.description ?? ""}
              placeholder={t.fieldDescriptionPlaceholder}
              maxLength={MAX_PRODUCT_DESCRIPTION_LENGTH}
              rows={6}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.fieldType} htmlFor="product-type">
              <Select
                id="product-type"
                name="productType"
                defaultValue={product?.productType ?? "artwork"}
              >
                {PRODUCT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {types[type] ?? type}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.fieldPrice} htmlFor="product-price" hint={t.fieldPriceHint}>
              <Input
                id="product-price"
                name="price"
                type="number"
                min={0}
                max={MAX_PRODUCT_PRICE}
                step="0.01"
                defaultValue={product?.price ?? 0}
                required
              />
            </Field>
            <Field label={t.fieldStatus} htmlFor="product-status">
              <Select
                id="product-status"
                name="status"
                defaultValue={product?.status ?? "draft"}
              >
                {(mode === "create"
                  ? (["draft", "published"] as const)
                  : (["draft", "published", "sold_out", "archived"] as const)
                ).map((status) => (
                  <option key={status} value={status}>
                    {statuses[status] ?? status}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field
            label={t.fieldImages}
            htmlFor="product-images"
            hint={t.fieldImagesHint}
          >
            <Input
              id="product-images"
              name="images"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              multiple
              max={MAX_PRODUCT_IMAGES}
            />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending
                ? t.submitting
                : mode === "create"
                  ? t.submitCreate
                  : t.submitEdit}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
