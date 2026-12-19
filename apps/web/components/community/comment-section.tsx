"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { MessageCircle, Send, Trash2 } from "lucide-react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Textarea,
  buttonVariants,
  cn,
} from "@midad/ui";
import { MAX_COMMENT_LENGTH } from "@midad/shared";
import { formatDate, formatNumber, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import type { CommentView } from "@/lib/community";
import { Avatar } from "@/components/ui/avatar";
import { ReportForm } from "@/components/community/report-form";
import {
  deleteCommentAction,
  submitCommentAction,
} from "@/modules/community/actions";

export function CommentSection({
  locale,
  dict,
  postId,
  initialComments,
  signedIn,
  viewer,
  loginNext,
}: {
  locale: Locale;
  dict: Dictionary;
  postId: string;
  initialComments: CommentView[];
  signedIn: boolean;
  viewer: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  } | null;
  loginNext: string;
}) {
  const t = dict.community.post;
  const [comments, setComments] = useState<CommentView[]>(initialComments);
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = body.trim();
    if (trimmed.length === 0 || submitting) return;

    setSubmitting(true);
    setError(null);

    const formData = new FormData();
    formData.set("locale", locale);
    formData.set("postId", postId);
    formData.set("body", trimmed);

    const result = await submitCommentAction(formData);
    setSubmitting(false);

    if (result.ok) {
      setComments((current) => [...current, result.comment]);
      setBody("");
    } else {
      setError(result.message);
    }
  }

  async function handleDelete(commentId: string) {
    if (deletingId) return;
    if (!window.confirm(t.commentDeleteConfirm)) return;

    setDeletingId(commentId);
    setError(null);
    const result = await deleteCommentAction(locale, commentId, postId);
    setDeletingId(null);

    if (result.ok) {
      setComments((current) =>
        current.filter((comment) => comment.id !== commentId),
      );
    } else {
      setError(result.message);
    }
  }

  return (
    <Card id="comments">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <MessageCircle className="size-4 text-[var(--primary)]" aria-hidden="true" />
          {t.comments} ({formatNumber(comments.length, locale)})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {error ? <Alert variant="destructive">{error}</Alert> : null}

        {comments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--muted)]/30 px-4 py-8 text-center text-sm text-[var(--muted-foreground)]">
            {t.commentsEmpty}
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {comments.map((comment) => {
              const isOwn = viewer !== null && viewer.id === comment.userId;
              return (
                <li key={comment.id} className="flex gap-3 py-4 first:pt-0">
                  <Link href={`/${locale}/u/${comment.author.username}`}>
                    <Avatar
                      name={comment.author.displayName}
                      src={comment.author.avatarUrl}
                      size="sm"
                    />
                  </Link>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Link
                        href={`/${locale}/u/${comment.author.username}`}
                        className="text-sm font-semibold hover:underline"
                      >
                        {comment.author.displayName}
                      </Link>
                      <span
                        dir="ltr"
                        className="text-xs text-[var(--muted-foreground)]"
                      >
                        @{comment.author.username}
                      </span>
                      <time
                        dateTime={comment.createdAt}
                        className="text-xs text-[var(--muted-foreground)]"
                      >
                        {formatDate(comment.createdAt, locale)}
                      </time>
                    </div>
                    <p className="whitespace-pre-line break-words text-sm leading-7">
                      {comment.body}
                    </p>
                    <div className="flex flex-wrap items-center gap-1">
                      {isOwn ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(comment.id)}
                          disabled={deletingId === comment.id}
                          className="text-[var(--destructive)]"
                        >
                          <Trash2 aria-hidden="true" />
                          {t.commentDelete}
                        </Button>
                      ) : signedIn ? (
                        <ReportForm
                          locale={locale}
                          dict={dict}
                          targetType="comment"
                          targetId={comment.id}
                        />
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {signedIn && viewer ? (
          <form onSubmit={handleSubmit} className="space-y-3 border-t border-[var(--border)] pt-5">
            <label htmlFor="comment-body" className="sr-only">
              {t.commentPlaceholder}
            </label>
            <div className="flex gap-3">
              <Avatar
                name={viewer.displayName}
                src={viewer.avatarUrl}
                size="sm"
                className="mt-1"
              />
              <Textarea
                id="comment-body"
                name="body"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder={t.commentPlaceholder}
                maxLength={MAX_COMMENT_LENGTH}
                rows={3}
                required
              />
            </div>
            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={submitting || body.trim().length === 0}
              >
                <Send aria-hidden="true" className="rtl:rotate-180" />
                {submitting ? t.commentSubmitting : t.commentSubmit}
              </Button>
            </div>
          </form>
        ) : !signedIn ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
            <p className="text-sm text-[var(--muted-foreground)]">
              {t.commentLoginPrompt}
            </p>
            <Link
              href={`/${locale}/login?next=${encodeURIComponent(loginNext)}`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              {t.commentLoginCta}
            </Link>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
