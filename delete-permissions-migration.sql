-- Migration: Independent delete permissions per managed section
-- Note: Do NOT auto-grant *.delete to staff accounts; admins get all automatically,
-- and staff members receive specific *.delete permissions only via /admin/users/:id/permissions.

INSERT OR IGNORE INTO permissions (key, group_ar, label_ar, description_ar, sort_order) VALUES
  ('services.delete', 'المتجر والسيرفرات', 'حذف أقسام وخدمات المتجر', 'حذف أقسام وخدمات المتجر نهائياً', 31),
  ('servers.delete', 'المتجر والسيرفرات', 'حذف سيرفرات الكتالوج', 'حذف خدمات سيرفرات الكتالوج نهائياً', 36),
  ('courses.delete', 'المحتوى والأكاديمية', 'حذف الكورسات', 'حذف الكورسات نهائياً من الأكاديمية', 41),
  ('lessons.delete', 'المحتوى والأكاديمية', 'حذف الدروس', 'حذف الدروس التعليمية نهائياً', 42),
  ('vulnerabilities.delete', 'المحتوى والأكاديمية', 'حذف فيديوهات الثغرات', 'حذف فيديوهات مكتبة الثغرات نهائياً', 46),
  ('brands.delete', 'المتجر والسيرفرات', 'حذف الماركات', 'حذف الماركات في الكتالوج والمخططات نهائياً', 51),
  ('boardviews.delete', 'المخططات', 'حذف الموديلات والمخططات (Boardviews)', 'حذف موديلات ولوحات المخططات نهائياً', 52),
  ('maintenance.delete', 'المحتوى والأكاديمية', 'حذف أعطال الصيانة', 'حذف أعطال الصيانة نهائياً', 56),
  ('site_videos.delete', 'المحتوى والأكاديمية', 'حذف فيديوهات الموقع', 'حذف فيديوهات الموقع الخاصة نهائياً', 59),
  ('isp_videos.delete', 'المحتوى والأكاديمية', 'حذف فيديوهات isp', 'حذف فيديوهات قسم isp نهائياً', 59);
