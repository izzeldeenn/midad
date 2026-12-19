"use client";

import { useState } from "react";
import { Heart, Trash2 } from "lucide-react";
import { Alert, Button, cn } from "@midad/ui";
import { formatNumber, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import {
  toggleChallengeVoteAction,
  withdrawChallengeSubmissionAction,
} from "@/modules/challenges/actions";

export function VoteButton({
  locale,
  dict,
  submissionId,
  initialVoted,
  initialCount,
}: {
  locale: Locale;
  dict: Dictionary;
  submissionId: string;
  initialVoted: boolean;
  initialCount: number;
}) {
  const [voted, setVoted] = useState(initialVoted);
  const [count, setCount] = useState(initialCount);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const t = dict.challenges.detail;

  async function handleToggle() {
    if (pending) return;
    const previousVoted = voted;
    const previousCount = count;
    setVoted(!previousVoted);
    setCount((current) => (previousVoted ? Math.max(0, current - 1) : current + 1));
    setError(null);
    setPending(true);

    const result = await toggleChallengeVoteAction(locale, submissionId);
    setPending(false);

    if (result.ok) {
      setVoted(result.voted);
      setCount(result.voteCount);
    } else {
      setVoted(previousVoted);
      setCount(previousCount);
      setError(result.message);
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant={voted ? "default" : "outline"}
        size="sm"
        onClick={handleToggle}
        disabled={pending}
        aria-pressed={voted}
      >
        <Heart
          aria-hidden="true"
          className={cn(voted && "fill-current")}
        />
        {voted ? t.votedButton : t.voteButton} ·{" "}
        {formatNumber(count, locale)} {t.votesLabel}
      </Button>
      {error ? <Alert variant="destructive">{error}</Alert> : null}
    </div>
  );
}

export function WithdrawButton({
  locale,
  dict,
  submissionId,
  challengeId,
}: {
  locale: Locale;
  dict: Dictionary;
  submissionId: string;
  challengeId: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const t = dict.challenges.detail;

  async function handleWithdraw() {
    if (pending) return;
    if (!window.confirm(t.withdrawConfirm)) return;
    setError(null);
    setPending(true);
    const result = await withdrawChallengeSubmissionAction(
      locale,
      submissionId,
      challengeId,
    );
    setPending(false);
    if (!result.ok) setError(result.message);
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleWithdraw}
        disabled={pending}
        className="text-[var(--destructive)]"
      >
        <Trash2 aria-hidden="true" />
        {t.withdrawButton}
      </Button>
      {error ? <Alert variant="destructive">{error}</Alert> : null}
    </div>
  );
}
