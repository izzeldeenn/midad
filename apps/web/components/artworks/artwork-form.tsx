"use client";

import { useActionState, useRef, useState, type ChangeEvent } from "react";
import { ImagePlus, Trash2, Undo2 } from "lucide-react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Select,
  Textarea,
  cn,
} from "@midad/ui";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_ARTWORK_IMAGES,
  type PrivacyLevel,
} from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import type { ArtworkCategoryInfo } from "@/lib/artworks";
import { initialFormState } from "@/lib/validation";
import {
  createArtworkAction,
  updateArtworkAction,
} from "@/modules/artworks/actions";

export interface ExistingArtworkMedia {
  id: string;
  url: string | null;
}

export interface ArtworkFormValues {
  id: string;
  title: string;
  description: string | null;
  categoryId: string | null;
  year: number | null;
  materials: string | null;
  visibility: PrivacyLevel;
  tags: string[];
}

export function ArtworkForm({
  locale,
  dict,
  categories,
  mode,
  artwork,
  existingMedia = [],
}: {
  locale: Locale;
  dict: Dictionary;
  categories: ArtworkCategoryInfo[];
  mode: "create" | "edit";
  artwork?: ArtworkFormValues;
  existingMedia?: ExistingArtworkMedia[];
}) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createArtworkAction : updateArtworkAction,
    initialFormState,
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<PrivacyLevel>(
    artwork?.visibility ?? "public",
  );
  const t = dict.artworks.form;
  const v = dict.artworks.visibility;

  const keptCount = existingMedia.length - removedIds.size;
  const totalCount = keptCount + selectedFiles.length;

  function toggleRemoved(id: string) {
    setRemovedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleFilesChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    setSelectedFiles(files.map((file) => file.name));
  }

  const accept = ALLOWED_IMAGE_MIME_TYPES.join(",");

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="locale" value={locale} />
      {artwork ? <input type="hidden" name="artworkId" value={artwork.id} /> : null}
      {Array.from(removedIds).map((id) => (
        <input key={id} type="hidden" name="removeMediaIds" value={id} />
      ))}

      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert variant="success">{state.message}</Alert>
      ) : null}

      {mode === "edit" && existingMedia.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{t.existingImages}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {existingMedia.map((item) => {
              const willRemove = removedIds.has(item.id);
              return (
                <div
                  key={item.id}
                  className={cn(
                    "group relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--muted)]/40",
                    willRemove && "opacity-50",
                  )}
                >
                  <div className="flex aspect-[4/3] items-center justify-center">
                    {item.url ? (
                      <img
                        decoding="async"
                        loading="lazy"
                        src={item.url}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <ImagePlus
                        className="size-6 text-[var(--muted-foreground)]"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  {willRemove ? (
                    <span className="absolute start-2 top-2 rounded-full bg-[var(--destructive)] px-2 py-0.5 text-[0.68rem] font-semibold text-[var(--destructive-foreground)]">
                      {t.willRemove}
                    </span>
                  ) : null}
                  <div className="border-t border-[var(--border)] p-2">
                    <Button
                      type="button"
                      variant={willRemove ? "outline" : "ghost"}
                      size="sm"
                      className="w-full"
                      onClick={() => toggleRemoved(item.id)}
                    >
                      {willRemove ? (
                        <Undo2 aria-hidden="true" />
                      ) : (
                        <Trash2 aria-hidden="true" />
                      )}
                      {willRemove ? t.undoRemove : t.removeImage}
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{mode === "create" ? t.createTitle : t.editTitle}</CardTitle>
          <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
            {mode === "create" ? t.createSubtitle : t.editSubtitle}
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <Field label={t.title} htmlFor="artwork-title">
            <Input
              id="artwork-title"
              name="title"
              defaultValue={artwork?.title ?? ""}
              placeholder={t.titlePlaceholder}
              maxLength={140}
              required
            />
          </Field>

          <Field label={t.description} htmlFor="artwork-description">
            <Textarea
              id="artwork-description"
              name="description"
              defaultValue={artwork?.description ?? ""}
              placeholder={t.descriptionPlaceholder}
              maxLength={3000}
              rows={5}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t.category} htmlFor="artwork-category">
              <Select
                id="artwork-category"
                name="categoryId"
                defaultValue={artwork?.categoryId ?? ""}
                required
              >
                <option value="" disabled>
                  {t.categoryPlaceholder}
                </option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {locale === "ar" ? category.name_ar : category.name_en}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.year} htmlFor="artwork-year">
              <Input
                id="artwork-year"
                name="year"
                type="number"
                inputMode="numeric"
                min={1000}
                max={2100}
                defaultValue={artwork?.year ?? ""}
                placeholder={t.yearPlaceholder}
              />
            </Field>
          </div>

          <Field label={t.materials} htmlFor="artwork-materials" hint={t.materialsHint}>
            <Input
              id="artwork-materials"
              name="materials"
              defaultValue={artwork?.materials ?? ""}
              placeholder={t.materialsPlaceholder}
              maxLength={160}
            />
          </Field>

          <Field label={t.tags} htmlFor="artwork-tags" hint={t.tagsHint}>
            <Input
              id="artwork-tags"
              name="tags"
              defaultValue={artwork?.tags.join(", ") ?? ""}
              placeholder={t.tagsPlaceholder}
            />
          </Field>

          <Field
            label={t.visibility}
            htmlFor="artwork-visibility"
            hint={t.visibilityHint}
          >
            <Select
              id="artwork-visibility"
              name="visibility"
              value={visibility}
              onChange={(event) =>
                setVisibility(event.target.value as PrivacyLevel)
              }
            >
              <option value="public">{v.public}</option>
              <option value="unlisted">{v.unlisted}</option>
              <option value="private">{v.private}</option>
            </Select>
            <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
              {visibility === "public"
                ? v.publicHint
                : visibility === "unlisted"
                  ? v.unlistedHint
                  : v.privateHint}
            </p>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.images}</CardTitle>
          <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.imagesHint}
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {totalCount >= MAX_ARTWORK_IMAGES ? (
            <Alert variant="warning">{dict.errors.artwork_images_max}</Alert>
          ) : null}
          <Field label={t.images} htmlFor="artwork-images" hint={t.fileTypesHint}>
            <Input
              ref={fileInputRef}
              id="artwork-images"
              type="file"
              name="images"
              accept={accept}
              multiple
              onChange={handleFilesChange}
              required={mode === "create"}
              className="h-auto cursor-pointer py-2 text-xs file:me-3 file:rounded-md file:border-0 file:bg-[var(--muted)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--foreground)]"
            />
          </Field>
          {selectedFiles.length > 0 ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)]/30 p-3">
              <p className="text-xs font-semibold">
                {t.imagesSelected} ({totalCount}/{MAX_ARTWORK_IMAGES})
              </p>
              <ul className="mt-2 space-y-1 text-xs text-[var(--muted-foreground)]">
                {selectedFiles.map((name, index) => (
                  <li key={`${name}-${index}`} className="truncate" dir="auto">
                    {name}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="submit" size="lg" disabled={pending}>
          {pending
            ? t.submitting
            : mode === "create"
              ? t.submitCreate
              : t.submitEdit}
        </Button>
      </div>
    </form>
  );
}
