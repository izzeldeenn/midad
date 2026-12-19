"use client";

import { useActionState, useState, useTransition } from "react";
import { Bookmark, BookmarkCheck, CheckCircle2, Circle, Star, Trash2 } from "lucide-react";
import { Alert, Button, Field, Select } from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import {
  deleteCourseAction,
  deleteLearningPathAction,
  deleteLessonAction,
  deleteLessonResourceAction,
  rateLessonAction,
  toggleLessonBookmarkAction,
  toggleLessonCompletionAction,
} from "@/modules/learning/actions";

export function DeleteLearningPathButton({
  locale,
  dict,
  pathId,
}: {
  locale: Locale;
  dict: Dictionary;
  pathId: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteLearningPathAction,
    initialFormState,
  );
  return (
    <form
      action={formAction}
      className="space-y-2"
      onSubmit={(event) => {
        if (!window.confirm(dict.learning.path.deleteConfirm)) event.preventDefault();
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="pathId" value={pathId} />
      <Button type="submit" variant="destructive" size="sm" disabled={pending}>
        <Trash2 aria-hidden="true" />
        {dict.learning.path.delete}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}

export function DeleteCourseButton({
  locale,
  dict,
  courseId,
}: {
  locale: Locale;
  dict: Dictionary;
  courseId: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteCourseAction,
    initialFormState,
  );
  return (
    <form
      action={formAction}
      className="space-y-2"
      onSubmit={(event) => {
        if (!window.confirm(dict.learning.course.deleteConfirm)) event.preventDefault();
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="courseId" value={courseId} />
      <Button type="submit" variant="destructive" size="sm" disabled={pending}>
        <Trash2 aria-hidden="true" />
        {dict.learning.course.delete}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}

export function DeleteLessonButton({
  locale,
  dict,
  lessonId,
}: {
  locale: Locale;
  dict: Dictionary;
  lessonId: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteLessonAction,
    initialFormState,
  );
  return (
    <form
      action={formAction}
      className="space-y-2"
      onSubmit={(event) => {
        if (!window.confirm(dict.learning.lesson.deleteConfirm)) event.preventDefault();
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="lessonId" value={lessonId} />
      <Button type="submit" variant="destructive" size="sm" disabled={pending}>
        <Trash2 aria-hidden="true" />
        {dict.learning.lesson.delete}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}

export function DeleteResourceButton({
  locale,
  dict,
  resourceId,
}: {
  locale: Locale;
  dict: Dictionary;
  resourceId: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteLessonResourceAction,
    initialFormState,
  );
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(dict.learning.lesson.deleteResourceConfirm)) event.preventDefault();
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="resourceId" value={resourceId} />
      <Button type="submit" variant="ghost" size="sm" disabled={pending}>
        <Trash2 aria-hidden="true" />
        {dict.learning.lesson.removeResource}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}

export function LessonBookmarkButton({
  locale,
  dict,
  lessonId,
  initialBookmarked,
}: {
  locale: Locale;
  dict: Dictionary;
  lessonId: string;
  initialBookmarked: boolean;
}) {
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant={bookmarked ? "secondary" : "outline"}
        size="sm"
        disabled={pending}
        onClick={() => {
          setMessage(null);
          startTransition(async () => {
            const result = await toggleLessonBookmarkAction(locale, lessonId);
            if (result.ok) {
              setBookmarked(result.bookmarked);
            } else {
              setMessage(result.message);
            }
          });
        }}
      >
        {bookmarked ? (
          <BookmarkCheck aria-hidden="true" />
        ) : (
          <Bookmark aria-hidden="true" />
        )}
        {bookmarked ? dict.learning.lesson.bookmarked : dict.learning.lesson.bookmark}
      </Button>
      {message ? <Alert variant="destructive">{message}</Alert> : null}
    </div>
  );
}

export function LessonCompletionButton({
  locale,
  dict,
  lessonId,
  initialCompleted,
}: {
  locale: Locale;
  dict: Dictionary;
  lessonId: string;
  initialCompleted: boolean;
}) {
  const [completed, setCompleted] = useState(initialCompleted);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant={completed ? "secondary" : "outline"}
        size="sm"
        disabled={pending}
        onClick={() => {
          setMessage(null);
          startTransition(async () => {
            const result = await toggleLessonCompletionAction(locale, lessonId);
            if (result.ok) {
              setCompleted(result.completed);
            } else {
              setMessage(result.message);
            }
          });
        }}
      >
        {completed ? (
          <CheckCircle2 aria-hidden="true" />
        ) : (
          <Circle aria-hidden="true" />
        )}
        {completed
          ? dict.learning.lesson.markIncomplete
          : dict.learning.lesson.markComplete}
      </Button>
      {message ? <Alert variant="destructive">{message}</Alert> : null}
    </div>
  );
}

export function LessonRatingForm({
  locale,
  dict,
  lessonId,
  currentRating,
}: {
  locale: Locale;
  dict: Dictionary;
  lessonId: string;
  currentRating: number | null;
}) {
  const [state, formAction, pending] = useActionState(
    rateLessonAction,
    initialFormState,
  );
  const t = dict.learning.lesson;
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="lessonId" value={lessonId} />
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert variant="success">{state.message}</Alert>
      ) : null}
      <Field label={t.rateLabel} htmlFor="lesson-rating">
        <Select id="lesson-rating" name="rating" defaultValue={currentRating ?? 5}>
          {[5, 4, 3, 2, 1].map((value) => (
            <option key={value} value={value}>
              {value} / 5
            </option>
          ))}
        </Select>
      </Field>
      <Button type="submit" size="sm" disabled={pending}>
        <Star aria-hidden="true" />
        {pending ? dict.learning.form.submitting : t.rateSubmit}
      </Button>
    </form>
  );
}
