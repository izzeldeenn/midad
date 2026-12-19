import { Alert, Card, CardContent, CardHeader, CardTitle } from "@midad/ui";

export function SetupNotice({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <Card className="mx-auto max-w-xl">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert variant="warning">{body}</Alert>
        <pre
          dir="ltr"
          className="overflow-x-auto rounded-xl bg-[var(--muted)] p-4 text-xs leading-relaxed text-[var(--foreground)]"
        >
{`cp .env.example apps/web/.env.local
# fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npm run dev`}
        </pre>
      </CardContent>
    </Card>
  );
}
