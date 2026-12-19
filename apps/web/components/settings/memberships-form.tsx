"use client";

import { useActionState, useState } from "react";
import { BadgeCheck } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  cn,
} from "@midad/ui";
import {
  MEMBERSHIP_TYPES,
  type MembershipType,
} from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import { formatDate } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { updateMembershipsAction } from "@/modules/settings/actions";

export interface MembershipInfo {
  type: MembershipType;
  is_primary: boolean;
  verified_at: string | null;
}

export function MembershipsForm({
  locale,
  dict,
  memberships,
}: {
  locale: Locale;
  dict: Dictionary;
  memberships: MembershipInfo[];
}) {
  const [state, formAction, pending] = useActionState(
    updateMembershipsAction,
    initialFormState,
  );
  const verifiedTypes = memberships
    .filter((membership) => membership.verified_at)
    .map((membership) => membership.type);
  const [selected, setSelected] = useState<MembershipType[]>(
    memberships.map((membership) => membership.type),
  );
  const t = dict.settings.memberships;

  function toggle(type: MembershipType, checked: boolean) {
    setSelected((current) =>
      checked
        ? Array.from(new Set([...current, type]))
        : current.filter((item) => item !== type),
    );
  }

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="locale" value={locale} />

      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert variant="success">{state.message}</Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t.typesTitle}</CardTitle>
          <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.typesHint}
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {MEMBERSHIP_TYPES.map((type) => {
              const info = dict.memberships[type];
              const isVerified = verifiedTypes.includes(type);
              const checked = selected.includes(type);
              return (
                <label
                  key={type}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-4 transition-colors",
                    checked
                      ? "border-[var(--primary)] bg-[var(--accent-soft)]/50"
                      : "border-[var(--border)]",
                    isVerified ? "cursor-default opacity-90" : "cursor-pointer hover:bg-[var(--muted)]/50",
                  )}
                >
                  {isVerified ? (
                    <input type="hidden" name="membershipTypes" value={type} />
                  ) : null}
                  <Checkbox
                    name={isVerified ? undefined : "membershipTypes"}
                    value={type}
                    checked={checked}
                    disabled={isVerified}
                    onChange={(event) => toggle(type, event.target.checked)}
                    className="mt-1"
                  />
                  <span className="flex-1 space-y-1">
                    <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                      {info.label}
                      {isVerified ? (
                        <Badge variant="success">
                          <BadgeCheck className="size-3" aria-hidden="true" />
                          {dict.memberships.verified}
                        </Badge>
                      ) : null}
                    </span>
                    <span className="block text-xs leading-relaxed text-[var(--muted-foreground)]">
                      {info.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? dict.common.saving : t.submit}
            </Button>
          </div>
        </CardContent>
      </Card>

      {verifiedTypes.length > 0 ? (
        <Alert variant="success" title={t.verifiedTitle}>
          {t.verifiedBadge}{" "}
          {formatDate(
            memberships.find((membership) => membership.verified_at)
              ?.verified_at ?? "",
            locale,
          )}
        </Alert>
      ) : null}
    </form>
  );
}
