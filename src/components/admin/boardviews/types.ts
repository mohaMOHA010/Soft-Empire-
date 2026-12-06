export interface AdminBvDashboard {
  totals: {
    brandsCount: number;
    modelsCount: number;
    publishedModelsCount: number;
    draftModelsCount: number;
    boardsCount: number;
    publishedBoardsCount: number;
    draftBoardsCount: number;
    totalUsers: number;
    newUsersLast30Days: number;
    totalViews: number;
  };
  mostViewedModels: Array<{
    id: number;
    name: string;
    slug: string;
    series: string;
    year: number;
    chipset: string;
    brandSlug: string;
    brandNameEn: string;
    viewsCount: number;
    actualBoardsCount: number;
    isPublished: boolean;
  }>;
  newUsers: Array<{
    id: number;
    email: string;
    displayName: string;
    role: string;
    createdAt: string;
  }>;
  viewsPerDay: Array<{
    date: string;
    label: string;
    views: number;
  }>;
  recentUploads: Array<{
    id: number;
    modelId: number;
    modelName: string;
    brandNameEn: string;
    boardVersion: string;
    sourceFormat: string;
    componentsCount: number;
    netsCount: number;
    status: string;
    accessLevel: string;
    isPublished: boolean;
    updatedAt: string;
  }>;
}

export interface AdminBvBrand {
  id: number;
  slug: string;
  name: string;
  nameAr: string;
  nameEn: string;
  logoUrl: string;
  tagline: string;
  accentColor: string;
  sortOrder: number;
  modelsCount: number;
  boardsCount: number;
}

export interface AdminBvModel {
  id: number;
  brandId: number;
  name: string;
  slug: string;
  series: string;
  year: number;
  imageUrl: string;
  chipset: string;
  boardsCount: number;
  actualBoardsCount: number;
  isPublished: boolean;
  brandNameEn: string;
  brandNameAr: string;
  brandSlug: string;
  viewsCount: number;
  updatedAt: string;
}

export interface AdminBvBoard {
  id: number;
  modelId: number;
  modelName: string;
  modelSlug: string;
  brandId: number | null;
  brandSlug: string;
  brandNameEn: string;
  boardVersion: string;
  sideViews: string;
  status: string;
  accessLevel: string;
  dataUrl: string;
  sourceFormat: string;
  componentsCount: number;
  netsCount: number;
  isPublished: boolean;
  updatedAt: string;
}

export interface AdminBvAuditLog {
  id: number;
  adminUserId: number | null;
  adminEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  entityName: string;
  detailsJson: string;
  createdAt: string;
}

export interface BoardviewsAdminOverviewResponse {
  dashboard: AdminBvDashboard;
  brands: AdminBvBrand[];
  models: AdminBvModel[];
  boards: AdminBvBoard[];
  auditLogs: AdminBvAuditLog[];
}
