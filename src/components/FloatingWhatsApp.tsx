import { MessageCircle } from 'lucide-react';

export function FloatingWhatsApp() {
  return (
    <a
      href={`https://wa.me/201001676476?text=${encodeURIComponent(
        'مرحباً، أرغب في الاستفسار عن كورسات وخدمات Soft Empire (إمبراطورية السوفت)'
      )}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="تواصل مع Soft Empire (إمبراطورية السوفت) عبر واتساب"
      title="تواصل مع Soft Empire (إمبراطورية السوفت) عبر واتساب"
      className="fixed bottom-5 left-5 z-40 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E] shadow-[var(--shadow)] hover:bg-[var(--brand-hover)] hover:scale-105 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
    >
      <MessageCircle className="h-6 w-6" />
    </a>
  );
}
