"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  MessageSquareHeart,
  Send,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Select,
  Textarea,
  buttonVariants,
  cn,
} from "@midad/ui";
import {
  CRITIQUE_AXES,
  CRITIQUE_FOCUSES,
  MAX_CRITIQUE_BODY_LENGTH,
  MAX_CRITIQUE_NOTE_LENGTH,
  type CritiqueAxis,
} from "@midad/shared";
import { formatDate, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import type { CritiqueRequestView, CritiqueView } from "@/lib/critique";
import { Avatar } from "@/components/ui/avatar";
import { ReportForm } from "@/components/community/report-form";
import { initialFormState } from "@/lib/validation";
import {
  addCritiqueAction,
  closeCritiqueRequestAction,
  createCritiqueRequestAction,
  deleteCritiqueAction,
  toggleCritiqueHelpfulAction,
} from "@/modules/critique/actions";

export function CritiqueSection({
  locale,
  dict,
  artworkId,
  isOwner,
  signedIn,
  viewer,
  loginNext,
  initialRequest,
  initialCritiques,
}: {
  locale: Locale;
  dict: Dictionary;
  artworkId: string;
  isOwner: boolean;
  signedIn: boolean;
  viewer: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  } | null;
  loginNext: string;
  initialRequest: CritiqueRequestView | null;
  initialCritiques: CritiqueView[];
}) {
  const router = useRouter();
  const t = dict.critique;
  const [critiques, setCritiques] = useState<CritiqueView[]>(initialCritiques);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [axis, setAxis] = useState<CritiqueAxis>(
    initialRequest && initialRequest.focus !== "overall"
      ? initialRequest.focus
      : "general",
  );
  const [closing, setClosing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [requestState, requestFormAction, requestPending] = useActionState(
    createCritiqueRequestAction,
    initialFormState,
  );

  useEffect(() => {
    if (requestState.status === "success") router.refresh();
  }, [requestState, router]);

  async function handleClose() {
    if (!initialRequest || closing) return;
    if (!window.confirm(t.closeConfirm)) return;
    setClosing(true);
    setError(null);
    const result = await closeCritiqueRequestAction(
      locale,
      initialRequest.id,
      artworkId,
    );
    setClosing(false);
    if (result.ok) {
      router.refresh();
    } else {
      setError(result.message);
    }
  }

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!initialRequest || submitting || body.trim().length === 0) return;

    setSubmitting(true);
    setError(null);
    const formData = new FormData();
    formData.set("locale", locale);
    formData.set("requestId", initialRequest.id);
    formData.set("artworkId", artworkId);
    formData.set("axis", axis);
    formData.set("body", body.trim());

    const result = await addCritiqueAction(formData);
    setSubmitting(false);

    if (result.ok) {
      setCritiques((current) => [...current, result.critique]);
      setBody("");
    } else {
      setError(result.message);
    }
  }

  async function handleDelete(critiqueId: string) {
    if (busyId) return;
    if (!window.confirm(t.deleteConfirm)) return;
    setBusyId(critiqueId);
    setError(null);
    const result = await deleteCritiqueAction(locale, critiqueId, artworkId);
    setBusyId(null);
    if (result.ok) {
      setCritiques((current) =>
        current.filter((item) => item.id !== critiqueId),
      );
    } else {
      setError(result.message);
    }
  }

  async function handleHelpful(critiqueId: string) {
    if (busyId) return;
    setBusyId(critiqueId);
    setError(null);
    const result = await toggleCritiqueHelpfulAction(locale, critiqueId);
    setBusyId(null);
    if (result.ok) {
      setCritiques((current) =>
        current.map((item) =>
          item.id === critiqueId ? { ...item, helpful: result.helpful } : item,
        ),
      );
    } else {
      setError(result.message);
    }
  }

  const focusLabels = t.focuses as Record<string, string>;
  const axisLabels = t.axes as Record<string, string>;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <MessageSquareHeart
              className="size-4 text-[var(--primary)]"
              aria-hidden="true"
            />
            {t.title}
          </CardTitle>
          {initialRequest ? (
            <Badge
              variant={initialRequest.status === "open" ? "success" : "secondary"}
            >
              {initialRequest.status === "open" ? t.openBadge : t.closedBadge}
            </Badge>
          ) : null}
        </div>
        <p className="text-sm text-[var(--muted-foreground)]">{t.subtitle}</p>
      </CardHeader>

      <CardContent className="space-y-5">
        {error ? <Alert variant="destructive">{error}</Alert> : null}

        {!initialRequest && isOwner ? (
          <form action={requestFormAction} className="space-y-4">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="artworkId" value={artworkId} />
            <div className="space-y-1">
              <p className="font-semibold">{t.requestTitle}</p>
              <p className="text-sm text-[var(--muted-foreground)]">
                {t.requestBody}
              </p>
            </div>
            {requestState.status === "error" && requestState.message ? (
              <Alert variant="destructive">{requestState.message}</Alert>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.focusLabel} htmlFor="critique-focus">
                <Select id="critique-focus" name="focus" defaultValue="overall" required>
                  {CRITIQUE_FOCUSES.map((focus) => (
                    <option key={focus} value={focus}>
                      {focusLabels[focus] ?? focus}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t.noteLabel} htmlFor="critique-note">
                <Textarea
                  id="critique-note"
                  name="note"
                  placeholder={t.notePlaceholder}
                  maxLength={MAX_CRITIQUE_NOTE_LENGTH}
                  rows={2}
                />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={requestPending}>
                {requestPending ? t.requesting : t.requestButton}
              </Button>
            </div>
          </form>
        ) : null}

        {!initialRequest && !isOwner ? (
          <p className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--muted)]/30 px-4 py-6 text-center text-sm text-[var(--muted-foreground)]">
            {t.noRequestVisitor}
          </p>
        ) : null}

        {initialRequest ? (
          <>
            <div className="space-y-2 rounded-xl bg-[var(--muted)]/50 p-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{t.focusLabel}:</span>
                <Badge variant="secondary">
                  {focusLabels[initialRequest.focus] ?? initialRequest.focus}
                </Badge>
                <time
                  dateTime={initialRequest.createdAt}
                  className="text-xs text-[var(--muted-foreground)]"
                >
                  {formatDate(initialRequest.createdAt, locale)}
                </time>
              </div>
              {initialRequest.note ? (
                <p className="whitespace-pre-line leading-7 text-[var(--muted-foreground)]">
                  {initialRequest.note}
                </p>
              ) : null}
              {isOwner ? (
                <p className="flex items-start gap-1.5 text-xs leading-relaxed text-[var(--muted-foreground)]">
                  <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  {t.ownerHint}
                </p>
              ) : null}
              {isOwner && initialRequest.status === "open" ? (
                <div className="flex justify-end pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleClose}
                    disabled={closing}
                  >
                    {t.closeRequest}
                  </Button>
                </div>
              ) : null}
            </div>

            {critiques.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--muted)]/30 px-4 py-8 text-center">
                <p className="font-semibold">{t.emptyTitle}</p>
                <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                  {t.emptyBody}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {critiques.map((critique) => {
                  const isOwn = viewer !== null && viewer.id === critique.userId;
                  return (
                    <li key={critique.id} className="flex gap-3 py-4 first:pt-0">
                      <Link href={`/${locale}/u/${critique.author.username}`}>
                        <Avatar
                          name={critique.author.displayName}
                          src={critique.author.avatarUrl}
                          size="sm"
                        />
                      </Link>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Link
                            href={`/${locale}/u/${critique.author.username}`}
                            className="text-sm font-semibold hover:underline"
                          >
                            {critique.author.displayName}
                          </Link>
                          <span
                            dir="ltr"
                            className="text-xs text-[var(--muted-foreground)]"
                          >
                            @{critique.author.username}
                          </span>
                          <Badge variant="outline">
                            {axisLabels[critique.axis] ?? critique.axis}
                          </Badge>
                          {critique.helpful ? (
                            <Badge variant="success">
                              <BadgeCheck className="size-3" aria-hidden="true" />
                              {t.helpfulBadge}
                            </Badge>
                          ) : null}
                          <time
                            dateTime={critique.createdAt}
                            className="text-xs text-[var(--muted-foreground)]"
                          >
                            {formatDate(critique.createdAt, locale)}
                          </time>
                        </div>
                        <p className="whitespace-pre-line break-words text-sm leading-7">
                          {critique.body}
                        </p>
                        <div className="flex flex-wrap items-center gap-1">
                          {isOwner ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleHelpful(critique.id)}
                              disabled={busyId === critique.id}
                            >
                              <BadgeCheck aria-hidden="true" />
                              {critique.helpful ? t.unmarkHelpful : t.markHelpful}
                            </Button>
                          ) : null}
                          {isOwn ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(critique.id)}
                              disabled={busyId === critique.id}
                              className="text-[var(--destructive)]"
                            >
                              <Trash2 aria-hidden="true" />
                              {t.delete}
                            </Button>
                          ) : signedIn ? (
                            <ReportForm
                              locale={locale}
                              dict={dict}
                              targetType="critique"
                              targetId={critique.id}
                            />
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {initialRequest.status === "open" && signedIn && viewer ? (
              <form
                onSubmit={handleAdd}
                className="space-y-3 border-t border-[var(--border)] pt-5"
              >
                <p className="font-semibold">{t.addTitle}</p>
                <div className="flex gap-3">
                  <Avatar
                    name={viewer.displayName}
                    src={viewer.avatarUrl}
                    size="sm"
                    className="mt-1"
                  />
                  <div className="min-w-0 flex-1 space-y-3">
                    <Field label={t.axisLabel} htmlFor="critique-axis">
                      <Select
                        id="critique-axis"
                        name="axis"
                        value={axis}
                        onChange={(event) =>
                          setAxis(event.target.value as CritiqueAxis)
                        }
                      >
                        {CRITIQUE_AXES.map((item) => (
                          <option key={item} value={item}>
                            {axisLabels[item] ?? item}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <label htmlFor="critique-body" className="sr-only">
                      {t.bodyPlaceholder}
                    </label>
                    <Textarea
                      id="critique-body"
                      name="body"
                      value={body}
                      onChange={(event) => setBody(event.target.value)}
                      placeholder={t.bodyPlaceholder}
                      maxLength={MAX_CRITIQUE_BODY_LENGTH}
                      rows={3}
                      required
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={submitting || body.trim().length === 0}
                  >
                    <Send aria-hidden="true" className="rtl:rotate-180" />
                    {submitting ? t.submitting : t.submit}
                  </Button>
                </div>
              </form>
            ) : initialRequest.status === "open" && !signedIn ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
                <p className="text-sm text-[var(--muted-foreground)]">
                  {t.loginPrompt}
                </p>
                <Link
                  href={`/${locale}/login?next=${encodeURIComponent(loginNext)}`}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                >
                  {t.loginCta}
                </Link>
              </div>
            ) : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
