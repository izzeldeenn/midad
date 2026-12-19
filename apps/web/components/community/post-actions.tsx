"use client";

import { useTransition, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  Heart,
  MessageCircle,
  Pencil,
} from "lucide-react";
import { Button, buttonVariants, cn } from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { DeletePostButton } from "@/components/community/delete-post-button";
import { ReportForm } from "@/components/community/report-form";
import {
  togglePostBookmarkAction,
  togglePostReactionAction,
} from "@/modules/community/actions";

export function PostActions({
  locale,
  dict,
  postId,
  isOwner,
  signedIn,
  initialReacted,
  initialReactionCount,
  initialBookmarked,
  commentCount,
  sharePath,
  refreshOnBookmarkChange = false,
}: {
  locale: Locale;
  dict: Dictionary;
  postId: string;
  isOwner: boolean;
  signedIn: boolean;
  initialReacted: boolean;
  initialReactionCount: number;
  initialBookmarked: boolean;
  commentCount: number;
  sharePath: string;
  refreshOnBookmarkChange?: boolean;
}) {
  const router = useRouter();
  const t = dict.community.post;
  const [reacted, setReacted] = useState(initialReacted);
  const [reactionCount, setReactionCount] = useState(initialReactionCount);
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [error, setError] = useState<string | null>(null);
  const [reactionPending, startReaction] = useTransition();
  const [bookmarkPending, startBookmark] = useTransition();
  const loginHref = `/${locale}/login?next=${encodeURIComponent(sharePath)}`;

  function handleReaction() {
    const next = !reacted;
    setReacted(next);
    setReactionCount((current) => Math.max(0, current + (next ? 1 : -1)));
    setError(null);
    startReaction(async () => {
      const result = await togglePostReactionAction(locale, postId);
      if (result.ok) {
        setReacted(result.reacted);
        setReactionCount(result.count);
      } else {
        setReacted(!next);
        setReactionCount((current) => Math.max(0, current + (next ? -1 : 1)));
        setError(result.message);
      }
    });
  }

  function handleBookmark() {
    const next = !bookmarked;
    setBookmarked(next);
    setError(null);
    startBookmark(async () => {
      const result = await togglePostBookmarkAction(locale, postId);
      if (result.ok) {
        setBookmarked(result.bookmarked);
        if (refreshOnBookmarkChange) router.refresh();
      } else {
        setBookmarked(!next);
        setError(result.message);
      }
    });
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1 border-t border-[var(--border)] pt-3">
        {signedIn ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleReaction}
            disabled={reactionPending}
            aria-pressed={reacted}
            className={cn(
              "gap-1.5",
              reacted && "text-[var(--primary)] hover:text-[var(--primary)]",
            )}
          >
            <Heart
              aria-hidden="true"
              className={cn(reacted && "fill-current")}
            />
            <span>{t.like}</span>
            <span className="tabular-nums">{reactionCount}</span>
          </Button>
        ) : (
          <Link
            href={loginHref}
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5")}
          >
            <Heart aria-hidden="true" />
            <span>{t.like}</span>
            <span className="tabular-nums">{reactionCount}</span>
          </Link>
        )}

        <Link
          href={`${sharePath}#comments`}
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5")}
        >
          <MessageCircle aria-hidden="true" />
          <span>{t.comment}</span>
          <span className="tabular-nums">{commentCount}</span>
        </Link>

        {signedIn ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleBookmark}
            disabled={bookmarkPending}
            aria-pressed={bookmarked}
            className={cn(
              "gap-1.5",
              bookmarked && "text-[var(--primary)] hover:text-[var(--primary)]",
            )}
          >
            <Bookmark
              aria-hidden="true"
              className={cn(bookmarked && "fill-current")}
            />
            {bookmarked ? t.bookmarked : t.bookmark}
          </Button>
        ) : (
          <Link
            href={loginHref}
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5")}
          >
            <Bookmark aria-hidden="true" />
            {t.bookmark}
          </Link>
        )}

        <CopyLinkButton
          path={sharePath}
          label={t.share}
          copiedLabel={t.copied}
          variant="ghost"
        />

        {isOwner ? (
          <span className="ms-auto inline-flex items-center gap-1">
            <Link
              href={`/${locale}/feed/${postId}/edit`}
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5")}
            >
              <Pencil aria-hidden="true" />
              {t.editPost}
            </Link>
            <DeletePostButton locale={locale} dict={dict} postId={postId} />
          </span>
        ) : signedIn ? (
          <span className="ms-auto">
            <ReportForm
              locale={locale}
              dict={dict}
              targetType="post"
              targetId={postId}
            />
          </span>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-xs text-[var(--destructive)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
