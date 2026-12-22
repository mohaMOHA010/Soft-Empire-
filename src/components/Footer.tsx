import { Mail, MapPin, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';

export function Footer({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user, dbUser, hasAnyPermission } = useAuth();
  const canAccessAdminPanel =
    user?.role === 'admin' ||
    dbUser?.role === 'admin' ||
    (user?.role === 'staff' &&
      hasAnyPermission(
        'orders.view',
        'boardviews.manage',
        'videos.manage',
        'maintenance.manage',
        'site_videos.manage',
        'isp_videos.manage',
        'support.manage',
        'services.manage',
        'courses.manage',
        'servers.manage',
        'users.manage',
        'audit.view'
      ));

  return (
    <footer className="se-theme-transition mt-24 border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-1 space-y-4">
            <BrandLogo size="footer" />
            <p className="text-sm leading-7 text-[var(--text-muted)]">
              منصة Soft Empire (إمبراطورية السوفت) المتخصصة في تأهيل مهندسي وفنيي صيانة الهواتف الذكية في مصر والشرق الأوسط عبر معامل مجهزة وبرامج أونلاين احترافية.
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold text-[var(--ink)]">المسارات التدريبية</h4>
            <ul className="space-y-2.5 text-sm text-[var(--text-muted)]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/courses/software-online')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  سوفت وير الموبايل أونلاين
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/courses/software-offline')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  سوفت وير الموبايل أوفلاين
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/courses/mobile-hardware')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  هارد وير الموبايل
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/courses/mobile-servers')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  سيرفرات الهواتف المحمولة
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold text-[var(--ink)]">روابط المنصة</h4>
            <ul className="space-y-2.5 text-sm text-[var(--text-muted)]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/services')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  متجر الخدمات الرقمية
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/vulnerabilities')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  مكتبة الثغرات وحماية الأجهزة
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/maintenance')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  أعطال الصيانة والشروحات العملية
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/site-videos')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  فيديوهات خاصة بالموقع
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/isp')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  isp
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/servers')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  كتالوج السيرفرات والماركات
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/boardviews')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  مخططات الهواتف المحمولة
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  لوحة الطالب
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/about')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  عن Soft Empire والمعامل
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/contact')}
                  className="cursor-pointer hover:text-[var(--link-and-active)] transition-colors"
                >
                  تواصل معنا
                </button>
              </li>
              {canAccessAdminPanel && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('/admin')}
                    className="cursor-pointer font-semibold text-[var(--link-and-active)] hover:text-[var(--brand-hover)] transition-colors"
                  >
                    لوحة الإدارة
                  </button>
                </li>
              )}
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold text-[var(--ink)]">المقر والتواصل</h4>
            <ul className="space-y-3 text-sm text-[var(--text-muted)]">
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[var(--link-and-active)] shrink-0 mt-1" />
                <span>مصر - كفر الشيخ - مدينة دسوق</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-[var(--link-and-active)] shrink-0" />
                <span dir="ltr" className="font-mono tabular-nums">+20 10 01676476</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[var(--link-and-active)] shrink-0" />
                <span dir="ltr">softe487@gmail.com</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-[var(--divider)] pt-6 text-xs text-[var(--text-muted)]">
          <div className="flex items-center justify-center text-center">
            <p>© {new Date().getFullYear()} Soft Empire - إمبراطورية السوفت. جميع الحقوق محفوظة.</p>
          </div>
          <p className="text-center text-[var(--text-muted)]">
            المحتوى تعليمي لحماية جهازك، والملكية لأصحاب الفيديوهات على يوتيوب.
          </p>
        </div>
      </div>
    </footer>
  );
}
