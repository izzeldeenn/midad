"use client";

import { useActionState, type ReactNode } from "react";
import { Alert, Button, type ButtonProps } from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import type { FormState } from "@/lib/validation";

export function StateForm({
  action,
  locale,
  submitLabel,
  submittingLabel,
  children,
  className,
  confirmMessage,
  buttonVariant = "default",
  buttonSize = "md",
  submitClassName,
  hideSubmit = false,
  submitAriaLabel,
}: {
  action: (prevState: FormState, formData: FormData) => Promise<FormState>;
  locale: Locale;
  submitLabel: string;
  submittingLabel: string;
  children?: ReactNode;
  className?: string;
  confirmMessage?: string;
  buttonVariant?: ButtonProps["variant"];
  buttonSize?: ButtonProps["size"];
  submitClassName?: string;
  hideSubmit?: boolean;
  submitAriaLabel?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {
    status: "idle",
  });

  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(event) => {
        if (confirmMessage && !window.confirm(confirmMessage)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      {state.status === "error" && state.message ? (
        <Alert variant="destructive" className="mb-3">
          {state.message}
        </Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert variant="success" className="mb-3">
          {state.message}
        </Alert>
      ) : null}
      {children}
      {hideSubmit ? null : (
        <Button
          type="submit"
          variant={buttonVariant}
          size={buttonSize}
          disabled={pending}
          className={submitClassName}
          aria-label={submitAriaLabel}
        >
          {pending ? submittingLabel : submitLabel}
        </Button>
      )}
    </form>
  );
}
