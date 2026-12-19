import type {
  ChallengeStatus,
  CourseLevel,
  CritiqueAxis,
  CritiqueFocus,
  EventStatus,
  ExhibitionStatus,
  ExternalLink,
  LearningStatus,
  ProductStatus,
  ProductType,
  ProjectStatus,
  MembershipType,
  PrivacyLevel,
  ReportReason,
  ReportStatus,
  ReportTargetType,
  UserRole,
} from "@midad/shared";

/**
 * Hand-written row types for the Phase 1 & 2 schema.
 * They can later be replaced by `supabase gen types typescript` output.
 */

export interface UniversityRow {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  city: string | null;
  logo_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface FacultyRow {
  id: string;
  university_id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  created_at: string;
}

export interface DepartmentRow {
  id: string;
  faculty_id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  created_at: string;
}

export interface ProfileRow {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  locale: "ar" | "en";
  university_id: string | null;
  faculty_id: string | null;
  department_id: string | null;
  academic_year: string | null;
  is_public: boolean;
  show_university: boolean;
  skills: string[];
  external_links: ExternalLink[];
  created_at: string;
  updated_at: string;
}

export interface MembershipRow {
  id: string;
  user_id: string;
  type: MembershipType;
  is_primary: boolean;
  verified_at: string | null;
  created_at: string;
}

export interface RoleRow {
  id: string;
  slug: UserRole;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
}

export interface UserRoleRow {
  id: string;
  user_id: string;
  role_id: string;
  university_id: string | null;
  granted_by: string | null;
  granted_at: string;
}

export interface VerificationRequestRow {
  id: string;
  user_id: string;
  university_id: string;
  faculty_id: string;
  department_id: string;
  academic_year: string;
  method: string;
  proof_url: string | null;
  note: string | null;
  status: "pending" | "approved" | "rejected";
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
}

export interface AuditLogRow {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ArtworkCategoryRow {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
  sort_order: number;
  created_at: string;
}

export interface ArtworkRow {
  id: string;
  user_id: string;
  category_id: string;
  title: string;
  description: string | null;
  year: number | null;
  materials: string | null;
  visibility: PrivacyLevel;
  created_at: string;
  updated_at: string;
}

export interface ArtworkMediaRow {
  id: string;
  artwork_id: string;
  storage_path: string;
  position: number;
  created_at: string;
}

export interface TagRow {
  id: string;
  name: string;
  created_at: string;
}

export interface ArtworkTagRow {
  artwork_id: string;
  tag_id: string;
  created_at: string;
}

export interface PostRow {
  id: string;
  user_id: string;
  artwork_id: string | null;
  category_id: string | null;
  body: string;
  visibility: PrivacyLevel;
  created_at: string;
  updated_at: string;
}

export interface PostMediaRow {
  id: string;
  post_id: string;
  storage_path: string;
  position: number;
  created_at: string;
}

export interface CommentRow {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  created_at: string;
}

export interface ReactionRow {
  id: string;
  post_id: string;
  user_id: string;
  kind: "like";
  created_at: string;
}

export interface BookmarkRow {
  user_id: string;
  post_id: string;
  created_at: string;
}

export interface FollowRow {
  follower_id: string;
  following_id: string;
  created_at: string;
}

export interface ReportRow {
  id: string;
  reporter_id: string | null;
  target_type: ReportTargetType;
  target_id: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  resolution_note: string | null;
  created_at: string;
}

export interface ModerationActionRow {
  id: string;
  moderator_id: string | null;
  report_id: string | null;
  target_type: ReportTargetType;
  target_id: string;
  action: string;
  note: string | null;
  created_at: string;
}

export interface ChallengeRow {
  id: string;
  created_by: string;
  university_id: string | null;
  category_id: string | null;
  title: string;
  description: string;
  rules: string | null;
  status: ChallengeStatus;
  starts_at: string;
  submissions_deadline_at: string;
  voting_deadline_at: string | null;
  max_votes_per_user: number;
  created_at: string;
  updated_at: string;
}

export interface ChallengeSubmissionRow {
  id: string;
  challenge_id: string;
  user_id: string;
  artwork_id: string;
  statement: string | null;
  created_at: string;
}

export interface ChallengeVoteRow {
  id: string;
  challenge_id: string;
  submission_id: string;
  voter_id: string;
  created_at: string;
}

export interface AchievementRow {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
  created_at: string;
}

export interface UserAchievementRow {
  id: string;
  user_id: string;
  achievement_id: string;
  reference_id: string | null;
  awarded_at: string;
}

export interface CritiqueRequestRow {
  id: string;
  artwork_id: string;
  user_id: string;
  focus: CritiqueFocus;
  note: string | null;
  status: "open" | "closed";
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ArtworkCritiqueRow {
  id: string;
  request_id: string;
  artwork_id: string;
  user_id: string;
  axis: CritiqueAxis;
  body: string;
  helpful_marked_at: string | null;
  created_at: string;
}

export interface ExhibitionRow {
  id: string;
  created_by: string;
  university_id: string | null;
  title: string;
  description: string;
  curator_note: string | null;
  status: ExhibitionStatus;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExhibitionArtworkRow {
  id: string;
  exhibition_id: string;
  artwork_id: string;
  added_by: string;
  position: number;
  created_at: string;
}

export interface DepartmentAmbassadorRow {
  id: string;
  user_id: string;
  department_id: string;
  bio: string | null;
  term_start: string;
  term_end: string | null;
  is_active: boolean;
  appointed_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface LearningPathRow {
  id: string;
  created_by: string;
  title: string;
  description: string;
  status: LearningStatus;
  created_at: string;
  updated_at: string;
}

export interface CourseRow {
  id: string;
  path_id: string | null;
  created_by: string;
  title: string;
  description: string;
  level: CourseLevel;
  status: LearningStatus;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface LessonRow {
  id: string;
  course_id: string;
  created_by: string;
  title: string;
  content: string;
  external_url: string | null;
  duration_minutes: number | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ResourceRow {
  id: string;
  lesson_id: string;
  created_by: string;
  title: string;
  url: string | null;
  storage_path: string | null;
  created_at: string;
}

export interface LearningProgressRow {
  user_id: string;
  lesson_id: string;
  completed_at: string;
}

export interface LessonBookmarkRow {
  user_id: string;
  lesson_id: string;
  created_at: string;
}

export interface LessonRatingRow {
  user_id: string;
  lesson_id: string;
  rating: number;
  created_at: string;
  updated_at: string;
}

export interface ProductRow {
  id: string;
  created_by: string;
  title: string;
  description: string;
  product_type: ProductType;
  price: number;
  status: ProductStatus;
  created_at: string;
  updated_at: string;
}

export interface ProductMediaRow {
  id: string;
  product_id: string;
  storage_path: string;
  position: number;
  created_at: string;
}

export interface ProductInquiryRow {
  id: string;
  product_id: string;
  buyer_id: string;
  message: string;
  created_at: string;
}

export interface ProjectRow {
  id: string;
  created_by: string;
  title: string;
  description: string;
  status: ProjectStatus;
  max_members: number;
  deadline: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectSkillRow {
  id: string;
  project_id: string;
  name: string;
  created_at: string;
}

export interface ProjectApplicationRow {
  id: string;
  project_id: string;
  applicant_id: string;
  message: string;
  status: "pending" | "accepted" | "rejected" | "withdrawn";
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface ProjectMemberRow {
  project_id: string;
  user_id: string;
  role: "owner" | "member";
  joined_at: string;
}

export interface EventRow {
  id: string;
  created_by: string;
  university_id: string | null;
  title: string;
  description: string;
  location: string;
  starts_at: string;
  ends_at: string | null;
  capacity: number | null;
  status: EventStatus;
  created_at: string;
  updated_at: string;
}

export interface EventMediaRow {
  id: string;
  event_id: string;
  storage_path: string;
  position: number;
  created_at: string;
}

export interface EventRegistrationRow {
  event_id: string;
  user_id: string;
  created_at: string;
}

export interface GameScoreRow {
  id: string;
  user_id: string;
  game_key: "color_master" | "composition_challenge" | "shape_puzzle" | "art_quiz";
  score: number;
  created_at: string;
}

export * from "./tables";
