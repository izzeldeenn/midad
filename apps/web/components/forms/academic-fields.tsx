"use client";

import { useMemo, useState } from "react";
import { Field, Select } from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import type { AcademicTree } from "@/lib/academic-types";
import { localizedName } from "@/lib/localize";

export interface AcademicFieldLabels {
  university: string;
  selectUniversity: string;
  faculty: string;
  selectFaculty: string;
  department: string;
  selectDepartment: string;
}

export function AcademicFields({
  locale,
  tree,
  labels,
  initialUniversityId,
  initialFacultyId,
  initialDepartmentId,
  required = false,
}: {
  locale: Locale;
  tree: AcademicTree;
  labels: AcademicFieldLabels;
  initialUniversityId?: string | null;
  initialFacultyId?: string | null;
  initialDepartmentId?: string | null;
  required?: boolean;
}) {
  const [universityId, setUniversityId] = useState(initialUniversityId ?? "");
  const [facultyId, setFacultyId] = useState(initialFacultyId ?? "");
  const [departmentId, setDepartmentId] = useState(initialDepartmentId ?? "");

  const faculties = useMemo(
    () =>
      tree.faculties.filter((faculty) => faculty.university_id === universityId),
    [tree.faculties, universityId],
  );

  const departments = useMemo(
    () =>
      tree.departments.filter(
        (department) => department.faculty_id === facultyId,
      ),
    [tree.departments, facultyId],
  );

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field label={labels.university} htmlFor="universityId">
        <Select
          id="universityId"
          name="universityId"
          value={universityId}
          required={required}
          onChange={(event) => {
            setUniversityId(event.target.value);
            setFacultyId("");
            setDepartmentId("");
          }}
        >
          <option value="">{labels.selectUniversity}</option>
          {tree.universities.map((university) => (
            <option key={university.id} value={university.id}>
              {localizedName(university, locale)}
            </option>
          ))}
        </Select>
      </Field>

      <Field label={labels.faculty} htmlFor="facultyId">
        <Select
          id="facultyId"
          name="facultyId"
          value={facultyId}
          required={required}
          disabled={!universityId}
          onChange={(event) => {
            setFacultyId(event.target.value);
            setDepartmentId("");
          }}
        >
          <option value="">{labels.selectFaculty}</option>
          {faculties.map((faculty) => (
            <option key={faculty.id} value={faculty.id}>
              {localizedName(faculty, locale)}
            </option>
          ))}
        </Select>
      </Field>

      <Field label={labels.department} htmlFor="departmentId">
        <Select
          id="departmentId"
          name="departmentId"
          value={departmentId}
          required={required}
          disabled={!facultyId}
          onChange={(event) => setDepartmentId(event.target.value)}
        >
          <option value="">{labels.selectDepartment}</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {localizedName(department, locale)}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}
