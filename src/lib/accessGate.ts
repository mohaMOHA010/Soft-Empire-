import { ACCESS_GATE, type AccessGateSection } from '../config/access';

export function requireAuth(
  section: AccessGateSection,
  isAuthenticated: boolean,
  onNavigate: (path: string, options?: { replace?: boolean }) => void,
  nextPath?: string
): boolean {
  if (!ACCESS_GATE[section]) {
    return true;
  }
  if (isAuthenticated) {
    return true;
  }
  const targetNext =
    nextPath ||
    (typeof window !== 'undefined'
      ? window.location.pathname + window.location.search
      : '/');
  onNavigate(`/login?next=${encodeURIComponent(targetNext)}`);
  return false;
}
