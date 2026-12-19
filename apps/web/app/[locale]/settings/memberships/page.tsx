import { notFound, redirect } from "next/navigation";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@midad/ui";
import type { MembershipType } from "@midad/shared";
import { isLocale, formatDate, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { getAcademicTree } from "@/lib/academic";
import { MembershipsForm } from "@/components/settings/memberships-form";
import { VerificationForm } from "@/components/settings/verification-form";

export default async function MembershipsSettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;

  const [dict, session] = await Promise.all([
    getDictionary(locale),
    getSession(),
  ]);

  if (!session.configured || !session.supabase) return null;
  if (!session.user) {
    redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/settings/memberships`)}`);
  }
  if (!session.profile) return null;

  const [tree, membershipsRes, requestsRes] = await Promise.all([
    getAcademicTree(session.supabase),
    session.supabase
      .from("memberships")
      .select("type, is_primary, verified_at")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: true }),
    session.supabase
      .from("verification_requests")
      .select("id, status, created_at, review_note")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false })
      .limit(1),
  ]);

  const memberships = (
    (membershipsRes.data ?? []) as Array<{
      type: MembershipType;
      is_primary: boolean;
      verified_at: string | null;
    }>
  );

  const latestRequest = (
    (requestsRes.data ?? []) as Array<{
      id: string;
      status: "pending" | "approved" | "rejected";
      created_at: string;
      review_note: string | null;
    }>
  )[0];

  const verifiedStudent = memberships.find(
    (membership) => membership.type === "student" && membership.verified_at,
  );
  const pending = latestRequest?.status === "pending";
  const t = dict.settings.memberships;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">{t.title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.subtitle}
        </p>
      </div>

      <MembershipsForm locale={locale} dict={dict} memberships={memberships} />

      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-bold">{t.verifiedTitle}</h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.studentLead}
          </p>
        </div>

        {verifiedStudent ? (
          <Card className="border-[var(--success-border)]">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                {t.verifiedBadge}
                <Badge variant="success">
                  {formatDate(verifiedStudent.verified_at ?? "", locale)}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Alert variant="success">{t.noVerificationNeeded}</Alert>
            </CardContent>
          </Card>
        ) : pending ? (
          <Card className="border-[var(--warning-border)]">
            <CardHeader>
              <CardTitle>{t.verificationTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Alert variant="warning">{t.alreadyPending}</Alert>
              {latestRequest?.review_note ? (
                <p className="text-sm text-[var(--muted-foreground)]">
                  {t.lastRequestNote}: {latestRequest.review_note}
                </p>
              ) : null}
            </CardContent>
          </Card>
        ) : (
          <VerificationForm
            locale={locale}
            dict={dict}
            tree={tree}
            initialProfile={{
              university_id: session.profile.university_id,
              faculty_id: session.profile.faculty_id,
              department_id: session.profile.department_id,
              academic_year: session.profile.academic_year,
            }}
          />
        )}
      </div>
    </div>
  );
}
