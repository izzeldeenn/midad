"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { Flag, ShieldCheck, X } from "lucide-react";
import { Alert, Button, Field, Select, Textarea } from "@midad/ui";
import {
  MAX_REPORT_DETAILS_LENGTH,
  REPORT_REASONS,
  type ReportTargetType,
} from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { reportContentAction } from "@/modules/community/actions";

export function ReportForm({
  locale,
  dict,
  targetType,
  targetId,
  className,
}: {
  locale: Locale;
  dict: Dictionary;
  targetType: ReportTargetType;
  targetId: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    reportContentAction,
    initialFormState,
  );
  const t = dict.community.report;
  const reasons = t.reasons as Record<string, string>;

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={className}
        onClick={() => setOpen(true)}
      >
        <Flag aria-hidden="true" />
        {t.button}
      </Button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label={t.close}
            className="absolute inset-0 bg-black/50"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.title}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xl sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold">{t.title}</h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t.close}
                onClick={() => setOpen(false)}
              >
                <X aria-hidden="true" />
              </Button>
            </div>

            {state.status === "success" ? (
              <div className="space-y-4">
                <Alert variant="success">{state.message ?? t.submitted}</Alert>
                <div className="flex justify-end">
                  <Button type="button" onClick={() => setOpen(false)}>
                    {t.close}
                  </Button>
                </div>
              </div>
            ) : (
              <form action={formAction} className="space-y-4">
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="targetType" value={targetType} />
                <input type="hidden" name="targetId" value={targetId} />

                {state.status === "error" && state.message ? (
                  <Alert variant="destructive">{state.message}</Alert>
                ) : null}

                <Field label={t.reason} htmlFor={`report-reason-${targetId}`}>
                  <Select
                    id={`report-reason-${targetId}`}
                    name="reason"
                    defaultValue="spam"
                    required
                  >
                    {REPORT_REASONS.map((reason) => (
                      <option key={reason} value={reason}>
                        {reasons[reason] ?? reason}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label={t.details} htmlFor={`report-details-${targetId}`}>
                  <Textarea
                    id={`report-details-${targetId}`}
                    name="details"
                    placeholder={t.detailsPlaceholder}
                    maxLength={MAX_REPORT_DETAILS_LENGTH}
                    rows={3}
                  />
                </Field>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(false)}
                  >
                    {t.cancel}
                  </Button>
                  <Button type="submit" disabled={pending}>
                    {pending ? t.submitting : t.submit}
                  </Button>
                </div>
                <Link
                  href={`/${locale}/safety`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted-foreground)] underline underline-offset-4 hover:text-[var(--foreground)]"
                >
                  <ShieldCheck className="size-3.5" aria-hidden="true" />
                  {t.policyLink}
                </Link>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
