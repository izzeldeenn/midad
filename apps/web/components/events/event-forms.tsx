"use client";

import { useActionState } from "react";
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
} from "@midad/ui";
import {
  MAX_EVENT_DESCRIPTION_LENGTH,
  MAX_EVENT_IMAGES,
  MAX_EVENT_LOCATION_LENGTH,
  MAX_EVENT_TITLE_LENGTH,
} from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import {
  cancelEventRegistrationAction,
  createEventAction,
  deleteEventAction,
  deleteEventMediaAction,
  registerForEventAction,
  updateEventAction,
  uploadEventMediaAction,
} from "@/modules/events/actions";

export interface EventUniversityOption {
  id: string;
  nameAr: string;
  nameEn: string;
}

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function EventForm({
  locale,
  dict,
  universities,
  mode,
  event,
}: {
  locale: Locale;
  dict: Dictionary;
  universities: EventUniversityOption[];
  mode: "create" | "edit";
  event?: {
    id: string;
    title: string;
    description: string;
    location: string;
    startsAt: string;
    endsAt: string | null;
    capacity: number | null;
    universityId: string | null;
    status: string;
  };
}) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createEventAction : updateEventAction,
    initialFormState,
  );
  const t = dict.events;
  const f = t.fields;
  const statuses = t.statuses as Record<string, string>;
  const statusOptions =
    mode === "create"
      ? (["draft", "published"] as const)
      : (["draft", "published", "cancelled", "archived"] as const);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="locale" value={locale} />
      {event ? <input type="hidden" name="eventId" value={event.id} /> : null}
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>{mode === "create" ? t.createTitle : t.editTitle}</CardTitle>
          <p className="text-sm text-[var(--muted-foreground)]">
            {mode === "create" ? t.createSubtitle : t.editSubtitle}
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <Field label={f.title} htmlFor="event-title">
            <Input
              id="event-title"
              name="title"
              defaultValue={event?.title ?? ""}
              placeholder={f.titlePlaceholder}
              maxLength={MAX_EVENT_TITLE_LENGTH}
              required
            />
          </Field>
          <Field label={f.description} htmlFor="event-description">
            <Textarea
              id="event-description"
              name="description"
              defaultValue={event?.description ?? ""}
              placeholder={f.descriptionPlaceholder}
              maxLength={MAX_EVENT_DESCRIPTION_LENGTH}
              rows={6}
              required
            />
          </Field>
          <Field label={f.location} htmlFor="event-location">
            <Input
              id="event-location"
              name="location"
              defaultValue={event?.location ?? ""}
              placeholder={f.locationPlaceholder}
              maxLength={MAX_EVENT_LOCATION_LENGTH}
              required
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={f.startsAt} htmlFor="event-starts-at">
              <Input
                id="event-starts-at"
                name="startsAt"
                type="datetime-local"
                defaultValue={toLocalInput(event?.startsAt ?? null)}
                required
              />
            </Field>
            <Field label={f.endsAt} htmlFor="event-ends-at">
              <Input
                id="event-ends-at"
                name="endsAt"
                type="datetime-local"
                defaultValue={toLocalInput(event?.endsAt ?? null)}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={f.capacity} htmlFor="event-capacity" hint={f.capacityHint}>
              <Input
                id="event-capacity"
                name="capacity"
                type="number"
                min={1}
                max={5000}
                defaultValue={event?.capacity ?? ""}
              />
            </Field>
            <Field label={f.status} htmlFor="event-status">
              <Select
                id="event-status"
                name="status"
                defaultValue={event?.status ?? "draft"}
              >
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {statuses[status] ?? status}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label={f.university} htmlFor="event-university">
            <Select
              id="event-university"
              name="universityId"
              defaultValue={event?.universityId ?? ""}
            >
              <option value="">{f.universityNone}</option>
              {universities.map((university) => (
                <option key={university.id} value={university.id}>
                  {locale === "ar" ? university.nameAr : university.nameEn}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? f.submitting : mode === "create" ? f.submitCreate : f.submitEdit}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

export function EventImageUploadForm({
  locale,
  dict,
  eventId,
}: {
  locale: Locale;
  dict: Dictionary;
  eventId: string;
}) {
  const [state, formAction, pending] = useActionState(
    uploadEventMediaAction,
    initialFormState,
  );
  const d = dict.events.detail;
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="eventId" value={eventId} />
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert variant="success">{state.message}</Alert>
      ) : null}
      <Field label={d.mediaUploadTitle} htmlFor="event-images" hint={d.mediaUploadHint}>
        <Input
          id="event-images"
          name="images"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple
          max={MAX_EVENT_IMAGES}
          required
        />
      </Field>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? d.mediaUploading : d.mediaUploadSubmit}
      </Button>
    </form>
  );
}

export function EventRegistrationButton({
  locale,
  dict,
  eventId,
  registered,
}: {
  locale: Locale;
  dict: Dictionary;
  eventId: string;
  registered: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    registered ? cancelEventRegistrationAction : registerForEventAction,
    initialFormState,
  );
  const d = dict.events.detail;
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="eventId" value={eventId} />
      <Button
        type="submit"
        variant={registered ? "outline" : "default"}
        disabled={pending}
      >
        {registered
          ? pending
            ? d.cancelling
            : d.cancelRegistration
          : pending
            ? d.registering
            : d.register}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}

export function DeleteEventMediaButton({
  locale,
  dict,
  eventId,
  mediaId,
}: {
  locale: Locale;
  dict: Dictionary;
  eventId: string;
  mediaId: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteEventMediaAction,
    initialFormState,
  );
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(dict.events.detail.mediaDeleteConfirm)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="mediaId" value={mediaId} />
      <Button type="submit" size="sm" variant="ghost" disabled={pending}>
        {dict.events.detail.mediaDelete}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}

export function DeleteEventButton({
  locale,
  dict,
  eventId,
}: {
  locale: Locale;
  dict: Dictionary;
  eventId: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteEventAction,
    initialFormState,
  );
  return (
    <form
      action={formAction}
      className="space-y-2"
      onSubmit={(event) => {
        if (!window.confirm(dict.events.detail.deleteConfirm)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="eventId" value={eventId} />
      <Button type="submit" variant="destructive" size="sm" disabled={pending}>
        {dict.events.detail.delete}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}
