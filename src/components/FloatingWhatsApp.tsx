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
      className="fixed bottom-5 left-5 z-40 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500 text-white shadow-[0_10px_28px_-4px_rgba(16,185,129,0.65)] hover:bg-emerald-400 hover:scale-105 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
    >
      <MessageCircle className="h-6 w-6" />
    </a>
  );
}
