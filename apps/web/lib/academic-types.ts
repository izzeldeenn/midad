export interface LocalizedNamedRow {
  id: string;
  name_ar: string;
  name_en: string;
}

export interface UniversityOption extends LocalizedNamedRow {
  slug: string;
  city: string | null;
}

export interface FacultyOption extends LocalizedNamedRow {
  university_id: string;
  slug: string;
}

export interface DepartmentOption extends LocalizedNamedRow {
  faculty_id: string;
  slug: string;
}

export interface AcademicTree {
  universities: UniversityOption[];
  faculties: FacultyOption[];
  departments: DepartmentOption[];
}

export const emptyAcademicTree: AcademicTree = {
  universities: [],
  faculties: [],
  departments: [],
};
