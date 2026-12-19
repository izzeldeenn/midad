"use client";

import { useActionState } from "react";
import { Send, Trash2 } from "lucide-react";
import {
  Alert,
  Button,
  Field,
  Textarea,
} from "@midad/ui";
import { MAX_PRODUCT_INQUIRY_LENGTH } from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import {
  deleteProductAction,
  deleteProductImageAction,
  sendProductInquiryAction,
} from "@/modules/marketplace/actions";

function SubmitBar({
  locale,
  productId,
}: {
  locale: Locale;
  productId: string;
}) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="productId" value={productId} />
    </>
  );
}

export function DeleteProductButton({
  locale,
  dict,
  productId,
}: {
  locale: Locale;
  dict: Dictionary;
  productId: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteProductAction,
    initialFormState,
  );
  return (
    <form
      action={formAction}
      className="space-y-2"
      onSubmit={(event) => {
        if (!window.confirm(dict.marketplace.detail.deleteConfirm)) {
          event.preventDefault();
        }
      }}
    >
      <SubmitBar locale={locale} productId={productId} />
      <Button type="submit" variant="destructive" size="sm" disabled={pending}>
        <Trash2 aria-hidden="true" />
        {dict.marketplace.detail.delete}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}

export function DeleteProductImageButton({
  locale,
  dict,
  productId,
  mediaId,
}: {
  locale: Locale;
  dict: Dictionary;
  productId: string;
  mediaId: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteProductImageAction,
    initialFormState,
  );
  return (
    <form action={formAction} className="space-y-2">
      <SubmitBar locale={locale} productId={productId} />
      <input type="hidden" name="mediaId" value={mediaId} />
      <Button type="submit" variant="ghost" size="sm" disabled={pending}>
        <Trash2 aria-hidden="true" />
        {dict.marketplace.detail.delete}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}

export function ProductInquiryForm({
  locale,
  dict,
  productId,
}: {
  locale: Locale;
  dict: Dictionary;
  productId: string;
}) {
  const [state, formAction, pending] = useActionState(
    sendProductInquiryAction,
    initialFormState,
  );
  const d = dict.marketplace.detail;
  return (
    <form action={formAction} className="space-y-4">
      <SubmitBar locale={locale} productId={productId} />
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert variant="success">{state.message}</Alert>
      ) : null}
      <Field label={d.contactTitle} htmlFor="product-inquiry">
        <Textarea
          id="product-inquiry"
          name="message"
          placeholder={d.contactPlaceholder}
          maxLength={MAX_PRODUCT_INQUIRY_LENGTH}
          rows={3}
          required
        />
      </Field>
      <Button type="submit" size="sm" disabled={pending}>
        <Send aria-hidden="true" />
        {pending ? d.contactSubmitting : d.contactSubmit}
      </Button>
    </form>
  );
}
