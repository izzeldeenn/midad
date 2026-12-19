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
  MAX_COURSE_DESCRIPTION_LENGTH,
  MAX_COURSE_TITLE_LENGTH,
  MAX_LESSON_CONTENT_LENGTH,
  MAX_LESSON_EXTERNAL_URL_LENGTH,
  MAX_LESSON_TITLE_LENGTH,
  MAX_PATH_DESCRIPTION_LENGTH,
  MAX_PATH_TITLE_LENGTH,
  MAX_RESOURCE_TITLE_LENGTH,
  MAX_RESOURCE_URL_LENGTH,
} from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import {
  addLessonResourceAction,
  createCourseAction,
  createLearningPathAction,
  createLessonAction,
  updateCourseAction,
  updateLearningPathAction,
  updateLessonAction,
} from "@/modules/learning/actions";

function statusOptions(dict: Dictionary) {
  const entries = Object.entries(dict.learning.statuses) as Array<[string, string]>;
  return entries.map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}

export function LearningPathForm({
  locale,
  dict,
  mode,
  path,
}: {
  locale: Locale;
  dict: Dictionary;
  mode: "create" | "edit";
  path?: { id: string; title: string; description: string; status: string };
}) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createLearningPathAction : updateLearningPathAction,
    initialFormState,
  );
  const t = dict.learning.form;
  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="locale" value={locale} />
      {path ? <input type="hidden" name="pathId" value={path.id} /> : null}
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>
            {mode === "create" ? t.pathCreateTitle : t.pathEditTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <Field label={t.pathTitle} htmlFor="path-title">
            <Input
              id="path-title"
              name="title"
              defaultValue={path?.title ?? ""}
              placeholder={t.pathTitlePlaceholder}
              maxLength={MAX_PATH_TITLE_LENGTH}
              required
            />
          </Field>
          <Field label={t.description} htmlFor="path-description">
            <Textarea
              id="path-description"
              name="description"
              defaultValue={path?.description ?? ""}
              placeholder={t.descriptionPlaceholder}
              maxLength={MAX_PATH_DESCRIPTION_LENGTH}
              rows={5}
            />
          </Field>
          <Field label={t.status} htmlFor="path-status">
            <Select id="path-status" name="status" defaultValue={path?.status ?? "draft"}>
              {statusOptions(dict)}
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="submit" disabled={pending}>
              {pending
                ? t.submitting
                : mode === "create"
                  ? t.submitCreate
                  : t.submitEdit}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

export function CourseForm({
  locale,
  dict,
  mode,
  course,
  paths,
}: {
  locale: Locale;
  dict: Dictionary;
  mode: "create" | "edit";
  paths: Array<{ id: string; title: string }>;
  course?: {
    id: string;
    title: string;
    description: string;
    level: string;
    pathId: string | null;
    status: string;
    sortOrder: number;
  };
}) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createCourseAction : updateCourseAction,
    initialFormState,
  );
  const t = dict.learning.form;
  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="locale" value={locale} />
      {course ? <input type="hidden" name="courseId" value={course.id} /> : null}
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>
            {mode === "create" ? t.courseCreateTitle : t.courseEditTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <Field label={t.courseTitle} htmlFor="course-title">
            <Input
              id="course-title"
              name="title"
              defaultValue={course?.title ?? ""}
              placeholder={t.courseTitlePlaceholder}
              maxLength={MAX_COURSE_TITLE_LENGTH}
              required
            />
          </Field>
          <Field label={t.description} htmlFor="course-description">
            <Textarea
              id="course-description"
              name="description"
              defaultValue={course?.description ?? ""}
              placeholder={t.descriptionPlaceholder}
              maxLength={MAX_COURSE_DESCRIPTION_LENGTH}
              rows={5}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.level} htmlFor="course-level">
              <Select id="course-level" name="level" defaultValue={course?.level ?? "beginner"}>
                {Object.entries(dict.learning.levels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.path} htmlFor="course-path">
              <Select id="course-path" name="pathId" defaultValue={course?.pathId ?? ""}>
                <option value="">{t.pathNone}</option>
                {paths.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.status} htmlFor="course-status">
              <Select id="course-status" name="status" defaultValue={course?.status ?? "draft"}>
                {statusOptions(dict)}
              </Select>
            </Field>
            <Field label={t.sortOrder} htmlFor="course-sort" hint={t.sortOrderHint}>
              <Input
                id="course-sort"
                name="sortOrder"
                type="number"
                min={0}
                max={9999}
                defaultValue={course?.sortOrder ?? 0}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="submit" disabled={pending}>
              {pending
                ? t.submitting
                : mode === "create"
                  ? t.submitCreate
                  : t.submitEdit}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

export function LessonForm({
  locale,
  dict,
  mode,
  courseId,
  lesson,
}: {
  locale: Locale;
  dict: Dictionary;
  mode: "create" | "edit";
  courseId: string;
  lesson?: {
    id: string;
    title: string;
    content: string;
    externalUrl: string | null;
    durationMinutes: number | null;
    sortOrder: number;
  };
}) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createLessonAction : updateLessonAction,
    initialFormState,
  );
  const t = dict.learning.form;
  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="courseId" value={courseId} />
      {lesson ? <input type="hidden" name="lessonId" value={lesson.id} /> : null}
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>
            {mode === "create" ? t.lessonCreateTitle : t.lessonEditTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <Field label={t.lessonTitle} htmlFor="lesson-title">
            <Input
              id="lesson-title"
              name="title"
              defaultValue={lesson?.title ?? ""}
              placeholder={t.lessonTitlePlaceholder}
              maxLength={MAX_LESSON_TITLE_LENGTH}
              required
            />
          </Field>
          <Field label={t.content} htmlFor="lesson-content">
            <Textarea
              id="lesson-content"
              name="content"
              defaultValue={lesson?.content ?? ""}
              placeholder={t.contentPlaceholder}
              maxLength={MAX_LESSON_CONTENT_LENGTH}
              rows={10}
              required
            />
          </Field>
          <Field label={t.externalUrl} htmlFor="lesson-url">
            <Input
              id="lesson-url"
              name="externalUrl"
              type="url"
              dir="ltr"
              defaultValue={lesson?.externalUrl ?? ""}
              placeholder={t.externalUrlPlaceholder}
              maxLength={MAX_LESSON_EXTERNAL_URL_LENGTH}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.duration} htmlFor="lesson-duration" hint={t.durationHint}>
              <Input
                id="lesson-duration"
                name="durationMinutes"
                type="number"
                min={1}
                max={100000}
                defaultValue={lesson?.durationMinutes ?? ""}
              />
            </Field>
            <Field label={t.sortOrder} htmlFor="lesson-sort" hint={t.sortOrderHint}>
              <Input
                id="lesson-sort"
                name="sortOrder"
                type="number"
                min={0}
                max={9999}
                defaultValue={lesson?.sortOrder ?? 0}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="submit" disabled={pending}>
              {pending
                ? t.submitting
                : mode === "create"
                  ? t.submitCreate
                  : t.submitEdit}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

export function AddResourceForm({
  locale,
  dict,
  lessonId,
}: {
  locale: Locale;
  dict: Dictionary;
  lessonId: string;
}) {
  const [state, formAction, pending] = useActionState(
    addLessonResourceAction,
    initialFormState,
  );
  const t = dict.learning.form;
  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="lessonId" value={lessonId} />
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.resourceTitle} htmlFor="resource-title">
          <Input
            id="resource-title"
            name="title"
            placeholder={t.resourceTitlePlaceholder}
            maxLength={MAX_RESOURCE_TITLE_LENGTH}
            required
          />
        </Field>
        <Field label={t.resourceUrl} htmlFor="resource-url">
          <Input
            id="resource-url"
            name="url"
            type="url"
            dir="ltr"
            placeholder={t.resourceUrlPlaceholder}
            maxLength={MAX_RESOURCE_URL_LENGTH}
          />
        </Field>
      </div>
      <Field label={t.resourceFile} htmlFor="resource-file" hint={t.resourceFileHint}>
        <Input
          id="resource-file"
          name="file"
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp,image/avif"
        />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? t.submitting : t.addResource}
        </Button>
      </div>
    </form>
  );
}
