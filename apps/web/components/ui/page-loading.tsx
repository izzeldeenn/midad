import type { ReactNode } from "react";
import { Card, Skeleton, cn } from "@midad/ui";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getRequestLocale } from "@/lib/i18n/request-locale";

export type LoadingKind =
  | "home"
  | "feed"
  | "list"
  | "grid"
  | "media-grid"
  | "detail"
  | "form"
  | "profile"
  | "search"
  | "settings"
  | "admin"
  | "auth";

const CONTAINERS: Record<LoadingKind, string> = {
  home: "max-w-[1280px] px-4 py-16 sm:px-6 lg:py-24",
  feed: "max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14",
  list: "max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14",
  grid: "max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:py-14",
  "media-grid": "max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:py-14",
  detail: "max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:py-14",
  form: "max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14",
  profile: "max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:py-14",
  search: "max-w-4xl space-y-8 px-4 py-10 sm:px-6 lg:py-14",
  settings: "w-full space-y-6",
  admin: "max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:py-14",
  auth: "w-full",
};

function Line({ className }: { className?: string }) {
  return <Skeleton className={cn("h-4 w-full rounded-md", className)} />;
}

function HeadingBlock({
  withBadge = false,
  withAction = false,
}: {
  withBadge?: boolean;
  withAction?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="w-full max-w-2xl space-y-3">
        {withBadge ? <Skeleton className="h-6 w-28 rounded-full" /> : null}
        <Skeleton className="h-9 w-3/5 rounded-lg" />
        <Line />
        <Line className="w-4/5" />
      </div>
      {withAction ? (
        <Skeleton className="h-10 w-32 rounded-full" />
      ) : null}
    </div>
  );
}

function Chips({ count = 5 }: { count?: number }) {
  return (
    <div className="flex flex-wrap gap-2">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-8 w-20 rounded-full" />
      ))}
    </div>
  );
}

function TextCardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <Card className="h-full">
      <div className="space-y-3 px-5 py-5">
        <div className="flex gap-2">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
        <Skeleton className="h-6 w-3/4 rounded-md" />
        <div className="space-y-2">
          {Array.from({ length: lines }, (_, index) => (
            <Line
              key={index}
              className={index === lines - 1 ? "w-2/3" : "w-full"}
            />
          ))}
        </div>
        <Skeleton className="h-3 w-1/3 rounded-md" />
      </div>
    </Card>
  );
}

function MediaCardSkeleton() {
  return (
    <Card className="h-full overflow-hidden">
      <Skeleton className="aspect-[4/3] w-full rounded-none" />
      <div className="space-y-3 px-5 py-4">
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-6 w-4/5 rounded-md" />
        <Line />
        <Line className="w-1/2" />
      </div>
    </Card>
  );
}

function CardGridSkeleton({
  count,
  withImage = false,
}: {
  count: number;
  withImage?: boolean;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, index) =>
        withImage ? (
          <MediaCardSkeleton key={index} />
        ) : (
          <TextCardSkeleton key={index} />
        ),
      )}
    </div>
  );
}

function PostCardSkeleton() {
  return (
    <Card>
      <div className="space-y-4 px-5 py-5">
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-32 rounded-md" />
            <Skeleton className="h-3 w-20 rounded-md" />
          </div>
        </div>
        <div className="space-y-2">
          <Line />
          <Line className="w-11/12" />
          <Line className="w-3/5" />
        </div>
        <Skeleton className="aspect-[16/9] w-full rounded-xl" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-16 rounded-full" />
          <Skeleton className="h-8 w-16 rounded-full" />
          <Skeleton className="h-8 w-16 rounded-full" />
        </div>
      </div>
    </Card>
  );
}

function HomeSkeleton() {
  return (
    <div className="space-y-12">
      <div className="space-y-4 py-8">
        <Skeleton className="h-7 w-40 rounded-full" />
        <Skeleton className="h-16 w-full max-w-2xl rounded-xl" />
        <Skeleton className="h-16 w-2/3 max-w-xl rounded-xl" />
        <Line className="max-w-xl" />
        <div className="flex flex-wrap gap-3 pt-2">
          <Skeleton className="h-12 w-40 rounded-full" />
          <Skeleton className="h-12 w-32 rounded-full" />
        </div>
      </div>
      <CardGridSkeleton count={6} />
    </div>
  );
}

function FeedSkeleton() {
  return (
    <>
      <HeadingBlock withAction />
      <Card>
        <div className="flex items-center gap-3 px-5 py-4">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <Skeleton className="h-10 flex-1 rounded-xl" />
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>
      </Card>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-8 w-20 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-10 flex-1 rounded-xl" />
      </div>
      <div className="space-y-5">
        <PostCardSkeleton />
        <PostCardSkeleton />
        <PostCardSkeleton />
      </div>
    </>
  );
}

function ListSkeleton() {
  return (
    <>
      <HeadingBlock />
      <div className="space-y-5">
        {Array.from({ length: 4 }, (_, index) => (
          <Card key={index}>
            <div className="flex gap-4 px-5 py-5">
              <Skeleton className="size-20 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-3">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-6 w-2/3 rounded-md" />
                <Line />
                <Line className="w-1/2" />
              </div>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

function GridSkeleton() {
  return (
    <>
      <HeadingBlock withBadge withAction />
      <Chips />
      <CardGridSkeleton count={6} />
    </>
  );
}

function MediaGridSkeleton() {
  return (
    <>
      <HeadingBlock withBadge withAction />
      <Chips />
      <CardGridSkeleton count={6} withImage />
    </>
  );
}

function DetailSkeleton() {
  return (
    <>
      <Skeleton className="h-4 w-28 rounded-md" />
      <div className="space-y-4">
        <Skeleton className="h-10 w-4/5 rounded-lg" />
        <div className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-full" />
          <Skeleton className="h-4 w-40 rounded-md" />
        </div>
      </div>
      <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
      <div className="space-y-3">
        <Line />
        <Line className="w-11/12" />
        <Line />
        <Line className="w-4/5" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => (
          <Card key={index}>
            <div className="space-y-3 px-5 py-5">
              <Skeleton className="h-5 w-32 rounded-md" />
              <Line />
              <Line className="w-3/4" />
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

function FormSkeleton() {
  return (
    <>
      <HeadingBlock withAction={false} />
      <Card>
        <div className="space-y-5 px-6 py-6">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="h-3.5 w-24 rounded-md" />
              <Skeleton
                className={cn(
                  "w-full rounded-xl",
                  index === 2 ? "h-28" : "h-10",
                )}
              />
            </div>
          ))}
          <div className="flex flex-wrap gap-3 pt-1">
            <Skeleton className="h-10 w-28 rounded-full" />
            <Skeleton className="h-10 w-24 rounded-full" />
          </div>
        </div>
      </Card>
    </>
  );
}

function ProfileSkeleton() {
  return (
    <>
      <Card className="overflow-hidden">
        <Skeleton className="h-36 w-full rounded-none" />
        <div className="px-6 pb-6">
          <div className="-mt-10 flex flex-wrap items-end gap-4">
            <Skeleton className="size-24 rounded-full ring-4 ring-[var(--card)]" />
            <div className="space-y-2 pb-2">
              <Skeleton className="h-7 w-48 rounded-md" />
              <Skeleton className="h-4 w-32 rounded-md" />
            </div>
          </div>
          <div className="mt-4 max-w-xl space-y-2">
            <Line />
            <Line className="w-4/5" />
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Skeleton className="h-9 w-28 rounded-full" />
            <Skeleton className="h-9 w-24 rounded-full" />
          </div>
        </div>
      </Card>
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <Card>
          <div className="space-y-4 px-6 py-6">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-6 w-36 rounded-md" />
              <Skeleton className="h-9 w-28 rounded-full" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="aspect-[4/3] rounded-xl" />
              ))}
            </div>
          </div>
        </Card>
        <div className="space-y-6">
          {Array.from({ length: 2 }, (_, index) => (
            <Card key={index}>
              <div className="space-y-3 px-5 py-5">
                <Skeleton className="h-5 w-32 rounded-md" />
                <Line />
                <Line className="w-3/4" />
                <Line className="w-1/2" />
              </div>
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}

function SearchSkeleton() {
  return (
    <>
      <HeadingBlock />
      <Skeleton className="h-11 w-full rounded-xl" />
      {Array.from({ length: 2 }, (_, section) => (
        <section key={section} className="space-y-4">
          <Skeleton className="h-6 w-40 rounded-md" />
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 2 }, (_, index) => (
              <TextCardSkeleton key={index} lines={2} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

function SettingsSkeleton() {
  return (
    <>
      <div className="space-y-2">
        <Skeleton className="h-6 w-40 rounded-md" />
        <Line className="w-64" />
      </div>
      <Card>
        <div className="grid gap-5 px-6 py-6 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className={cn("space-y-2", index === 5 && "sm:col-span-2")}
            >
              <Skeleton className="h-3.5 w-24 rounded-md" />
              <Skeleton
                className={cn(
                  "w-full rounded-xl",
                  index === 5 ? "h-24" : "h-10",
                )}
              />
            </div>
          ))}
          <div className="sm:col-span-2">
            <Skeleton className="h-10 w-28 rounded-full" />
          </div>
        </div>
      </Card>
      <Card>
        <div className="space-y-3 px-6 py-6">
          <Skeleton className="h-5 w-36 rounded-md" />
          <Line />
          <Line className="w-2/3" />
        </div>
      </Card>
    </>
  );
}

function AdminSkeleton() {
  return (
    <>
      <HeadingBlock withBadge />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Card key={index}>
            <div className="space-y-2 px-5 py-5">
              <Skeleton className="h-4 w-20 rounded-md" />
              <Skeleton className="h-8 w-16 rounded-md" />
            </div>
          </Card>
        ))}
      </div>
      <Card>
        <div className="divide-y divide-[var(--border)]">
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <div className="flex flex-1 items-center gap-3">
                <Skeleton className="size-9 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-40 rounded-md" />
                  <Skeleton className="h-3 w-24 rounded-md" />
                </div>
              </div>
              <Skeleton className="h-8 w-24 rounded-full" />
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}

function AuthSkeleton() {
  return (
    <Card>
      <div className="space-y-5 px-6 py-8">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48 rounded-md" />
          <Line className="w-64" />
        </div>
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-3.5 w-24 rounded-md" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
        ))}
        <Skeleton className="h-11 w-full rounded-full" />
        <Skeleton className="mx-auto h-4 w-40 rounded-md" />
      </div>
    </Card>
  );
}

function renderSkeleton(kind: LoadingKind): ReactNode {
  switch (kind) {
    case "home":
      return <HomeSkeleton />;
    case "feed":
      return <FeedSkeleton />;
    case "list":
      return <ListSkeleton />;
    case "grid":
      return <GridSkeleton />;
    case "media-grid":
      return <MediaGridSkeleton />;
    case "detail":
      return <DetailSkeleton />;
    case "form":
      return <FormSkeleton />;
    case "profile":
      return <ProfileSkeleton />;
    case "search":
      return <SearchSkeleton />;
    case "settings":
      return <SettingsSkeleton />;
    case "admin":
      return <AdminSkeleton />;
    case "auth":
      return <AuthSkeleton />;
  }
}

/**
 * Route-level loading screen shared by every `loading.tsx`.
 * Announces the localized loading state to assistive tech while the
 * decorative skeleton blocks fade in with the incoming page.
 */
export async function PageLoading({
  kind = "list",
}: {
  kind?: LoadingKind;
}) {
  const locale = await getRequestLocale();
  const dict = await getDictionary(locale);

  return (
    <div
      aria-busy="true"
      className={cn("mx-auto w-full", CONTAINERS[kind])}
    >
      <p role="status" aria-live="polite" className="sr-only">
        {dict.common.loading}
      </p>
      {renderSkeleton(kind)}
    </div>
  );
}
