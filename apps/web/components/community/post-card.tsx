import Link from "next/link";
import { Image as ImageIcon, Palette } from "lucide-react";
import { Badge, Card, CardContent, cn } from "@midad/ui";
import { formatDate, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import type { CommunityPostView } from "@/lib/community";
import { Avatar } from "@/components/ui/avatar";
import { FollowButton } from "@/components/community/follow-button";
import { PostActions } from "@/components/community/post-actions";
import { PostVideoEmbed } from "@/components/community/post-video-embed";

export function PostCard({
  locale,
  dict,
  post,
  signedIn,
  refreshOnBookmarkChange = false,
}: {
  locale: Locale;
  dict: Dictionary;
  post: CommunityPostView;
  signedIn: boolean;
  refreshOnBookmarkChange?: boolean;
}) {
  const t = dict.community.post;
  const categoryName =
    locale === "ar"
      ? (post.categoryNameAr ?? post.categorySlug)
      : (post.categoryNameEn ?? post.categorySlug);
  const sharePath = `/${locale}/feed/${post.id}`;

  return (
    <Card className="overflow-hidden">
      <CardContent className="space-y-4 px-5 pt-5 sm:px-6 sm:pt-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link href={`/${locale}/u/${post.author.username}`}>
              <Avatar
                name={post.author.displayName}
                src={post.author.avatarUrl}
                size="md"
              />
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/${locale}/u/${post.author.username}`}
                  className="truncate font-semibold hover:underline"
                >
                  {post.author.displayName}
                </Link>
                {post.isOwner && post.visibility !== "public" ? (
                  <Badge variant="warning">
                    {dict.artworks.visibility[post.visibility]}
                  </Badge>
                ) : null}
                {categoryName ? (
                  <Badge variant="secondary">{categoryName}</Badge>
                ) : null}
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
                <span dir="ltr">@{post.author.username}</span>
                <span aria-hidden="true">·</span>
                <time dateTime={post.createdAt} className="hover:underline">
                  <Link href={sharePath}>{formatDate(post.createdAt, locale)}</Link>
                </time>
              </p>
            </div>
          </div>

          {!post.isOwner ? (
            <FollowButton
              locale={locale}
              dict={dict}
              targetUserId={post.userId}
              initialFollowing={post.viewerFollowsAuthor}
              signedIn={signedIn}
              loginNext={sharePath}
            />
          ) : (
            <Link
              href={sharePath}
              className="text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              {t.openPost}
            </Link>
          )}
        </div>

        {post.body ? (
          <p className="whitespace-pre-line break-words text-[15px] leading-8">
            {post.body}
          </p>
        ) : null}

        {post.videoUrl ? (
          <PostVideoEmbed
            url={post.videoUrl}
            labels={{
              videoLabel: t.videoLabel,
              videoPlay: t.videoPlay,
              videoProviderYoutube: t.videoProviderYoutube,
              videoProviderVimeo: t.videoProviderVimeo,
              videoWatchOnYoutube: t.videoWatchOnYoutube,
              videoWatchOnVimeo: t.videoWatchOnVimeo,
            }}
          />
        ) : null}

        {post.media.length > 0 ? (
          <div
            className={cn(
              "grid gap-2 overflow-hidden rounded-xl",
              post.media.length === 1
                ? "grid-cols-1"
                : post.media.length === 2
                  ? "grid-cols-2"
                  : "grid-cols-2 sm:grid-cols-3",
            )}
          >
            {post.media.map((item, index) => (
              <div
                key={item.id}
                className={cn(
                  "relative overflow-hidden rounded-lg bg-[var(--muted)]",
                  post.media.length === 1 ? "aspect-[4/3]" : "aspect-square",
                )}
              >
                {item.url ? (
                  <img
                    decoding="async"
                    src={item.url}
                    alt={`${t.imageLabel} ${index + 1}`}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                ) : (
                  <span className="flex size-full items-center justify-center text-[var(--muted-foreground)]">
                    <ImageIcon className="size-6" aria-hidden="true" />
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : null}

        {post.artwork ? (
          <Link
            href={`/${locale}/artworks/${post.artwork.id}`}
            className="flex items-center gap-3 rounded-xl border border-[var(--border)] p-3 transition-colors hover:bg-[var(--muted)]/50"
          >
            <span className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--muted)]">
              {post.artwork.coverUrl ? (
                <img
                  decoding="async"
                  src={post.artwork.coverUrl}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover"
                />
              ) : (
                <Palette
                  className="size-5 text-[var(--muted-foreground)]"
                  aria-hidden="true"
                />
              )}
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-medium text-[var(--muted-foreground)]">
                {t.linkedArtwork}
              </span>
              <span className="block truncate text-sm font-semibold">
                {post.artwork.title}
              </span>
            </span>
          </Link>
        ) : null}

        <PostActions
          locale={locale}
          dict={dict}
          postId={post.id}
          isOwner={post.isOwner}
          signedIn={signedIn}
          initialReacted={post.viewerReacted}
          initialReactionCount={post.reactionCount}
          initialBookmarked={post.viewerBookmarked}
          commentCount={post.commentCount}
          sharePath={sharePath}
          refreshOnBookmarkChange={refreshOnBookmarkChange}
        />
      </CardContent>
    </Card>
  );
}
