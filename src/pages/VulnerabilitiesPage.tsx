import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { applySeoMetadata } from '../lib/seo';

export interface VulnerabilityVideo {
  id: string;
  t: string;
  s: number;
  d: string;
  th: string;
  sh: boolean;
  c: string;
  b: string;
  k: string;
  l: string;
  g: string[];
  p: boolean;
}

export const VIDEOS: VulnerabilityVideo[] = [
{"id":"J7qECNhPqBY","t":"Samsung All MTK FRP Unlock Tool | 1 Click FRP Bypass | Samsung MTK FRP Remove 2026 🔥 #cracked","s":59,"d":"2026-12-04","th":"https://i.ytimg.com/vi/J7qECNhPqBY/maxresdefault.jpg","sh":true,"c":"android","b":"samsung","k":"unlock_tool","l":"en","g":["samsung","android","unlock_tool","shorts"],"p":true},
{"id":"tcCkZ-EghKA","t":"🚀 All OPPO FRP Unlock 2026 🔥 | Latest Security Patch | All Models Supported AMT Tool","s":346,"d":"2026-11-27","th":"https://i.ytimg.com/vi/tcCkZ-EghKA/maxresdefault.jpg","sh":false,"c":"android","b":"oppo","k":"frp_bypass","l":"en","g":["oppo","android","frp_bypass"],"p":true},
{"id":"8sIY2B6DX6Y","t":"iOS 26.6 New iCloud Bypass Method | Activation Lock Update & Free Guide","s":590,"d":"2026-08-05","th":"https://i.ytimg.com/vi/8sIY2B6DX6Y/maxresdefault.jpg","sh":false,"c":"ios","b":"apple","k":"activation_lock","l":"en","g":["apple","ios","activation_lock"],"p":true},
{"id":"H44lFJ-MO0E","t":"a14 a145f u14 frp bypass unlock tools 😲","s":14,"d":"2026-07-13","th":"https://i.ytimg.com/vi/H44lFJ-MO0E/maxresdefault.jpg","sh":true,"c":"android","b":"samsung","k":"unlock_tool","l":"en","g":["samsung","android","unlock_tool","shorts"],"p":true},
{"id":"ATYLblWADyI","t":"🔥 OPPO Reno 15 5G FRP Bypass Android 15/16 Without PC | New Method 2026 ✅FINALLY! OPPO FRP Unlock","s":233,"d":"2026-07-13","th":"https://i.ytimg.com/vi/ATYLblWADyI/maxresdefault.jpg","sh":false,"c":"android","b":"oppo","k":"frp_bypass","l":"en","g":["oppo","android","frp_bypass","android 15","no pc"],"p":true},
{"id":"1DNjqVvwGYY","t":"All Samsung A07 FRP Unlocktool / Android 16 Bypass 2026","s":346,"d":"2026-06-22","th":"https://i.ytimg.com/vi/1DNjqVvwGYY/maxresdefault.jpg","sh":false,"c":"android","b":"samsung","k":"unlock_tool","l":"en","g":["samsung","android","unlock_tool","android 16"],"p":true},
{"id":"Dx5PTyiz2rI","t":"Oppo A57 CPH 2387 Frp with unlock tool 🔥 2026","s":15,"d":"2026-06-05","th":"https://i.ytimg.com/vi/Dx5PTyiz2rI/maxresdefault.jpg","sh":true,"c":"android","b":"oppo","k":"unlock_tool","l":"en","g":["oppo","android","unlock_tool","shorts"],"p":true},
{"id":"VoYGJ8eVzPA","t":"Oppo A6x FRP unlock tool CPH2819 FRP UNLOCK TOOL frp oppo a6x via unlocktool #frp #fyp #unlocktool","s":11,"d":"2026-06-03","th":"https://i.ytimg.com/vi/VoYGJ8eVzPA/maxresdefault.jpg","sh":true,"c":"android","b":"oppo","k":"unlock_tool","l":"en","g":["oppo","android","unlock_tool","shorts"],"p":true},
{"id":"PDKuYRvX2Hc","t":"OPPO A5 / A5i / A5 Pro FRP Bypass 2026 | Android 14/15 | Google Account Remove | Without PC","s":631,"d":"2026-03-25","th":"https://i.ytimg.com/vi/PDKuYRvX2Hc/maxresdefault.jpg","sh":false,"c":"android","b":"oppo","k":"frp_bypass","l":"en","g":["oppo","android","frp_bypass","android 14","no pc"],"p":true},
{"id":"LprZK4J5dE8","t":"All Oppo Android 15 Frp Remove 2026 || Oppo Game Over FRP Android 15✅ New Method 2026 ( Without PC )","s":401,"d":"2026-01-15","th":"https://i.ytimg.com/vi/LprZK4J5dE8/maxresdefault.jpg","sh":false,"c":"android","b":"oppo","k":"frp_bypass","l":"en","g":["oppo","android","frp_bypass","android 15","no pc"],"p":true},
{"id":"yqdH9S1dYX8","t":"Redmi 13C 5G Android 14/15 Frp Bypass | Redmi 13C Google Account Remove Easy Method 2026 Working","s":206,"d":"2026-01-11","th":"https://i.ytimg.com/vi/yqdH9S1dYX8/hqdefault.jpg","sh":false,"c":"android","b":"xiaomi","k":"frp_bypass","l":"en","g":["xiaomi","android","frp_bypass","android 14"],"p":true},
{"id":"wJxOv6Bo7oM","t":"Vivo V30 Frp Bypass Android 15 || Vivo V30 Frp Unlock Without PC || Vivo Easy share Not working","s":592,"d":"2025-11-27","th":"https://i.ytimg.com/vi/wJxOv6Bo7oM/maxresdefault.jpg","sh":false,"c":"android","b":"vivo","k":"frp_bypass","l":"en","g":["vivo","android","frp_bypass","android 15","no pc"],"p":true},
{"id":"n7PLD4qRUVo","t":"All Realme Android 15 Frp Unlock/Bypass Without PC - Fix Relock FRP After Reset/Google Ac Not Login","s":879,"d":"2025-10-27","th":"https://i.ytimg.com/vi/n7PLD4qRUVo/maxresdefault.jpg","sh":false,"c":"android","b":"realme","k":"frp_bypass","l":"en","g":["realme","android","frp_bypass","android 15","no pc"],"p":true},
{"id":"tgqUpJiJzxk","t":"Samsung Galaxy A07 Google Account Remove 🆕 Method 💯 Done 👍✅ Samsung A07 Frp Unlock Android 15","s":491,"d":"2025-10-19","th":"https://i.ytimg.com/vi/tgqUpJiJzxk/maxresdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass","android 15"],"p":true},
{"id":"TlHbrwPUYyc","t":"OPPO A16 ( CPH 2269 ) Frp Bypass Unlock Tool 100% Done #foryou #shorts #frp #unlocktool #userlock","s":28,"d":"2025-09-06","th":"https://i.ytimg.com/vi/TlHbrwPUYyc/maxresdefault.jpg","sh":true,"c":"android","b":"oppo","k":"unlock_tool","l":"en","g":["oppo","android","unlock_tool","shorts"],"p":true},
{"id":"_CMy1X7f9nU","t":"oppo A54 pin pattern frp unlock by unlock tool 100 % done","s":11,"d":"2025-08-31","th":"https://i.ytimg.com/vi/_CMy1X7f9nU/maxresdefault.jpg","sh":true,"c":"android","b":"oppo","k":"unlock_tool","l":"en","g":["oppo","android","unlock_tool","shorts"],"p":true},
{"id":"H03bKHAr614","t":"Oppo A16 Google bypass by unlocktool through Test point.#cytmentor #tech #icloudbypasstool","s":15,"d":"2025-08-25","th":"https://i.ytimg.com/vi/H03bKHAr614/maxresdefault.jpg","sh":true,"c":"android","b":"oppo","k":"unlock_tool","l":"en","g":["oppo","android","unlock_tool","shorts"],"p":true},
{"id":"qH9tMMWl1A0","t":"Oppo A5 2020 ( CPH1933 ) Frp Bypass Unlock Tool 100%Done #shorts #foryou #frp #userlock #unlocktool","s":38,"d":"2025-08-15","th":"https://i.ytimg.com/vi/qH9tMMWl1A0/maxresdefault.jpg","sh":true,"c":"android","b":"oppo","k":"unlock_tool","l":"en","g":["oppo","android","unlock_tool","shorts"],"p":true},
{"id":"hw0qdC4RxGk","t":"Oppo A15 ( CPH2185 )Userlock And Frp Bypass Unlock Tool 100% Done #shorts #unlocktool #userlock #frp","s":18,"d":"2025-06-25","th":"https://i.ytimg.com/vi/hw0qdC4RxGk/maxresdefault.jpg","sh":true,"c":"android","b":"oppo","k":"unlock_tool","l":"en","g":["oppo","android","unlock_tool","shorts"],"p":true},
{"id":"BgI_vP3RSzA","t":"Samsung A02 FRP Bypass Without PC | Android 11/12 Google Account Unlock | TalkBack Not Working","s":298,"d":"2024-11-23","th":"https://i.ytimg.com/vi/BgI_vP3RSzA/maxresdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass","android 11","no pc"],"p":true},
{"id":"327p93NYNuA","t":"oppo a18 frp remove unlocktool 💯 #smartphone #tech #shorts","s":12,"d":"2024-09-10","th":"https://i.ytimg.com/vi/327p93NYNuA/maxresdefault.jpg","sh":true,"c":"android","b":"oppo","k":"unlock_tool","l":"en","g":["oppo","android","unlock_tool","shorts"],"p":true},
{"id":"9bqP88B_nlU","t":"Vivo Y20 FRP Bypass Android 12 without PC, Vivo V2027 FRP Bypass, Vivo Y20 Google Account Remove","s":432,"d":"2024-05-07","th":"https://i.ytimg.com/vi/9bqP88B_nlU/maxresdefault.jpg","sh":false,"c":"android","b":"vivo","k":"frp_bypass","l":"en","g":["vivo","android","frp_bypass","android 12","no pc"],"p":true},
{"id":"wQm4mnHkdrc","t":"Vivo V20 SE FRP Google Account Lock Remove Android 12 Without Pc 2023 FRP Unlock","s":664,"d":"2023-06-21","th":"https://i.ytimg.com/vi/wQm4mnHkdrc/maxresdefault.jpg","sh":false,"c":"android","b":"vivo","k":"frp_bypass","l":"en","g":["vivo","android","frp_bypass","android 12","no pc"],"p":true},
{"id":"oARhsaUZUy0","t":"oppo all model Google account remove/frp bypass 100%","s":34,"d":"2023-06-07","th":"https://i.ytimg.com/vi/oARhsaUZUy0/maxresdefault.jpg","sh":true,"c":"android","b":"oppo","k":"frp_bypass","l":"en","g":["oppo","android","frp_bypass","shorts"],"p":true},
{"id":"JwGou2GyOsY","t":"Without Pc - Samsung A20s Frp Bypass | SM-A207F U4 Frp Unlock (Clear Data Not Supported) Android 11","s":972,"d":"2023-04-12","th":"https://i.ytimg.com/vi/JwGou2GyOsY/maxresdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass","android 11","no pc"],"p":true},
{"id":"RYy0cjt78oU","t":"الخروج الآمن مؤقت من المنظومة ويمكن العودة مرة اخري دون عناء .A7 T505n  تابلت الثانوية العامة الجديد","s":888,"d":"2023-03-26","th":"https://i.ytimg.com/vi/RYy0cjt78oU/maxresdefault.jpg","sh":false,"c":"android","b":"samsung","k":"account_lock","l":"ar","g":["samsung","android","account_lock"],"p":true},
{"id":"ElbHc5Azwhw","t":"بدون سيرفر او فك الجهازGalaxy A20s A207F U3 FRP Bypass No PC Notification Bar- Package Disable Pro","s":3027,"d":"2023-01-24","th":"https://i.ytimg.com/vi/ElbHc5Azwhw/maxresdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"ar","g":["samsung","android","frp_bypass","android 11","no pc"],"p":true},
{"id":"7jCEreOrBkw","t":"Infinix Hot 11/11 Play FRP Bypass Android 11 2022 Without Computer | Infinix X662B Google Account","s":707,"d":"2022-06-02","th":"https://i.ytimg.com/vi/7jCEreOrBkw/maxresdefault.jpg","sh":false,"c":"android","b":"infinix","k":"unlock_tool","l":"en","g":["infinix","android","unlock_tool","android 11"],"p":true},
{"id":"3Yz43fksbh4","t":"All Xiaomi MIUI 13 Android12 Frp Bypass | تخطي حساب جوجل بعد فورمات لجميع اجهزة شاومي","s":686,"d":"2022-05-09","th":"https://i.ytimg.com/vi/3Yz43fksbh4/maxresdefault.jpg","sh":false,"c":"android","b":"xiaomi","k":"frp_bypass","l":"ar","g":["xiaomi","android","frp_bypass","android 12"],"p":true},
{"id":"dGHKHIcNkRg","t":"FRP Unlock 2022 - All SAMSUNG Devices [Android 11/12] Without Knox, No Alliance Shield-No Test Point","s":1312,"d":"2022-04-23","th":"https://i.ytimg.com/vi/dGHKHIcNkRg/hqdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass","android 10","android 11"],"p":true},
{"id":"ubHhq-6zb4o","t":"Samsung A12 FRP Bypass Android 11/12  Without PC | New Method 2024","s":556,"d":"2022-03-10","th":"https://i.ytimg.com/vi/ubHhq-6zb4o/maxresdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass","android 11","android 13","no pc"],"p":true},
{"id":"wsgWI4zB4Qg","t":"Samsung A71 (A715f) Frp bypass done 100% android 11 U6 binary | 2022 | TECH City","s":647,"d":"2022-02-26","th":"https://i.ytimg.com/vi/wsgWI4zB4Qg/maxresdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass","android 11"],"p":true},
{"id":"BocNQSOL9yw","t":"تخطي حساب جوجل هواوي Y 9 prime 2019 بدون كمبيوتر ثغرة شغالة 100%  Frp Huawei y 9 prime 2019 2021","s":664,"d":"2021-11-26","th":"https://i.ytimg.com/vi/BocNQSOL9yw/hqdefault.jpg","sh":false,"c":"android","b":"huawei","k":"frp_bypass","l":"ar","g":["huawei","android","frp_bypass","no pc"],"p":true},
{"id":"AzP1aWfz6mQ","t":"ثغرة جديدة لحذف حساب جوجل اخر حماية samsung frp bypass android 11 - 2021","s":782,"d":"2021-09-14","th":"https://i.ytimg.com/vi/AzP1aWfz6mQ/maxresdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"ar","g":["samsung","android","frp_bypass","android 11"],"p":true},
{"id":"ExIp7SKSbB0","t":"تخطى حساب جوجل هواوى واى 9 اس اندرويد 10 | FRP Huawei Y9S STK-L21 Android 10 C185 Downgrade","s":1450,"d":"2021-04-03","th":"https://i.ytimg.com/vi/ExIp7SKSbB0/hqdefault.jpg","sh":false,"c":"android","b":"huawei","k":"frp_bypass","l":"ar","g":["huawei","android","frp_bypass","android 10"],"p":true},
{"id":"oG880e8iQV4","t":"REMOVE ALL HUAWEI ID ANDROID 10 EMUI 10 MATE 30 PRO P30 MATE 30 DONE HOW  FIX LAST SECURITY BYPASS","s":972,"d":"2020-03-14","th":"https://i.ytimg.com/vi/oG880e8iQV4/hqdefault.jpg","sh":false,"c":"android","b":"huawei","k":"account_lock","l":"en","g":["huawei","android","account_lock","android 10"],"p":true},
{"id":"OP_tOCkpBZg","t":"a10 a10s a20 a20s a30 a30s a50 a50s a70 a70s frp","s":686,"d":"2020-03-02","th":"https://i.ytimg.com/vi/OP_tOCkpBZg/hqdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass"],"p":true},
{"id":"4R-PQpjmZOQ","t":"Bypass FRP Samsung S10e & S10 & S10 Plus | U4 Android 10","s":365,"d":"2020-02-23","th":"https://i.ytimg.com/vi/4R-PQpjmZOQ/hqdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass","android 10"],"p":true},
{"id":"e5tigwDkzGY","t":"Huawei Y5 2019 ( AMN-LX9, L29, LX2, LX3 ) حذف جوجل اكونت FRP Bypass EMUI 9.1.0 _Done _100%","s":457,"d":"2020-01-11","th":"https://i.ytimg.com/vi/e5tigwDkzGY/maxresdefault.jpg","sh":false,"c":"android","b":"huawei","k":"frp_bypass","l":"ar","g":["huawei","android","frp_bypass","android 9.0"],"p":true},
{"id":"VL4FdfEtDnA","t":"Bypass FRP Google Account Huawei Emui 9.1 without PC method Safe Mode","s":304,"d":"2019-08-21","th":"https://i.ytimg.com/vi/VL4FdfEtDnA/hqdefault.jpg","sh":false,"c":"android","b":"huawei","k":"frp_bypass","l":"en","g":["huawei","android","frp_bypass","no pc"],"p":true},
{"id":"3qMaOF-GqdU","t":"REMOVE HUAWEI ID MATE 20X EVR-AL00 NEW METODE 2019","s":248,"d":"2019-06-19","th":"https://i.ytimg.com/vi/3qMaOF-GqdU/hqdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass"],"p":true},
{"id":"iaD1XOiIkvw","t":"Google FRP bypass on | HUAWEI Y9 2019-Security Patch: Feb2019| تخطي حساب جوجل بعد الفورمات على جهاز","s":615,"d":"2019-04-14","th":"https://i.ytimg.com/vi/iaD1XOiIkvw/maxresdefault.jpg","sh":false,"c":"android","b":"huawei","k":"frp_bypass","l":"ar","g":["huawei","android","frp_bypass","android 8.1"],"p":true},
{"id":"Zv7Ztgu_Ess","t":"Bypass Huawei Y5 prime o Y5 2018 o como quitar cuenta google Y5 2018","s":911,"d":"2018-11-06","th":"https://i.ytimg.com/vi/Zv7Ztgu_Ess/hqdefault.jpg","sh":false,"c":"android","b":"huawei","k":"account_lock","l":"es","g":["huawei","android","account_lock"],"p":true},
{"id":"cMzE4ZWEGdY","t":"Huawei Mate 10 Lite (RNE-L21) Android 8.0.0 FRP/Google Bypass | RNE-L21 8.0.0.332 (C185) Method 2","s":645,"d":"2018-11-05","th":"https://i.ytimg.com/vi/cMzE4ZWEGdY/maxresdefault.jpg","sh":false,"c":"android","b":"huawei","k":"frp_bypass","l":"en","g":["huawei","android","frp_bypass","android 8.0"],"p":true},
{"id":"d3fYXiMRYC8","t":"SAMSUNG S8 Plus SM-G955F 8.0 FRP Unlock GOOGLE ACCOUNT REMOVE","s":417,"d":"2018-06-07","th":"https://i.ytimg.com/vi/d3fYXiMRYC8/maxresdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass"],"p":true},
{"id":"Q5kuNmiEDM0","t":"Bypass Google Account Samsung Android  7.x.x All Samsunsg phones Update  2017","s":973,"d":"2017-08-03","th":"https://i.ytimg.com/vi/Q5kuNmiEDM0/hqdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass","android 7"],"p":true},
{"id":"UhKxZWz27qg","t":"Bypass Google Account Sony Xperia Android 7.0 Nougat Remove FRP","s":721,"d":"2017-06-24","th":"https://i.ytimg.com/vi/UhKxZWz27qg/maxresdefault.jpg","sh":false,"c":"android","b":"sony","k":"frp_bypass","l":"en","g":["sony","android","frp_bypass","android 7.0"],"p":true},
{"id":"eQ1fmM32fy8","t":"تخطي كوكل اكونت اصدار 6 ومافوق","s":199,"d":"2017-03-18","th":"https://i.ytimg.com/vi/eQ1fmM32fy8/hqdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"ar","g":["samsung","android","frp_bypass"],"p":true},
{"id":"p_X2Y23lVFY","t":"[EASY STEPS] Remove / Bypass Google Account (FRP) For Samsung Galaxy Device","s":529,"d":"2016-09-23","th":"https://i.ytimg.com/vi/p_X2Y23lVFY/maxresdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass"],"p":true},
{"id":"aslfDwd0YwE","t":"ByPass Google Account For J7 / J5 6.0.1 and Rest FRP Marshmallow","s":566,"d":"2016-08-26","th":"https://i.ytimg.com/vi/aslfDwd0YwE/maxresdefault.jpg","sh":false,"c":"multi","b":"generic","k":"frp_bypass","l":"en","g":["generic","multi","frp_bypass"],"p":true},
{"id":"McQbcCHN3b0","t":"July 2016 - Samsung Galaxy / S7 Edge FRP Bypass Google Lock Bypass (Clear Data Method)","s":801,"d":"2016-07-09","th":"https://i.ytimg.com/vi/McQbcCHN3b0/maxresdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass"],"p":true},
{"id":"DvJFZOPFK2w","t":"SAMSUNG J320H AND J320F BYPASS GOOGLE ACOUNT 2016 REMOVE FRP","s":616,"d":"2016-06-25","th":"https://i.ytimg.com/vi/DvJFZOPFK2w/hqdefault.jpg","sh":false,"c":"android","b":"samsung","k":"frp_bypass","l":"en","g":["samsung","android","frp_bypass"],"p":true},
{"id":"23fXAcnPUfE","t":"google verification lock remove(frp lock remove )","s":180,"d":"2016-01-30","th":"https://i.ytimg.com/vi/23fXAcnPUfE/maxresdefault.jpg","sh":false,"c":"multi","b":"generic","k":"frp_bypass","l":"en","g":["generic","multi","frp_bypass"],"p":true}
];

type SortOption = 'newest' | 'oldest' | 'longest' | 'shortest' | 'alpha';

type FilterGroupKey = 'c' | 'b' | 'k' | 't' | 'l';

interface FilterState {
  c: string[];
  b: string[];
  k: string[];
  t: string[];
  l: string[];
}

const EMPTY_FILTERS: FilterState = {
  c: [],
  b: [],
  k: [],
  t: [],
  l: [],
};

const SORT_LABELS: Array<{ value: SortOption; label: string }> = [
  { value: 'newest', label: 'الأحدث' },
  { value: 'oldest', label: 'الأقدم' },
  { value: 'longest', label: 'الأطول' },
  { value: 'shortest', label: 'الأقصر' },
  { value: 'alpha', label: 'أبجدي' },
];

const STAGGER_DELAY_CLASSES = [
  'delay-0',
  'delay-[40ms]',
  'delay-[80ms]',
  'delay-[120ms]',
  'delay-[160ms]',
  'delay-[200ms]',
  'delay-[240ms]',
  'delay-[280ms]',
] as const;

const LEGAL_NOTICE_TEXT =
  'هذا القسم مكتبة تعليمية لفيديوهات منشورة على يوتيوب تشرح الثغرات وطرق حماية الأجهزة، والمحتوى ملك أصحابه ويُعرض من خلال مشغل يوتيوب الرسمي. لا نقدم أدوات أو برامج أو خطوات تنفيذ.';

function normalizeChar(ch: string): string {
  if (ch === 'أ' || ch === 'إ' || ch === 'آ') return 'ا';
  if (ch === 'ة') return 'ه';
  if (ch === 'ى') return 'ي';
  if (/[\u064B-\u065F\u0670\u0640]/.test(ch)) return '';
  return ch.toLowerCase();
}

function normalizeText(input: string): string {
  let out = '';
  for (const ch of input) {
    out += normalizeChar(ch);
  }
  return out.replace(/\s+/g, ' ').trim();
}

const RAW_ALIAS_ENTRIES: Array<{ en: string; aliases: string[] }> = [
  { en: 'samsung', aliases: ['سامسونج'] },
  { en: 'huawei', aliases: ['هواوي', 'هواوى'] },
  { en: 'oppo', aliases: ['أوبو', 'اوبو'] },
  { en: 'vivo', aliases: ['فيفو'] },
  { en: 'xiaomi', aliases: ['شاومي'] },
  { en: 'realme', aliases: ['ريلمي'] },
  { en: 'infinix', aliases: ['إنفينكس', 'انفينكس'] },
  { en: 'sony', aliases: ['سوني'] },
  { en: 'apple', aliases: ['آيفون', 'ايفون', 'ابل'] },
  { en: 'short', aliases: ['شورتس', 'شورت'] },
  {
    en: 'frp',
    aliases: ['تجاوز', 'فتح', 'ازالة', 'إزالة', 'فرمتة', 'فرمطة', 'فورمات'],
  },
  { en: 'unlock', aliases: ['فتح', 'قفل'] },
  { en: 'account_lock', aliases: ['قفل الحساب'] },
  { en: 'activation_lock', aliases: ['قفل التنشيط', 'آيكلاود', 'ايكلاود'] },
];

const ALIAS_TOKEN_MAP: Map<string, string[]> = (() => {
  const map = new Map<string, string[]>();
  for (const entry of RAW_ALIAS_ENTRIES) {
    for (const rawAlias of entry.aliases) {
      const normAlias = normalizeText(rawAlias);
      if (!normAlias) continue;
      const existing = map.get(normAlias) ?? [];
      if (!existing.includes(entry.en)) {
        existing.push(entry.en);
      }
      map.set(normAlias, existing);
    }
  }
  return map;
})();

interface QueryTerm {
  rawWord: string;
  matchTokens: string[];
}

function buildQueryTerms(query: string): QueryTerm[] {
  const norm = normalizeText(query);
  if (!norm) return [];
  const rawWords = norm.split(' ').filter(Boolean);
  const terms: QueryTerm[] = [];

  for (let i = 0; i < rawWords.length; i++) {
    if (i + 1 < rawWords.length) {
      const twoWord = `${rawWords[i]} ${rawWords[i + 1]}`;
      const phraseAliases = ALIAS_TOKEN_MAP.get(twoWord);
      if (phraseAliases && phraseAliases.length > 0) {
        terms.push({
          rawWord: twoWord,
          matchTokens: [twoWord, ...phraseAliases],
        });
        i += 1;
        continue;
      }
    }

    const w = rawWords[i];
    const wordAliases = ALIAS_TOKEN_MAP.get(w) ?? [];
    const matchTokens = [w];
    for (const tok of wordAliases) {
      if (!matchTokens.includes(tok)) matchTokens.push(tok);
    }
    terms.push({
      rawWord: w,
      matchTokens,
    });
  }

  return terms;
}

function mapNormalizedWithOffsets(input: string): {
  norm: string;
  startOffsets: number[];
  endOffsets: number[];
} {
  let norm = '';
  const startOffsets: number[] = [];
  const endOffsets: number[] = [];

  let i = 0;
  for (const ch of input) {
    const chLen = ch.length;
    const mapped = normalizeChar(ch);
    for (const mCh of mapped) {
      norm += mCh;
      startOffsets.push(i);
      endOffsets.push(i + chLen);
    }
    i += chLen;
  }

  return { norm, startOffsets, endOffsets };
}

function renderHighlightedTitle(title: string, highlightTokens: string[]) {
  if (highlightTokens.length === 0) return title;

  const { norm, startOffsets, endOffsets } = mapNormalizedWithOffsets(title);
  if (!norm) return title;

  const ranges: Array<[number, number]> = [];
  for (const token of highlightTokens) {
    if (!token) continue;
    let from = 0;
    while (from < norm.length) {
      const idx = norm.indexOf(token, from);
      if (idx === -1) break;
      const origStart = startOffsets[idx];
      const origEnd = endOffsets[idx + token.length - 1];
      if (origStart !== undefined && origEnd !== undefined && origEnd > origStart) {
        ranges.push([origStart, origEnd]);
      }
      from = idx + token.length;
    }
  }

  if (ranges.length === 0) return title;

  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (!last || r[0] > last[1]) {
      merged.push([r[0], r[1]]);
    } else if (r[1] > last[1]) {
      last[1] = r[1];
    }
  }

  const parts: Array<{ text: string; hit: boolean; key: number }> = [];
  let cursor = 0;
  merged.forEach(([start, end], index) => {
    if (start > cursor) {
      parts.push({ text: title.slice(cursor, start), hit: false, key: index * 2 });
    }
    parts.push({ text: title.slice(start, end), hit: true, key: index * 2 + 1 });
    cursor = end;
  });
  if (cursor < title.length) {
    parts.push({ text: title.slice(cursor), hit: false, key: merged.length * 2 });
  }

  return (
    <>
      {parts.map((part) =>
        part.hit ? (
          <mark
            key={part.key}
            className="rounded bg-cyan-400/20 px-0.5 text-cyan-200"
          >
            {part.text}
          </mark>
        ) : (
          <Fragment key={part.key}>{part.text}</Fragment>
        )
      )}
    </>
  );
}

const PLATFORM_LABELS: Record<string, string> = {
  android: 'أندرويد',
  اندرويد: 'أندرويد',
  ios: 'آيفون',
  iphone: 'آيفون',
  apple: 'آيفون',
  ايفون: 'آيفون',
  multi: 'متعدد',
  متعدد: 'متعدد',
};

const BRAND_LABELS: Record<string, string> = {
  samsung: 'سامسونج',
  سامسونج: 'سامسونج',
  oppo: 'أوبو',
  اوبو: 'أوبو',
  huawei: 'هواوي',
  هواوي: 'هواوي',
  vivo: 'فيفو',
  فيفو: 'فيفو',
  xiaomi: 'شاومي',
  شاومي: 'شاومي',
  realme: 'ريلمي',
  ريلمي: 'ريلمي',
  sony: 'سوني',
  سوني: 'سوني',
  infinix: 'إنفينكس',
  انفينكس: 'إنفينكس',
  apple: 'أبل',
  ابل: 'أبل',
  generic: 'أخرى',
  other: 'أخرى',
  اخري: 'أخرى',
};

const TECHNIQUE_LABELS: Record<string, string> = {
  frp_bypass: 'تجاوز حماية جوجل',
  unlock_tool: 'أدوات فك القفل',
  account_lock: 'قفل الحساب',
  activation_lock: 'قفل التنشيط',
};

const LANGUAGE_LABELS: Record<string, string> = {
  ar: 'عربي',
  arabic: 'عربي',
  عربي: 'عربي',
  en: 'إنجليزي',
  english: 'إنجليزي',
  انجليزي: 'إنجليزي',
};

function getCanonicalPlatform(video: VulnerabilityVideo): string {
  const n = normalizeText(video.c || '');
  return PLATFORM_LABELS[n] ?? 'متعدد';
}

function getCanonicalBrand(video: VulnerabilityVideo): string {
  const n = normalizeText(video.b || '');
  return BRAND_LABELS[n] ?? 'أخرى';
}

function getCanonicalKind(video: VulnerabilityVideo): 'فيديو' | 'شورتس' {
  return video.sh ? 'شورتس' : 'فيديو';
}

function getCanonicalTechnique(video: VulnerabilityVideo): string {
  const n = normalizeText(video.k || '');
  return TECHNIQUE_LABELS[n] ?? 'أخرى';
}

function getCanonicalLanguage(video: VulnerabilityVideo): string {
  const n = normalizeText(video.l || '');
  return LANGUAGE_LABELS[n] ?? 'أخرى';
}

function getGroupValue(video: VulnerabilityVideo, key: FilterGroupKey): string {
  if (key === 'c') return getCanonicalPlatform(video);
  if (key === 'b') return getCanonicalBrand(video);
  if (key === 'k') return getCanonicalKind(video);
  if (key === 't') return getCanonicalTechnique(video);
  return getCanonicalLanguage(video);
}

function isSafeYtImgUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'i.ytimg.com';
  } catch {
    return false;
  }
}

function getSafeThumbnailUrl(video: VulnerabilityVideo): string {
  if (video.th && isSafeYtImgUrl(video.th)) {
    return video.th;
  }
  const safeId = encodeURIComponent(video.id);
  return `https://i.ytimg.com/vi/${safeId}/hqdefault.jpg`;
}

function formatIsoDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  let iso = 'PT';
  if (hrs > 0) iso += `${hrs}H`;
  if (mins > 0) iso += `${mins}M`;
  if (secs > 0 || (hrs === 0 && mins === 0)) iso += `${secs}S`;
  return iso;
}

function getAlphaSortKey(title: string): string {
  return title.replace(/^[^\p{L}\p{N}]+/u, '').trim();
}

function matchesQueryTerms(
  video: VulnerabilityVideo,
  terms: QueryTerm[]
): boolean {
  if (terms.length === 0) return true;

  const searchableFields = [
    normalizeText(video.t || ''),
    ...(Array.isArray(video.g)
      ? video.g.map((tag) => normalizeText(String(tag || '')))
      : []),
    normalizeText(video.b || ''),
    normalizeText(video.k || ''),
    normalizeText(video.c || ''),
  ];

  return terms.every((term) =>
    term.matchTokens.some((token) =>
      searchableFields.some((field) => field.includes(token))
    )
  );
}

function parseStateFromSearch(
  searchStr: string,
  allowedByGroup: Record<FilterGroupKey, Set<string>>
): {
  q: string;
  filters: FilterState;
  sort: SortOption;
  videoId: string | null;
} {
  const params = new URLSearchParams(searchStr);
  const splitList = (key: FilterGroupKey) => {
    const raw = params.get(key) || '';
    if (!raw) return [];
    const allowedSet = allowedByGroup[key];
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => allowedSet.has(s));
  };

  const sortRaw = params.get('sort') || 'newest';
  const validSorts: SortOption[] = [
    'newest',
    'oldest',
    'longest',
    'shortest',
    'alpha',
  ];
  const sort: SortOption = validSorts.includes(sortRaw as SortOption)
    ? (sortRaw as SortOption)
    : 'newest';

  const vRaw = params.get('v');
  return {
    q: params.get('q') || '',
    filters: {
      c: splitList('c'),
      b: splitList('b'),
      k: splitList('k'),
      t: splitList('t'),
      l: splitList('l'),
    },
    sort,
    videoId: vRaw ? vRaw.trim() : null,
  };
}

function buildSearchString(state: {
  q: string;
  filters: FilterState;
  sort: SortOption;
  videoId: string | null;
}): string {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set('q', state.q.trim());
  if (state.filters.c.length > 0) params.set('c', state.filters.c.join(','));
  if (state.filters.b.length > 0) params.set('b', state.filters.b.join(','));
  if (state.filters.k.length > 0) params.set('k', state.filters.k.join(','));
  if (state.filters.t.length > 0) params.set('t', state.filters.t.join(','));
  if (state.filters.l.length > 0) params.set('l', state.filters.l.join(','));
  if (state.sort !== 'newest') params.set('sort', state.sort);
  if (state.videoId) params.set('v', state.videoId);
  const str = params.toString();
  return str ? `?${str}` : '';
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function VideoCard({
  video,
  isShort,
  highlightTokens,
  revealed,
  delayClass,
  onOpen,
}: {
  video: VulnerabilityVideo;
  isShort: boolean;
  highlightTokens: string[];
  revealed: boolean;
  delayClass: string;
  onOpen: (video: VulnerabilityVideo, triggerEl: HTMLButtonElement) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const thumbSrc = getSafeThumbnailUrl(video);

  return (
    <button
      type="button"
      title={video.t}
      aria-label={`تشغيل فيديو: ${video.t}`}
      onClick={(e) => onOpen(video, e.currentTarget)}
      className={`group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0D1324]/85 text-right transition-[transform,opacity,border-color] duration-300 ease-out hover:border-[#2F6BFF]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] motion-reduce:transform-none motion-reduce:transition-none ${delayClass} ${
        revealed ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
      }`}
    >
      <div
        className={`w-full overflow-hidden bg-slate-900 ${
          isShort ? 'aspect-[9/16]' : 'aspect-video'
        }`}
      >
        {!imgFailed && (
          <img
            src={thumbSrc}
            alt={video.t}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
          />
        )}
      </div>

      <div className="flex flex-1 items-start p-3.5 text-right">
        <span
          title={video.t}
          dir="auto"
          className="line-clamp-2 min-h-[2.5rem] w-full text-right text-sm font-bold leading-5 text-white"
        >
          {renderHighlightedTitle(video.t, highlightTokens)}
        </span>
      </div>
    </button>
  );
}

export function VulnerabilitiesHomeBlock({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const latestSix = useMemo(
    () => VIDEOS.filter((v) => v.p === true && !v.sh).slice(0, 6),
    []
  );

  const handleOpenVideo = useCallback(
    (video: VulnerabilityVideo) => {
      onNavigate(`/vulnerabilities?v=${encodeURIComponent(video.id)}`);
    },
    [onNavigate]
  );

  return (
    <section
      aria-labelledby="home-vulnerabilities-heading"
      className="mx-auto max-w-7xl border-b border-sky-400/10 px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h2
            id="home-vulnerabilities-heading"
            className="text-2xl font-extrabold text-white sm:text-4xl"
          >
            الثغرات
          </h2>
          <p className="text-sm text-slate-300 sm:text-base">
            مكتبة فيديوهات مشروحة للثغرات وحماية الأجهزة
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/vulnerabilities')}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-[#2F6BFF] px-6 py-3 text-sm font-bold text-white shadow-[0_0_24px_-6px_rgba(47,107,255,0.7)] transition-colors hover:bg-[#2459DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
        >
          <span>شوف القسم كله</span>
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      {latestSix.length === 0 ? (
        <div className="rounded-2xl border border-[#1e293b] bg-[#0D1324]/85 p-8 text-center">
          <p className="text-base font-bold text-white">
            مفيش فيديوهات منشورة حالياً
          </p>
          <p className="mt-1 text-sm text-slate-400">
            تصفح قسم الثغرات لمتابعة الفيديوهات التعليمية وحماية الأجهزة فور نشرها.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {latestSix.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              isShort={false}
              highlightTokens={[]}
              revealed
              delayClass="delay-0"
              onOpen={(v) => handleOpenVideo(v)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function VulnerabilitiesPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const prefersReducedMotion = usePrefersReducedMotion();

  const publishedVideos = useMemo(
    () => VIDEOS.filter((v) => v.p === true),
    []
  );

  // Build filter options dynamically from the published data
  const dynamicFilterGroups = useMemo(() => {
    const collectOptions = (key: FilterGroupKey, preferredOrder?: string[]) => {
      const counts = new Map<string, number>();
      for (const v of publishedVideos) {
        const label = getGroupValue(v, key);
        counts.set(label, (counts.get(label) ?? 0) + 1);
      }
      const list = Array.from(counts.keys());
      if (preferredOrder) {
        list.sort((a, b) => {
          const ia = preferredOrder.indexOf(a);
          const ib = preferredOrder.indexOf(b);
          if (ia !== -1 && ib !== -1) return ia - ib;
          if (ia !== -1) return -1;
          if (ib !== -1) return 1;
          if (a === 'أخرى') return 1;
          if (b === 'أخرى') return -1;
          return (counts.get(b) ?? 0) - (counts.get(a) ?? 0);
        });
      } else {
        list.sort((a, b) => {
          if (a === 'أخرى') return 1;
          if (b === 'أخرى') return -1;
          return (counts.get(b) ?? 0) - (counts.get(a) ?? 0);
        });
      }
      return list;
    };

    const groups: Array<{
      key: FilterGroupKey;
      label: string;
      options: string[];
    }> = [
      {
        key: 'c',
        label: 'النظام',
        options: collectOptions('c', ['أندرويد', 'آيفون', 'متعدد']),
      },
      {
        key: 'b',
        label: 'الماركة',
        options: collectOptions('b'),
      },
      {
        key: 'k',
        label: 'النوع',
        options: collectOptions('k', ['فيديو', 'شورتس']),
      },
      {
        key: 't',
        label: 'التقنية',
        options: collectOptions('t'),
      },
      {
        key: 'l',
        label: 'اللغة',
        options: collectOptions('l', ['عربي', 'إنجليزي', 'أخرى']),
      },
    ];

    return groups;
  }, [publishedVideos]);

  const allowedByGroup = useMemo(() => {
    const record: Record<FilterGroupKey, Set<string>> = {
      c: new Set(),
      b: new Set(),
      k: new Set(),
      t: new Set(),
      l: new Set(),
    };
    for (const g of dynamicFilterGroups) {
      record[g.key] = new Set(g.options);
    }
    return record;
  }, [dynamicFilterGroups]);

  const initialUrlState = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseStateFromSearch(window.location.search, allowedByGroup)
        : { q: '', filters: EMPTY_FILTERS, sort: 'newest' as SortOption, videoId: null },
    [allowedByGroup]
  );

  const [searchInput, setSearchInput] = useState<string>(initialUrlState.q);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(initialUrlState.q);
  const [filters, setFilters] = useState<FilterState>(initialUrlState.filters);
  const [sortBy, setSortBy] = useState<SortOption>(initialUrlState.sort);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(
    initialUrlState.videoId
  );
  const [noticeOpen, setNoticeOpen] = useState<boolean>(false);

  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const pushedModalRef = useRef<boolean>(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const heroVisualRef = useRef<HTMLDivElement | null>(null);
  const statsRef = useRef<HTMLDivElement | null>(null);

  const [headerVisible, setHeaderVisible] = useState<boolean>(prefersReducedMotion);
  const [gridVisible, setGridVisible] = useState<boolean>(prefersReducedMotion);
  const [statsCounted, setStatsCounted] = useState<boolean>(prefersReducedMotion);
  const [animatedTotal, setAnimatedTotal] = useState<number>(0);

  // 120ms search debounce
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Sync browser popstate (Back/Forward button closes player before leaving page)
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseStateFromSearch(window.location.search, allowedByGroup);
      setSearchInput(parsed.q);
      setDebouncedSearch(parsed.q);
      setFilters(parsed.filters);
      setSortBy(parsed.sort);
      setActiveVideoId(parsed.videoId);
      if (!parsed.videoId) {
        pushedModalRef.current = false;
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [allowedByGroup]);

  // Sync non-modal state (search, filters, sort) into query string cleanly
  useEffect(() => {
    if (typeof window === 'undefined' || window.location.pathname !== '/vulnerabilities') {
      return;
    }
    const nextSearch = buildSearchString({
      q: debouncedSearch,
      filters,
      sort: sortBy,
      videoId: activeVideoId,
    });
    if (nextSearch !== window.location.search) {
      window.history.replaceState(
        window.history.state,
        '',
        `/vulnerabilities${nextSearch}`
      );
    }
  }, [debouncedSearch, filters, sortBy, activeVideoId]);

  const queryTerms = useMemo(
    () => buildQueryTerms(debouncedSearch),
    [debouncedSearch]
  );

  const highlightTokens = useMemo(() => {
    const tokens: string[] = [];
    for (const term of queryTerms) {
      for (const tok of term.matchTokens) {
        if (!tokens.includes(tok)) tokens.push(tok);
      }
    }
    return tokens;
  }, [queryTerms]);

  const filteredByAllButGroup = useCallback(
    (excludedGroup: FilterGroupKey | null) => {
      return publishedVideos.filter((video) => {
        if (!matchesQueryTerms(video, queryTerms)) return false;
        for (const group of dynamicFilterGroups) {
          if (group.key === excludedGroup) continue;
          const active = filters[group.key];
          if (active.length === 0) continue;
          const val = getGroupValue(video, group.key);
          if (!active.includes(val)) return false;
        }
        return true;
      });
    },
    [publishedVideos, queryTerms, dynamicFilterGroups, filters]
  );

  const filterGroupsWithCounts = useMemo(() => {
    return dynamicFilterGroups.map((group) => {
      const pool = filteredByAllButGroup(group.key);
      const liveByOption = new Map<string, number>();
      for (const opt of group.options) liveByOption.set(opt, 0);
      for (const video of pool) {
        const val = getGroupValue(video, group.key);
        liveByOption.set(val, (liveByOption.get(val) ?? 0) + 1);
      }

      const visibleOptions = group.options
        .map((opt) => ({
          value: opt,
          count: liveByOption.get(opt) ?? 0,
          active: filters[group.key].includes(opt),
        }))
        .filter((opt) => opt.count > 0 || opt.active);

      return {
        key: group.key,
        label: group.label,
        options: visibleOptions,
        hidden: group.options.length <= 1 || visibleOptions.length <= 1,
      };
    });
  }, [dynamicFilterGroups, filteredByAllButGroup, filters]);

  const filteredAndSortedVideos = useMemo(() => {
    const matched = filteredByAllButGroup(null).map((video, index) => ({
      video,
      index,
      alphaKey: getAlphaSortKey(video.t),
    }));

    matched.sort((a, b) => {
      if (sortBy === 'oldest') {
        return b.index - a.index;
      }
      if (sortBy === 'longest') {
        return (b.video.s || 0) - (a.video.s || 0) || a.index - b.index;
      }
      if (sortBy === 'shortest') {
        return (a.video.s || 0) - (b.video.s || 0) || a.index - b.index;
      }
      if (sortBy === 'alpha') {
        return (
          a.alphaKey.localeCompare(b.alphaKey, 'ar') || a.index - b.index
        );
      }
      return a.index - b.index;
    });

    return matched.map((item) => item.video);
  }, [filteredByAllButGroup, sortBy]);

  const regularVideos = useMemo(
    () =>
      filteredAndSortedVideos.filter(
        (v) => getCanonicalKind(v) !== 'شورتس'
      ),
    [filteredAndSortedVideos]
  );

  const shortVideos = useMemo(
    () =>
      filteredAndSortedVideos.filter(
        (v) => getCanonicalKind(v) === 'شورتس'
      ),
    [filteredAndSortedVideos]
  );

  // Ordered filtered list matching visible sections (regular first, then shorts)
  const orderedFilteredList = useMemo(
    () => [...regularVideos, ...shortVideos],
    [regularVideos, shortVideos]
  );

  const activeVideoIndex = useMemo(() => {
    if (!activeVideoId) return -1;
    return orderedFilteredList.findIndex((v) => v.id === activeVideoId);
  }, [activeVideoId, orderedFilteredList]);

  const activeVideo = useMemo(() => {
    if (!activeVideoId) return null;
    if (activeVideoIndex !== -1) return orderedFilteredList[activeVideoIndex];
    return publishedVideos.find((v) => v.id === activeVideoId) || null;
  }, [activeVideoId, activeVideoIndex, orderedFilteredList, publishedVideos]);

  const suggestedBrands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of publishedVideos) {
      const brand = getCanonicalBrand(v);
      if (brand === 'أخرى') continue;
      counts.set(brand, (counts.get(brand) ?? 0) + 1);
    }
    const top = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([name]) => name);
    if (top.length >= 2) return top;
    if (top.length === 1) {
      return [top[0], top[0] === 'سامسونج' ? 'أوبو' : 'سامسونج'];
    }
    return ['سامسونج', 'أوبو'];
  }, [publishedVideos]);

  const hasActiveSearchOrFilter =
    searchInput.trim().length > 0 ||
    filters.c.length > 0 ||
    filters.b.length > 0 ||
    filters.k.length > 0 ||
    filters.t.length > 0 ||
    filters.l.length > 0;

  // SEO & JSON-LD ItemList of VideoObject entries
  useEffect(() => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://soft-empire.com';
    const pageUrl = `${origin}/vulnerabilities`;
    const firstHeroThumb =
      publishedVideos.length > 0
        ? getSafeThumbnailUrl(publishedVideos[0])
        : undefined;

    const itemList = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'الثغرات – مكتبة فيديوهات الثغرات وحماية الأجهزة',
      url: pageUrl,
      numberOfItems: publishedVideos.length,
      itemListElement: publishedVideos.map((v, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'VideoObject',
          name: v.t,
          description: v.t,
          thumbnailUrl: getSafeThumbnailUrl(v),
          uploadDate: v.d,
          duration: formatIsoDuration(v.s),
          embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
            v.id
          )}`,
        },
      })),
    };

    const breadcrumbList = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'الرئيسية',
          item: `${origin}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'الثغرات',
          item: pageUrl,
        },
      ],
    };

    applySeoMetadata({
      title: 'الثغرات – مكتبة فيديوهات الثغرات وحماية الأجهزة | Soft Empire',
      description:
        'مكتبة فيديوهات تعليمية مشروحة لفهم ثغرات الهواتف الذكية وطرق حماية الأجهزة على يوتيوب، مصنفة حسب النظام والماركة والبحث السريع.',
      path: '/vulnerabilities',
      image: firstHeroThumb,
      structuredData: [itemList, breadcrumbList],
    });
  }, [publishedVideos]);

  // IntersectionObserver for header, cards, and library stat count-up
  useEffect(() => {
    if (prefersReducedMotion) {
      setHeaderVisible(true);
      setGridVisible(true);
      setStatsCounted(true);
      setAnimatedTotal(publishedVideos.length);
      return;
    }

    const observers: IntersectionObserver[] = [];

    if (headerRef.current) {
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setHeaderVisible(true);
            obs.disconnect();
          }
        },
        { threshold: 0.05 }
      );
      obs.observe(headerRef.current);
      observers.push(obs);
    }

    if (gridContainerRef.current) {
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setGridVisible(true);
            obs.disconnect();
          }
        },
        { threshold: 0.02 }
      );
      obs.observe(gridContainerRef.current);
      observers.push(obs);
    }

    if (statsRef.current && !statsCounted) {
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setStatsCounted(true);
            obs.disconnect();
            const target = publishedVideos.length;
            if (target === 0) {
              setAnimatedTotal(0);
              return;
            }
            const duration = 600;
            const start = performance.now();
            const tick = (now: number) => {
              const progress = Math.min(1, (now - start) / duration);
              const eased = 1 - Math.pow(1 - progress, 3);
              setAnimatedTotal(Math.round(target * eased));
              if (progress < 1) {
                window.requestAnimationFrame(tick);
              }
            };
            window.requestAnimationFrame(tick);
          }
        },
        { threshold: 0.1 }
      );
      obs.observe(statsRef.current);
      observers.push(obs);
    }

    return () => {
      for (const obs of observers) obs.disconnect();
    };
  }, [prefersReducedMotion, publishedVideos.length, statsCounted]);

  // Slow parallax drift on hero CSS gradient backdrop (transforms only, IntersectionObserver-gated)
  useEffect(() => {
    if (prefersReducedMotion || !heroVisualRef.current) return;
    const el = heroVisualRef.current;
    let inView = true;
    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      if (!inView || !el) return;
      const rect = el.getBoundingClientRect();
      const offset = Math.max(-18, Math.min(18, (rect.top - 120) * -0.06));
      el.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
    };

    const onScroll = () => {
      if (!inView || rafId) return;
      rafId = window.requestAnimationFrame(updateParallax);
    };

    const obs = new IntersectionObserver((entries) => {
      inView = entries.some((e) => e.isIntersecting);
      if (inView) onScroll();
    });
    obs.observe(el);
    window.addEventListener('scroll', onScroll, { passive: true });
    updateParallax();

    return () => {
      obs.disconnect();
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      el.style.transform = '';
    };
  }, [prefersReducedMotion]);

  const openModal = useCallback(
    (video: VulnerabilityVideo, triggerEl?: HTMLButtonElement) => {
      if (triggerEl) lastTriggerRef.current = triggerEl;
      setActiveVideoId(video.id);
      const nextSearch = buildSearchString({
        q: debouncedSearch,
        filters,
        sort: sortBy,
        videoId: video.id,
      });
      if (window.location.search !== nextSearch) {
        pushedModalRef.current = true;
        window.history.pushState(
          { modalVideoId: video.id },
          '',
          `/vulnerabilities${nextSearch}`
        );
      }
    },
    [debouncedSearch, filters, sortBy]
  );

  const closeModal = useCallback(() => {
    if (pushedModalRef.current) {
      pushedModalRef.current = false;
      window.history.back();
    } else {
      setActiveVideoId(null);
      const nextSearch = buildSearchString({
        q: debouncedSearch,
        filters,
        sort: sortBy,
        videoId: null,
      });
      window.history.replaceState(
        window.history.state,
        '',
        `/vulnerabilities${nextSearch}`
      );
    }

    const trigger = lastTriggerRef.current;
    if (trigger && typeof trigger.focus === 'function') {
      window.requestAnimationFrame(() => trigger.focus());
    }
  }, [debouncedSearch, filters, sortBy]);

  const navigateModalStep = useCallback(
    (delta: -1 | 1) => {
      if (orderedFilteredList.length <= 1 || activeVideoIndex === -1) return;
      const nextIndex =
        (activeVideoIndex + delta + orderedFilteredList.length) %
        orderedFilteredList.length;
      const nextVid = orderedFilteredList[nextIndex];
      if (!nextVid) return;
      setActiveVideoId(nextVid.id);
      const nextSearch = buildSearchString({
        q: debouncedSearch,
        filters,
        sort: sortBy,
        videoId: nextVid.id,
      });
      window.history.replaceState(
        window.history.state,
        '',
        `/vulnerabilities${nextSearch}`
      );
    },
    [activeVideoIndex, orderedFilteredList, debouncedSearch, filters, sortBy]
  );

  // Body scroll lock, Escape, Arrow navigation, and focus management when player modal is open
  useEffect(() => {
    if (!activeVideo) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal();
      } else if (e.key === 'ArrowRight') {
        navigateModalStep(-1);
      } else if (e.key === 'ArrowLeft') {
        navigateModalStep(1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeVideo, closeModal, navigateModalStep]);

  const toggleChip = (groupKey: FilterGroupKey, value: string) => {
    setFilters((prev) => {
      const current = prev[groupKey];
      const next = current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value];
      return { ...prev, [groupKey]: next };
    });
  };

  const clearAll = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setFilters(EMPTY_FILTERS);
    setSortBy('newest');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-32 pt-6 sm:px-6 sm:pb-24 sm:pt-8 lg:px-8 space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="مسار التنقل" className="flex items-center gap-2 text-xs text-slate-400">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="cursor-pointer hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] rounded"
        >
          الرئيسية
        </button>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-cyan-300">الثغرات</span>
      </nav>

      {/* Section Header with Fade+Rise & CSS Gradient Parallax */}
      <header
        ref={headerRef}
        className={`relative overflow-hidden rounded-2xl border border-sky-400/15 bg-gradient-to-br from-[#0F172A] via-[#0D1324] to-[#080C17] p-6 sm:p-8 transition-[transform,opacity] duration-500 ease-out motion-reduce:transform-none motion-reduce:transition-none ${
          headerVisible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
        }`}
      >
        <div
          ref={heroVisualRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#2F6BFF]/15 via-transparent to-[#22D3EE]/10 will-change-transform motion-reduce:transform-none"
        />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              الثغرات
            </h1>
            <p className="text-sm leading-7 text-slate-300 sm:text-base">
              مكتبة فيديوهات مشروحة للثغرات وحماية الأجهزة — شاهد الشروحات الرسمية داخل الصفحة مباشرة مع البحث والفلترة الفورية.
            </p>
          </div>

          <div
            ref={statsRef}
            className="shrink-0 text-right sm:text-left"
          >
            <span className="block text-xs text-slate-400">
              إجمالي المكتبة
            </span>
            <span className="font-mono text-2xl font-extrabold tabular-nums text-cyan-300">
              {animatedTotal.toLocaleString('en-US')}
            </span>
            <span className="mr-1.5 text-xs font-semibold text-slate-300">
              فيديو
            </span>
          </div>
        </div>
      </header>

      {/* Sticky Mobile Search Bar + Single Clear All Button */}
      <section className="sticky top-16 z-30 -mx-4 border-y border-sky-400/10 bg-[#0A0E1A]/95 px-4 py-2.5 backdrop-blur-md md:static md:mx-0 md:rounded-2xl md:border md:border-[#1e293b] md:bg-[#0D1324]/85 md:p-4">
        <div className="relative flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث باسم الجهاز أو الماركة أو نوع الثغرة"
              aria-label="ابحث باسم الجهاز أو الماركة أو نوع الثغرة"
              className="min-h-[44px] w-full rounded-xl border border-[#1e293b] bg-[#0A0E1A]/90 py-2.5 pr-10 pl-4 text-sm text-white placeholder:text-slate-400 focus:border-[#22D3EE] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            />
          </div>

          {hasActiveSearchOrFilter && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#1e293b] bg-[#0D1324] px-3.5 py-2 text-xs font-bold text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>مسح الكل</span>
            </button>
          )}
        </div>
      </section>

      {/* Filter Chip Groups (Dynamic from Data, Zero-Count Chips Hidden/Disabled) */}
      {filterGroupsWithCounts.some((g) => !g.hidden) && (
        <section
          aria-label="فلاتر البحث"
          className="space-y-2.5 rounded-2xl border border-[#1e293b] bg-[#0D1324]/70 p-4"
        >
          {filterGroupsWithCounts.map((group) => {
            if (group.hidden) return null;
            return (
              <div
                key={group.key}
                className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3"
              >
                <span className="shrink-0 text-xs font-bold text-slate-400 sm:w-16">
                  {group.label}:
                </span>
                <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {group.options.map((opt) => {
                    const isDisabled = opt.count === 0;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={opt.active}
                        disabled={isDisabled}
                        onClick={() => toggleChip(group.key, opt.value)}
                        className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] ${
                          isDisabled
                            ? 'cursor-not-allowed border-slate-800 bg-[#0A0E1A]/40 text-slate-500 opacity-45'
                            : opt.active
                              ? 'cursor-pointer border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
                              : 'cursor-pointer border-[#1e293b] bg-[#0A0E1A]/80 text-slate-300 hover:border-slate-600 hover:text-white'
                        }`}
                      >
                        <span>{opt.value}</span>
                        <span className="font-mono text-[11px] tabular-nums text-slate-400">
                          ({opt.count.toLocaleString('en-US')})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Legal & Educational Notice (Collapsible on mobile, expanded on desktop) */}
      <section
        aria-label="تنبيه تعليمي وقانوني"
        className="rounded-2xl border border-sky-400/15 bg-[#0D1324]/75 px-4 py-3 text-xs leading-6 text-slate-300 sm:text-sm"
      >
        <button
          type="button"
          onClick={() => setNoticeOpen((prev) => !prev)}
          aria-expanded={noticeOpen}
          className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 text-right font-semibold text-cyan-200 md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] rounded-lg"
        >
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-400" />
            <span>إطار تعليمي وقانوني للمحتوى</span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
              noticeOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <p
          className={`${
            noticeOpen ? 'mt-2 block' : 'hidden'
          } md:flex md:items-center md:gap-2.5 md:mt-0`}
        >
          <ShieldCheck className="hidden h-4 w-4 shrink-0 text-cyan-400 md:inline" />
          <span>{LEGAL_NOTICE_TEXT}</span>
        </p>
      </section>

      {/* Results Count + Sort Select */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <p className="text-xs font-medium text-slate-300 sm:text-sm tabular-nums">
          عدد النتائج:{' '}
          <span className="font-mono font-extrabold text-white">
            {filteredAndSortedVideos.length.toLocaleString('en-US')}
          </span>{' '}
          <span className="text-xs text-slate-400">
            (إجمالي المكتبة: {publishedVideos.length.toLocaleString('en-US')})
          </span>
        </p>

        <label className="inline-flex items-center gap-2 text-xs text-slate-400">
          <span>الترتيب:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="ترتيب الفيديوهات"
            className="min-h-[44px] rounded-xl border border-[#1e293b] bg-[#0D1324] px-3 py-2 text-xs font-semibold text-white focus:border-[#22D3EE] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            {SORT_LABELS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Main Content: Grids or Empty State */}
      <div ref={gridContainerRef} className="pb-16 sm:pb-10">
        {filteredAndSortedVideos.length === 0 ? (
          <div className="rounded-2xl border border-[#1e293b] bg-[#0D1324]/85 p-8 text-center space-y-5 sm:p-12">
            <div className="space-y-2">
              <p className="text-lg font-extrabold text-white sm:text-xl">
                مفيش نتائج مطابقة
              </p>
              <p className="text-sm text-slate-400">
                {publishedVideos.length === 0
                  ? 'المكتبة بانتظار نشر الفيديوهات قريباً، ويمكنك تجربة البحث السريع أو مسح الفلتر.'
                  : 'جرّب تغيير كلمات البحث أو اختيار إحدى الماركات المقترحة بالأسفل.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {suggestedBrands.map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => {
                    setSearchInput(brand);
                    setDebouncedSearch(brand);
                  }}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-sky-400/25 bg-[#0A0E1A] px-4 py-2 text-xs font-bold text-cyan-200 transition-colors hover:border-cyan-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                >
                  {brand}
                </button>
              ))}

              <button
                type="button"
                onClick={clearAll}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2F6BFF] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#2459DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>يمسح الفلتر</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-10">
            {regularVideos.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {regularVideos.map((video, idx) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    isShort={false}
                    highlightTokens={highlightTokens}
                    revealed={gridVisible}
                    delayClass={
                      STAGGER_DELAY_CLASSES[idx % STAGGER_DELAY_CLASSES.length]
                    }
                    onOpen={openModal}
                  />
                ))}
              </div>
            )}

            {shortVideos.length > 0 && (
              <section aria-label="شورتس" className="space-y-4">
                <div className="flex items-center justify-between border-t border-slate-800/80 pt-6">
                  <h2 className="text-lg font-extrabold text-white sm:text-xl">
                    شورتس
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {shortVideos.map((video, idx) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      isShort
                      highlightTokens={highlightTokens}
                      revealed={gridVisible}
                      delayClass={
                        STAGGER_DELAY_CLASSES[idx % STAGGER_DELAY_CLASSES.length]
                      }
                      onOpen={openModal}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* Player Modal (Only ONE iframe mounted while open, destroyed on close) */}
      {activeVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.t}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-0 backdrop-blur-md sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full flex-col justify-between bg-[#0A0E1A] sm:h-auto sm:max-h-[92vh] sm:max-w-4xl sm:overflow-hidden sm:rounded-2xl sm:border sm:border-sky-400/20"
          >
            {/* Modal Top Bar */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-3 sm:px-5">
              <h2
                dir="auto"
                className="line-clamp-2 flex-1 text-right text-sm font-bold text-white sm:text-base"
              >
                {activeVideo.t}
              </h2>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={closeModal}
                aria-label="إغلاق مشغل الفيديو"
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 transition-colors hover:border-cyan-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* YouTube-nocookie Iframe */}
            <div className="flex flex-1 items-center justify-center overflow-hidden bg-black p-2 sm:p-4">
              {getCanonicalKind(activeVideo) === 'شورتس' ? (
                <div className="aspect-[9/16] h-[75vh] max-h-[80vh] w-auto max-w-full overflow-hidden rounded-xl bg-black">
                  <iframe
                    key={activeVideo.id}
                    src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                      activeVideo.id
                    )}?autoplay=1&rel=0&modestbranding=1`}
                    title={activeVideo.t}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                </div>
              ) : (
                <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
                  <iframe
                    key={activeVideo.id}
                    src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                      activeVideo.id
                    )}?autoplay=1&rel=0&modestbranding=1`}
                    title={activeVideo.t}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                </div>
              )}
            </div>

            {/* Modal Bottom Controls: Previous/Next + Fallback YouTube Link */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={orderedFilteredList.length <= 1 || activeVideoIndex === -1}
                  onClick={() => navigateModalStep(-1)}
                  aria-label="الفيديو السابق"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#0D1324] px-3.5 py-2 text-xs font-bold text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                >
                  <ChevronRight className="h-4 w-4" />
                  <span>السابق</span>
                </button>
                <button
                  type="button"
                  disabled={orderedFilteredList.length <= 1 || activeVideoIndex === -1}
                  onClick={() => navigateModalStep(1)}
                  aria-label="الفيديو التالي"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#0D1324] px-3.5 py-2 text-xs font-bold text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                >
                  <span>التالي</span>
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>

              <a
                href={`https://www.youtube.com/watch?v=${encodeURIComponent(
                  activeVideo.id
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-cyan-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
              >
                <span>فتح على يوتيوب</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default VulnerabilitiesPage;
