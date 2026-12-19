"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { UserCheck, UserPlus } from "lucide-react";
import { Button, buttonVariants, cn } from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { toggleFollowAction } from "@/modules/community/actions";

export function FollowButton({
  locale,
  dict,
  targetUserId,
  initialFollowing,
  signedIn,
  loginNext,
  className,
}: {
  locale: Locale;
  dict: Dictionary;
  targetUserId: string;
  initialFollowing: boolean;
  signedIn: boolean;
  loginNext: string;
  className?: string;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const t = dict.community.post;

  if (!signedIn) {
    return (
      <Link
        href={`/${locale}/login?next=${encodeURIComponent(loginNext)}`}
        className={cn(buttonVariants({ variant: "outline", size: "sm" }), className)}
      >
        <UserPlus aria-hidden="true" />
        {t.follow}
      </Link>
    );
  }

  function handleToggle() {
    const next = !following;
    setFollowing(next);
    setError(null);
    startTransition(async () => {
      const result = await toggleFollowAction(locale, targetUserId);
      if (result.ok) {
        setFollowing(result.following);
      } else {
        setFollowing(!next);
        setError(result.message);
      }
    });
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button
        type="button"
        variant={following ? "outline" : "default"}
        size="sm"
        onClick={handleToggle}
        disabled={pending}
        aria-pressed={following}
        className={className}
      >
        {following ? (
          <UserCheck aria-hidden="true" />
        ) : (
          <UserPlus aria-hidden="true" />
        )}
        {following ? t.following : t.follow}
      </Button>
      {error ? (
        <span role="alert" className="text-xs text-[var(--destructive)]">
          {error}
        </span>
      ) : null}
    </span>
  );
}
