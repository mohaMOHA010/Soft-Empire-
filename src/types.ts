export type CourseCategory =
  | 'software_online'
  | 'software_offline'
  | 'hardware'
  | 'servers';

export interface LessonResource {
  title: string;
  fileType: string;
  size: string;
}

export interface Lesson {
  id: number;
  courseId: number;
  title: string;
  description: string;
  durationMinutes: number;
  sortOrder: number;
  videoUrl: string;
  isFreePreview: boolean;
  resourcesJson: string;
}

export interface Course {
  id: number;
  slug: string;
  title: string;
  category: string;
  shortDesc: string;
  description: string;
  duration: string;
  level: string;
  price: number;
  currency: string;
  instructorName: string;
  instructorTitle: string;
  imageUrl: string;
  isFeatured: boolean;
  sortOrder: number;
  lessonsCount?: number;
  totalMinutes?: number;
  lessons?: Lesson[];
}

export interface Brand {
  id: number;
  slug: string;
  name: string;
  nameAr: string;
  tagline: string;
  accentColor: string;
  sortOrder: number;
  servicesCount?: number;
  services?: ServerService[];
}

export interface ServerService {
  id: number;
  brandId: number;
  name: string;
  description: string;
  serviceType: string;
  priceLabel: string;
  deliveryTime: string;
  isPopular: boolean;
  brandName?: string;
  brandNameAr?: string;
  brandSlug?: string;
  brandAccent?: string;
}

export interface DbUser {
  id: string | number;
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  role: string;
}

export interface DashboardCourseItem {
  enrollmentId: number;
  enrolledAt: string;
  course: Course;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
  completedLessonIds: number[];
}

export interface ContactMessageItem {
  id: number;
  name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

export const COURSE_CATEGORY_LABELS: Record<string, string> = {
  software_online: 'سوفت وير أونلاين',
  software_offline: 'سوفت وير أوفلاين',
  hardware: 'هارد وير الموبايل',
  servers: 'سيرفرات الهواتف',
};

export interface ServiceCategory {
  id: number;
  slug: string;
  name: string;
  description: string;
  iconName: string;
  accentColor: string;
  sortOrder: number;
  isActive: boolean;
  servicesCount?: number;
}

export interface ServicePackageOption {
  label: string;
  priceEgp: number;
  priceUsd: string;
}

export interface ServiceMetadata {
  androidVersions?: string[];
  securityPatches?: string[];
  iphoneModels?: string[];
  icloudServiceType?: string;
  unlockModels?: string[];
  networkRegions?: string[];
  subscriptionTypes?: string[];
  supportedChipsets?: string[];
  packages?: ServicePackageOption[];
}

export interface StoreService {
  id: number;
  categoryId: number;
  brandId: number | null;
  brandName: string;
  name: string;
  shortDesc: string;
  fullDesc: string;
  serviceType: string;
  priceEgp: number;
  priceUsd: string;
  deliveryTime: string;
  deliveryMinutes: number;
  status: 'available' | 'unavailable' | 'coming_soon' | string;
  isPopular: boolean;
  requirementsJson: string;
  notes: string;
  faqJson: string;
  metadataJson: string;
  categorySlug?: string;
  categoryName?: string;
}

export interface StoreOrder {
  id: number;
  orderCode: string;
  userId: number;
  serviceId: number | null;
  serviceName: string;
  categorySlug: string;
  inputValuesJson: string;
  paymentMethod: string;
  currency: 'EGP' | 'USD' | string;
  amountEgp: number;
  amountUsd: string;
  status: 'pending_review' | 'in_progress' | 'completed' | 'rejected' | string;
  adminNotes: string;
  resultOutput: string;
  ownershipConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
  userEmail?: string;
  userName?: string;
  userPhone?: string;
}

export interface Wallet {
  id: number;
  userId: number;
  balanceEgp: number;
  updatedAt: string;
}

export interface WalletTransaction {
  id: number;
  walletId: number;
  userId: number;
  type: 'topup' | 'order_payment' | 'refund' | string;
  amountEgp: number;
  paymentMethod: string;
  description: string;
  status: string;
  createdAt: string;
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending_review: 'قيد المراجعة',
  in_progress: 'قيد التنفيذ',
  completed: 'مكتمل',
  rejected: 'مرفوض',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستا باي (InstaPay)',
  fawry: 'فوري (Fawry)',
  card: 'بطاقة بنكية',
  wallet: 'رصيد المحفظة',
};

// Phone Boardviews Foundation Types
export interface BoardviewBrand {
  id: number;
  slug: string;
  name: string;
  nameAr: string;
  nameEn: string;
  logoUrl: string;
  tagline: string;
  accentColor: string;
  sortOrder: number;
  modelsCount?: number;
  boardsCount?: number;
}

export interface PhoneModel {
  id: number;
  brandId: number;
  name: string;
  slug: string;
  series: string;
  year: number;
  imageUrl: string;
  chipset: string;
  boardsCount: number;
}

export interface PhoneBoard {
  id: number;
  modelId: number;
  boardVersion: string;
  sideViews: string;
  status: 'available' | 'coming_soon' | 'updating' | string;
  accessLevel: 'free' | 'pro' | 'vip' | string;
  dataUrl: string;
}

export interface BoardviewFavorite {
  id: number;
  userId: number;
  modelId: number;
  boardId: number | null;
  createdAt: string;
  model?: PhoneModel;
  brand?: BoardviewBrand | null;
}

export interface BoardviewRecentView {
  id: number;
  userId: number;
  modelId: number;
  boardId: number | null;
  viewedAt: string;
  model?: PhoneModel;
  brand?: BoardviewBrand | null;
}

export interface BoardviewBrandItem extends BoardviewBrand {
  isEgyptPopular?: boolean;
}

export interface BoardviewModelCard extends PhoneModel {
  brandSlug: string;
  brandNameAr: string;
  brandNameEn: string;
  brandAccent: string;
  primaryBoardId?: number | null;
  boardVersion?: string;
  accessLevel?: string;
  viewsCount?: number;
}

export interface BoardviewsOverviewResponse {
  stats: {
    brandsCount: number;
    modelsCount: number;
    boardsCount: number;
  };
  brands: BoardviewBrandItem[];
  latestModels: BoardviewModelCard[];
  mostViewedModels: BoardviewModelCard[];
}

export interface BoardviewSearchResponse {
  brands: BoardviewBrandItem[];
  models: BoardviewModelCard[];
}

export interface BrandModelItem extends PhoneModel {
  displayName: string;
  modelNumber: string;
  accessLevel: string;
  primaryBoardId: number | null;
  viewsCount: number;
}

export interface BrandModelsResponse {
  brand: BoardviewBrand;
  models: BrandModelItem[];
  totalModelsCount: number;
  seriesOptions: string[];
  yearOptions: number[];
  chipsetOptions: string[];
}

export interface RepairCheckpoint {
  rail: string;
  diodeMode: string;
  note: string;
}

export interface EnrichedPhoneModel extends PhoneModel {
  displayName: string;
  modelNumber: string;
  pmic: string;
  memoryType: string;
  chargingIc: string;
  displayDriver: string;
  audioCodec: string;
  variantCodes: string[];
  repairCheckpoints: RepairCheckpoint[];
}

export interface EnrichedPhoneBoard extends PhoneBoard {
  availableViews: string[];
  dataSize: string;
  lastUpdated: string;
}

export interface BoardViewNote {
  id: number;
  modelId: number;
  userId: number | null;
  authorName: string;
  authorRole: string;
  pinTag: string;
  title: string;
  content: string;
  createdAt: string;
}

export interface RelatedModelSummary extends PhoneModel {
  displayName: string;
  modelNumber: string;
  brandSlug: string;
  brandNameAr: string;
  brandNameEn: string;
  brandAccent: string;
  accessLevel: string;
}

export interface NeighborModelLink {
  slug: string;
  displayName: string;
  modelNumber: string;
  year: number;
}

export interface ModelDetailResponse {
  brand: BoardviewBrand;
  model: EnrichedPhoneModel;
  boards: EnrichedPhoneBoard[];
  notes: BoardViewNote[];
  prevModel: NeighborModelLink | null;
  nextModel: NeighborModelLink | null;
  relatedModels: RelatedModelSummary[];
}

export type BoardviewPaymentMethod =
  | 'vodafone_cash'
  | 'instapay'
  | 'fawry'
  | 'card'
  | 'wallet';

export const BOARDVIEW_PAYMENT_LABELS: Record<BoardviewPaymentMethod, string> = {
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستا باي (InstaPay)',
  fawry: 'فوري (Fawry)',
  card: 'بطاقة بنكية (Visa / Mastercard)',
  wallet: 'رصيد المحفظة',
};

export interface BoardviewSubscriptionPlan {
  code: 'monthly_pro' | 'yearly_vip';
  name: string;
  subtitle: string;
  priceEgp: number;
  durationDays: number;
  durationLabel: string;
  bonusCredits: number;
  accessScope: 'pro' | 'vip';
  features: string[];
  isBestValue?: boolean;
}

export interface BoardviewCreditPack {
  code: 'credits_5' | 'credits_15';
  name: string;
  credits: number;
  priceEgp: number;
  perModelEgp: number;
  description: string;
}

export interface ActiveBoardviewSubscription {
  id: number;
  planCode: string;
  planName: string;
  priceEgp: number;
  paymentMethod: string;
  paymentReference: string;
  status: string;
  startsAt: string;
  expiresAt: string;
  daysRemaining: number;
}

export interface BoardviewAccessStatus {
  isAuthenticated: boolean;
  isAdmin: boolean;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  hasUnlimitedDaily: boolean;
  activeSubscription: ActiveBoardviewSubscription | null;
  creditsBalance: number;
  unlockedModelIds: number[];
}

export interface BoardviewUserNoteItem {
  id: number;
  modelId: number;
  pinTag: string;
  title: string;
  content: string;
  createdAt: string;
  modelName: string;
  modelSlug: string;
  brandSlug: string;
  brandNameAr: string;
}

export interface BoardviewUnlockedModelItem {
  id: number;
  modelId: number;
  creditsSpent: number;
  unlockedAt: string;
  modelName: string;
  modelSlug: string;
  year: number;
  chipset: string;
  imageUrl: string;
  brandSlug: string;
  brandNameAr: string;
}

export interface BoardviewCreditPurchaseItem {
  id: number;
  packCode: string;
  creditsAdded: number;
  priceEgp: number;
  paymentMethod: string;
  paymentReference: string;
  createdAt: string;
}

export interface BoardviewsUserDashboardSummary {
  accessStatus: BoardviewAccessStatus;
  subscriptionHistory: ActiveBoardviewSubscription[];
  creditPurchases: BoardviewCreditPurchaseItem[];
  unlockedModels: BoardviewUnlockedModelItem[];
  favorites: BoardviewFavorite[];
  recentViews: BoardviewRecentView[];
  savedNotes: BoardviewUserNoteItem[];
}

export type AuthUserRole = 'admin' | 'staff' | 'user';
export type AuthUserStatus = 'invited' | 'active' | 'disabled';
export type ModerationFlag = 'ok' | 'watch' | 'muted';

export interface AuthSessionUser {
  id: string | number;
  email: string;
  name: string;
  username?: string | null;
  phone?: string | null;
  role: AuthUserRole;
  status: AuthUserStatus;
  moderation_flag?: ModerationFlag;
  lastLoginAt: string | null;
}

export interface AuthMeResponse {
  dbConfigured: boolean;
  authenticated: boolean;
  user: AuthSessionUser | null;
  permissions: string[];
}

export interface AuthStatusResponse {
  dbConfigured: boolean;
  pendingAdminActivation: boolean;
  setupTokenConfigured: boolean;
}

export interface PermissionMeta {
  key: string;
  group_ar: string;
  label_ar: string;
  description_ar: string;
  sort_order: number;
}

export interface AdminUserListItem {
  id: string | number;
  email: string;
  name: string;
  username: string | null;
  phone: string | null;
  role: AuthUserRole;
  status: AuthUserStatus;
  moderation_flag: ModerationFlag;
  submission_count: number;
  lastLoginAt: string | null;
  createdAt: string;
  permissionsCount: number;
  totalPermissionsAvailable: number;
}

export interface AuditLogItem {
  id: number;
  actor_user_id: string | number | null;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string;
  details: string;
  ip: string;
  user_agent: string;
  created_at: string;
}

export type VideoSource = 'youtube' | 'tiktok' | 'facebook';

export type MaintenanceSeverity = 'low' | 'medium' | 'high' | 'critical';
export type MaintenanceStatus = 'draft' | 'published';

export interface MaintenanceFaultItem {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  deviceType: string;
  brand: string;
  severity: MaintenanceSeverity;
  videoUrl: string;
  thumbnailUrl: string;
  source: VideoSource | null;
  sourceId: string;
  sourceUrl: string;
  youtubeId: string | null;
  isShort: boolean;
  status: MaintenanceStatus;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type SiteVideoStatus = 'draft' | 'published';

export interface SiteVideoItem {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  videoUrl: string;
  source: VideoSource;
  sourceId: string;
  sourceUrl: string;
  youtubeId: string;
  thumbnailUrl: string;
  isShort: boolean;
  status: SiteVideoStatus;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type IspVideoStatus = 'draft' | 'published';

export interface IspVideoItem {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  videoUrl: string;
  source: VideoSource;
  sourceId: string;
  sourceUrl: string;
  youtubeId: string;
  thumbnailUrl: string;
  isShort: boolean;
  status: IspVideoStatus;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type SubmissionSection = 'vulnerabilities' | 'maintenance';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface UserSubmissionItem {
  id: string;
  userId: string;
  section: SubmissionSection;
  source: VideoSource;
  sourceId: string;
  sourceUrl: string;
  title: string;
  notes: string;
  status: SubmissionStatus;
  rejectReason: string;
  publishedId: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  submitterName?: string | null;
  submitterUsername?: string | null;
  submitterEmail?: string | null;
  submitterModerationFlag?: string | null;
  submitterDeleted?: boolean;
}

export type CommentVideoSource = 'youtube' | 'tiktok' | 'facebook' | 'mp4';
export type CommentStatus = 'visible' | 'hidden' | 'deleted';

export interface VideoCommentItem {
  id: string;
  videoSource: CommentVideoSource;
  videoId: string;
  userId: string;
  body: string;
  status: CommentStatus;
  createdAt: string;
  updatedAt: string;
  authorName: string;
  authorUsername: string | null;
  authorEmail?: string | null;
  authorModerationFlag?: string | null;
  authorDeleted?: boolean;
}

export type ProblemStatus = 'open' | 'locked' | 'deleted';

export interface ProblemItem {
  id: string;
  slug: string;
  userId: string;
  title: string;
  body: string;
  deviceTag: string;
  status: ProblemStatus;
  pinned: boolean;
  lastActivity: string;
  createdAt: string;
  updatedAt: string;
  authorName: string;
  authorUsername: string | null;
  repliesCount: number;
  authorEmail?: string | null;
  authorModerationFlag?: string | null;
  authorDeleted?: boolean;
}

export interface ProblemReplyItem {
  id: string;
  problemId: string;
  userId: string;
  body: string;
  status: 'visible' | 'deleted';
  createdAt: string;
  updatedAt: string;
  authorName: string;
  authorUsername: string | null;
  authorDeleted?: boolean;
}
