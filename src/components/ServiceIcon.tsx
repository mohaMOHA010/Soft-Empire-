import {
  Cloud,
  CloudOff,
  Cpu,
  Fingerprint,
  Gamepad2,
  KeyRound,
  Layers,
  LockKeyhole,
  MonitorDown,
  Radio,
  SearchCheck,
  ShieldOff,
  Signal,
  Smartphone,
  Terminal,
  Unlock,
  Wrench,
} from 'lucide-react';

export function ServiceCategoryIcon({
  name,
  className = 'h-5 w-5',
  color,
}: {
  name: string;
  className?: string;
  color?: string;
}) {
  const style = color ? { color } : undefined;
  switch (name) {
    case 'Wrench':
      return <Wrench className={className} style={style} />;
    case 'KeyRound':
      return <KeyRound className={className} style={style} />;
    case 'Smartphone':
      return <Smartphone className={className} style={style} />;
    case 'SearchCheck':
      return <SearchCheck className={className} style={style} />;
    case 'Signal':
      return <Signal className={className} style={style} />;
    case 'ShieldOff':
      return <ShieldOff className={className} style={style} />;
    case 'Gamepad2':
      return <Gamepad2 className={className} style={style} />;
    case 'Unlock':
      return <Unlock className={className} style={style} />;
    case 'Fingerprint':
      return <Fingerprint className={className} style={style} />;
    case 'LockKeyhole':
      return <LockKeyhole className={className} style={style} />;
    case 'Radio':
      return <Radio className={className} style={style} />;
    case 'MonitorDown':
      return <MonitorDown className={className} style={style} />;
    case 'CloudOff':
      return <CloudOff className={className} style={style} />;
    case 'Cloud':
      return <Cloud className={className} style={style} />;
    case 'Terminal':
      return <Terminal className={className} style={style} />;
    case 'Cpu':
      return <Cpu className={className} style={style} />;
    default:
      return <Layers className={className} style={style} />;
  }
}

export const STORE_SECTION_CARDS = [
  {
    slug: 'frp',
    name: 'خدمات FRP',
    description:
      'إزالة حماية حساب جوجل لأشهر ماركات أندرويد وإصدارات الأمان الحديثة.',
    iconName: 'ShieldOff',
    accentColor: '#2F6BFF',
  },
  {
    slug: 'icloud',
    name: 'خدمات iCloud',
    description:
      'تقارير GSX وفحص حالة Find My iPhone وتفعيل الخدمات الرسمية لأبل.',
    iconName: 'Cloud',
    accentColor: '#22D3EE',
  },
  {
    slug: 'unlock',
    name: 'خدمات فك الشفرة',
    description:
      'فتح شبكات الاتصال الدولية Carrier Unlock لجميع الأجهزة المستوردة.',
    iconName: 'KeyRound',
    accentColor: '#8B5CF6',
  },
  {
    slug: 'software-tools',
    name: 'تفعيلات أدوات السوفت وير',
    description:
      'تفعيل اشتراكات UnlockTool و Chimera و Pandora وغيرها يومي وشهري وسنوي.',
    iconName: 'Terminal',
    accentColor: '#10B981',
  },
  {
    slug: 'hardware-tools',
    name: 'تفعيلات أدوات الهارد وير',
    description:
      'تفعيل مخططات Borneo و ZXW وبوكسات الذواكر ومبرمجات الشاشات.',
    iconName: 'Cpu',
    accentColor: '#F59E0B',
  },
  {
    slug: 'gaming-cards',
    name: 'شحن الألعاب والبطاقات',
    description:
      'شحن فوري لشدات ببجي وفري فاير وبطاقات جوجل بلاي وأبل وستيم.',
    iconName: 'Gamepad2',
    accentColor: '#EC4899',
  },
];
