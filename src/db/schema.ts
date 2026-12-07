import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  role: text('role').notNull().default('student'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const courses = pgTable('courses', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  shortDesc: text('short_desc').notNull(),
  description: text('description').notNull(),
  duration: text('duration').notNull(),
  level: text('level').notNull(),
  price: integer('price').notNull(),
  currency: text('currency').notNull().default('ج.م'),
  instructorName: text('instructor_name').notNull(),
  instructorTitle: text('instructor_title').notNull(),
  imageUrl: text('image_url').notNull(),
  isFeatured: boolean('is_featured').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const lessons = pgTable('lessons', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  durationMinutes: integer('duration_minutes').notNull().default(20),
  sortOrder: integer('sort_order').notNull().default(1),
  videoUrl: text('video_url').notNull(),
  isFreePreview: boolean('is_free_preview').notNull().default(false),
  resourcesJson: text('resources_json').notNull().default('[]'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const enrollments = pgTable(
  'enrollments',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    courseId: integer('course_id')
      .references(() => courses.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('active'),
    enrolledAt: timestamp('enrolled_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('enrollments_user_course_idx').on(table.userId, table.courseId),
  ]
);

export const lessonProgress = pgTable(
  'lesson_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    courseId: integer('course_id')
      .references(() => courses.id, { onDelete: 'cascade' })
      .notNull(),
    lessonId: integer('lesson_id')
      .references(() => lessons.id, { onDelete: 'cascade' })
      .notNull(),
    completed: boolean('completed').notNull().default(true),
    completedAt: timestamp('completed_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('lesson_progress_user_lesson_idx').on(table.userId, table.lessonId),
  ]
);

export const brands = pgTable('brands', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  nameAr: text('name_ar').notNull(),
  nameEn: text('name_en').notNull().default(''),
  logoUrl: text('logo_url').notNull().default(''),
  tagline: text('tagline').notNull(),
  accentColor: text('accent_color').notNull().default('#2F6BFF'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const serverServices = pgTable('server_services', {
  id: serial('id').primaryKey(),
  brandId: integer('brand_id')
    .references(() => brands.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  serviceType: text('service_type').notNull(),
  priceLabel: text('price_label').notNull(),
  deliveryTime: text('delivery_time').notNull(),
  isPopular: boolean('is_popular').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull().default(''),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const coursesRelations = relations(courses, ({ many }) => ({
  lessons: many(lessons),
  enrollments: many(enrollments),
}));

export const lessonsRelations = relations(lessons, ({ one }) => ({
  course: one(courses, {
    fields: [lessons.courseId],
    references: [courses.id],
  }),
}));

export const brandsRelations = relations(brands, ({ many }) => ({
  services: many(serverServices),
}));

export const serverServicesRelations = relations(serverServices, ({ one }) => ({
  brand: one(brands, {
    fields: [serverServices.brandId],
    references: [brands.id],
  }),
}));

export const enrollmentsRelations = relations(enrollments, ({ one }) => ({
  user: one(users, {
    fields: [enrollments.userId],
    references: [users.id],
  }),
  course: one(courses, {
    fields: [enrollments.courseId],
    references: [courses.id],
  }),
}));

// Services Store Tables
export const serviceCategories = pgTable('service_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  iconName: text('icon_name').notNull().default('ShieldOff'),
  accentColor: text('accent_color').notNull().default('#2F6BFF'),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

export const storeServices = pgTable('services', {
  id: serial('id').primaryKey(),
  categoryId: integer('category_id')
    .references(() => serviceCategories.id, { onDelete: 'cascade' })
    .notNull(),
  brandId: integer('brand_id').references(() => brands.id, {
    onDelete: 'set null',
  }),
  brandName: text('brand_name').notNull().default('عام'),
  name: text('name').notNull(),
  shortDesc: text('short_desc').notNull(),
  fullDesc: text('full_desc').notNull(),
  serviceType: text('service_type').notNull(),
  priceEgp: integer('price_egp').notNull(),
  priceUsd: text('price_usd').notNull().default('0'),
  deliveryTime: text('delivery_time').notNull(),
  deliveryMinutes: integer('delivery_minutes').notNull().default(15),
  status: text('status').notNull().default('available'),
  isPopular: boolean('is_popular').notNull().default(false),
  requirementsJson: text('requirements_json').notNull().default('[]'),
  notes: text('notes').notNull().default(''),
  faqJson: text('faq_json').notNull().default('[]'),
  metadataJson: text('metadata_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  serviceId: integer('service_id')
    .references(() => storeServices.id, { onDelete: 'set null' }),
  serviceName: text('service_name').notNull(),
  categorySlug: text('category_slug').notNull(),
  inputValuesJson: text('input_values_json').notNull().default('{}'),
  paymentMethod: text('payment_method').notNull(),
  currency: text('currency').notNull().default('EGP'),
  amountEgp: integer('amount_egp').notNull(),
  amountUsd: text('amount_usd').notNull().default('0'),
  status: text('status').notNull().default('pending_review'),
  adminNotes: text('admin_notes').notNull().default(''),
  resultOutput: text('result_output').notNull().default(''),
  ownershipConfirmed: boolean('ownership_confirmed').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const wallets = pgTable('wallets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  balanceEgp: integer('balance_egp').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const transactions = pgTable('transactions', {
  id: serial('id').primaryKey(),
  walletId: integer('wallet_id')
    .references(() => wallets.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(),
  amountEgp: integer('amount_egp').notNull(),
  paymentMethod: text('payment_method').notNull().default('wallet'),
  description: text('description').notNull(),
  status: text('status').notNull().default('completed'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const serviceCategoriesRelations = relations(serviceCategories, ({ many }) => ({
  services: many(storeServices),
}));

export const storeServicesRelations = relations(storeServices, ({ one }) => ({
  category: one(serviceCategories, {
    fields: [storeServices.categoryId],
    references: [serviceCategories.id],
  }),
  brand: one(brands, {
    fields: [storeServices.brandId],
    references: [brands.id],
  }),
}));

// Phone Boardviews Tables
export const models = pgTable(
  'models',
  {
    id: serial('id').primaryKey(),
    brandId: integer('brand_id')
      .references(() => brands.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    series: text('series').notNull(),
    year: integer('year').notNull(),
    imageUrl: text('image_url').notNull().default(''),
    chipset: text('chipset').notNull(),
    boardsCount: integer('boards_count').notNull().default(1),
    isPublished: boolean('is_published').notNull().default(true),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('models_brand_slug_idx').on(table.brandId, table.slug)]
);

export const boards = pgTable('boards', {
  id: serial('id').primaryKey(),
  modelId: integer('model_id')
    .references(() => models.id, { onDelete: 'cascade' })
    .notNull(),
  boardVersion: text('board_version').notNull(),
  sideViews: text('side_views').notNull().default('["top","bottom"]'),
  status: text('status').notNull().default('available'),
  accessLevel: text('access_level').notNull().default('free'),
  dataUrl: text('data_url').notNull(),
  boardJson: text('board_json'),
  sourceFormat: text('source_format').notNull().default('demo'),
  componentsCount: integer('components_count').notNull().default(0),
  netsCount: integer('nets_count').notNull().default(0),
  isPublished: boolean('is_published').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const favorites = pgTable(
  'favorites',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    modelId: integer('model_id')
      .references(() => models.id, { onDelete: 'cascade' })
      .notNull(),
    boardId: integer('board_id').references(() => boards.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('favorites_user_model_idx').on(table.userId, table.modelId)]
);

export const recentViews = pgTable('recent_views', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  modelId: integer('model_id')
    .references(() => models.id, { onDelete: 'cascade' })
    .notNull(),
  boardId: integer('board_id').references(() => boards.id, {
    onDelete: 'set null',
  }),
  viewedAt: timestamp('viewed_at').defaultNow().notNull(),
});

export const modelNotes = pgTable('model_notes', {
  id: serial('id').primaryKey(),
  modelId: integer('model_id')
    .references(() => models.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  authorName: text('author_name').notNull(),
  authorRole: text('author_role').notNull().default('فني صيانة'),
  pinTag: text('pin_tag').notNull().default('عام'),
  title: text('title').notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  adminUserId: integer('admin_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  adminEmail: text('admin_email').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull().default(''),
  entityName: text('entity_name').notNull(),
  detailsJson: text('details_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const modelsRelations = relations(models, ({ one, many }) => ({
  brand: one(brands, {
    fields: [models.brandId],
    references: [brands.id],
  }),
  boards: many(boards),
  notes: many(modelNotes),
}));

export const boardsRelations = relations(boards, ({ one }) => ({
  model: one(models, {
    fields: [boards.modelId],
    references: [models.id],
  }),
}));

export const modelNotesRelations = relations(modelNotes, ({ one }) => ({
  model: one(models, {
    fields: [modelNotes.modelId],
    references: [models.id],
  }),
}));

// Phone Boardviews Access Control, Subscriptions & Credits
export const boardviewSubscriptions = pgTable('boardview_subscriptions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  planCode: text('plan_code').notNull(),
  planName: text('plan_name').notNull(),
  priceEgp: integer('price_egp').notNull(),
  paymentMethod: text('payment_method').notNull(),
  paymentReference: text('payment_reference').notNull().default(''),
  status: text('status').notNull().default('active'),
  startsAt: timestamp('starts_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const boardviewCredits = pgTable('boardview_credits', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  creditsBalance: integer('credits_balance').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const boardviewCreditPurchases = pgTable('boardview_credit_purchases', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  packCode: text('pack_code').notNull(),
  creditsAdded: integer('credits_added').notNull(),
  priceEgp: integer('price_egp').notNull(),
  paymentMethod: text('payment_method').notNull(),
  paymentReference: text('payment_reference').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const boardviewModelUnlocks = pgTable(
  'boardview_model_unlocks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    modelId: integer('model_id')
      .references(() => models.id, { onDelete: 'cascade' })
      .notNull(),
    creditsSpent: integer('credits_spent').notNull().default(1),
    unlockedAt: timestamp('unlocked_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('bv_unlocks_user_model_idx').on(table.userId, table.modelId),
  ]
);

export const boardviewDailyViews = pgTable('boardview_daily_views', {
  id: serial('id').primaryKey(),
  viewerKey: text('viewer_key').notNull(),
  viewDate: text('view_date').notNull(),
  boardId: integer('board_id')
    .references(() => boards.id, { onDelete: 'cascade' })
    .notNull(),
  modelId: integer('model_id')
    .references(() => models.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Connectivity-Based Boardview Graph Tables
export const circuits = pgTable(
  'circuits',
  {
    id: serial('id').primaryKey(),
    boardId: integer('board_id')
      .references(() => boards.id, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull(),
    nameAr: text('name_ar').notNull(),
    nameEn: text('name_en').notNull(),
    icon: text('icon').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [uniqueIndex('circuits_board_slug_idx').on(table.boardId, table.slug)]
);

export const sections = pgTable(
  'sections',
  {
    id: serial('id').primaryKey(),
    circuitId: integer('circuit_id')
      .references(() => circuits.id, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull(),
    nameAr: text('name_ar').notNull(),
    description: text('description').notNull().default(''),
    bboxJson: text('bbox_json').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [uniqueIndex('sections_circuit_slug_idx').on(table.circuitId, table.slug)]
);

export const components = pgTable(
  'components',
  {
    id: serial('id').primaryKey(),
    boardId: integer('board_id')
      .references(() => boards.id, { onDelete: 'cascade' })
      .notNull(),
    sectionId: integer('section_id').references(() => sections.id, {
      onDelete: 'set null',
    }),
    designator: text('designator').notNull(),
    type: text('type').notNull(),
    value: text('value').notNull().default(''),
    package: text('package').notNull().default(''),
    x: integer('x').notNull(),
    y: integer('y').notNull(),
    w: integer('w').notNull(),
    h: integer('h').notNull(),
    rotation: integer('rotation').notNull().default(0),
    side: text('side').notNull().default('top'),
    description: text('description').notNull().default(''),
    isKey: boolean('is_key').notNull().default(false),
  },
  (table) => [
    uniqueIndex('components_board_designator_idx').on(
      table.boardId,
      table.designator
    ),
  ]
);

export const nets = pgTable(
  'nets',
  {
    id: serial('id').primaryKey(),
    boardId: integer('board_id')
      .references(() => boards.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    kind: text('kind').notNull().default('signal'),
  },
  (table) => [uniqueIndex('nets_board_name_idx').on(table.boardId, table.name)]
);

export const pins = pgTable('pins', {
  id: serial('id').primaryKey(),
  componentId: integer('component_id')
    .references(() => components.id, { onDelete: 'cascade' })
    .notNull(),
  number: text('number').notNull(),
  netId: integer('net_id')
    .references(() => nets.id, { onDelete: 'cascade' })
    .notNull(),
  x: integer('x').notNull(),
  y: integer('y').notNull(),
  w: integer('w').notNull().default(8),
  h: integer('h').notNull().default(8),
  refValue: text('ref_value').notNull().default(''),
  badgeTone: text('badge_tone').notNull().default(''),
});

export const circuitsRelations = relations(circuits, ({ one, many }) => ({
  board: one(boards, {
    fields: [circuits.boardId],
    references: [boards.id],
  }),
  sections: many(sections),
}));

export const sectionsRelations = relations(sections, ({ one, many }) => ({
  circuit: one(circuits, {
    fields: [sections.circuitId],
    references: [circuits.id],
  }),
  components: many(components),
}));

export const componentsRelations = relations(components, ({ one, many }) => ({
  board: one(boards, {
    fields: [components.boardId],
    references: [boards.id],
  }),
  section: one(sections, {
    fields: [components.sectionId],
    references: [sections.id],
  }),
  pins: many(pins),
}));

export const netsRelations = relations(nets, ({ one, many }) => ({
  board: one(boards, {
    fields: [nets.boardId],
    references: [boards.id],
  }),
  pins: many(pins),
}));

export const pinsRelations = relations(pins, ({ one }) => ({
  component: one(components, {
    fields: [pins.componentId],
    references: [components.id],
  }),
  net: one(nets, {
    fields: [pins.netId],
    references: [nets.id],
  }),
}));

// Guest Checkout Orders (No login required)
export const guestOrders = pgTable('guest_orders', {
  id: serial('id').primaryKey(),
  ref: text('ref').notNull().unique(),
  lookupToken: text('lookup_token').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  status: text('status').notNull().default('awaiting_review'),
  statusHistoryJson: text('status_history_json').notNull().default('[]'),
  serviceId: integer('service_id').notNull(),
  serviceJson: text('service_json').notNull(),
  qty: integer('qty').notNull().default(1),
  total: integer('total').notNull(),
  method: text('method').notNull(),
  methodAccount: text('method_account').notNull(),
  fieldsJson: text('fields_json').notNull().default('[]'),
  whatsapp: text('whatsapp').notNull(),
  transferReference: text('transfer_reference').notNull(),
  transferSubmittedAt: timestamp('transfer_submitted_at').defaultNow().notNull(),
  notes: text('notes').notNull().default(''),
  clientIp: text('client_ip').notNull().default(''),
});






