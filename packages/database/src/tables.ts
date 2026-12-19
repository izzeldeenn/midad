export const TABLES = {
  universities: "universities",
  faculties: "faculties",
  departments: "departments",
  profiles: "profiles",
  memberships: "memberships",
  roles: "roles",
  userRoles: "user_roles",
  verificationRequests: "verification_requests",
  auditLogs: "audit_logs",
  artworkCategories: "artwork_categories",
  artworks: "artworks",
  artworkMedia: "artwork_media",
  tags: "tags",
  artworkTags: "artwork_tags",
} as const;

export type TableName = (typeof TABLES)[keyof typeof TABLES];
