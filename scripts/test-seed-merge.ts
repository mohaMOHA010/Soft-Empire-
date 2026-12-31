import { mergeSeedDevices } from '../src/worker/catalogSeedMerge.ts';

const targets = [
  { brandSlug: 'samsung', modelSlug: 'galaxy-a12' },
  { brandSlug: 'apple', modelSlug: 'iphone-11-pro' },
];

function makeSeeds() {
  return {
    brands: [
      { id: 1, slug: 'samsung' },
      { id: 2, slug: 'apple' },
    ],
    bvModels: [
      { id: 1, brandId: 1, slug: 'galaxy-a12', name: 'Galaxy A12 (SM-A127F)', boardsCount: 2 },
      { id: 2, brandId: 2, slug: 'iphone-11-pro', name: 'iPhone 11 Pro (A2215)', boardsCount: 1 },
    ],
    bvBoards: [
      { id: 1, modelId: 1, boardVersion: 'Main Board Rev 1.0', accessLevel: 'free' },
      { id: 2, modelId: 1, boardVersion: 'Sub / Charging Board Rev 1.0', accessLevel: 'free' },
      { id: 3, modelId: 2, boardVersion: 'Logic Board Upper + Lower (Rev A)', accessLevel: 'free' },
    ],
  };
}

function makeLive() {
  const samsung = ['galaxy-a15-4g', 'galaxy-a35-5g', 'galaxy-a55-5g', 'galaxy-s24-ultra'];
  const apple = ['iphone-16-pro-max', 'iphone-15', 'iphone-11-pro-max'];
  const bvModels = [
    ...samsung.map((slug, i) => ({ id: i + 1, brandId: 1, slug, name: slug })),
    ...apple.map((slug, i) => ({ id: 86 + i, brandId: 3, slug, name: slug })),
  ];
  const bvBoards = bvModels.map((m, i) => ({
    id: i + 1,
    modelId: m.id,
    boardVersion: 'Main Board Rev 1.0',
  }));
  return { brands: [{ id: 1, slug: 'samsung' }, { id: 3, slug: 'apple' }], bvModels, bvBoards };
}

let failures = 0;
function check(label: string, cond: boolean, extra?: unknown) {
  if (!cond) {
    failures += 1;
    console.log('FAIL', label, extra ?? '');
  } else {
    console.log('ok  ', label);
  }
}

// --- case 1: both devices missing
{
  const live = makeLive();
  const before = JSON.stringify(live);
  const r1 = mergeSeedDevices(live, makeSeeds(), targets, '2027-01-01T00:00:00.000Z');
  check('case1 changed', r1.changed);
  check('case1 two models added', r1.addedModels.length === 2, r1.addedModels);
  check('case1 three boards added', r1.addedBoards.length === 3, r1.addedBoards);

  const a12 = live.bvModels.find((m) => m.slug === 'galaxy-a12')!;
  const ip = live.bvModels.find((m) => m.slug === 'iphone-11-pro')!;
  check('case1 a12 uses live samsung brand id', a12?.brandId === 1, a12);
  check('case1 iphone uses live apple brand id', ip?.brandId === 3, ip);
  check('case1 a12 id above live max', a12.id > 95, a12.id);
  const a12Boards = live.bvBoards.filter((b) => b.modelId === a12.id);
  const ipBoards = live.bvBoards.filter((b) => b.modelId === ip.id);
  check('case1 a12 has 2 boards', a12Boards.length === 2, a12Boards);
  check('case1 iphone has 1 board', ipBoards.length === 1, ipBoards);
  check('case1 no duplicate board ids', new Set(live.bvBoards.map((b) => b.id)).size === live.bvBoards.length);
  check('case1 no duplicate model ids', new Set(live.bvModels.map((m) => m.id)).size === live.bvModels.length);

  // nothing pre-existing was mutated
  const original = JSON.parse(before);
  const untouchedModels = original.bvModels.every((om: any) =>
    JSON.stringify(live.bvModels.find((m) => m.id === om.id)) === JSON.stringify(om)
  );
  const untouchedBoards = original.bvBoards.every((ob: any) =>
    JSON.stringify(live.bvBoards.find((b) => b.id === ob.id)) === JSON.stringify(ob)
  );
  check('case1 existing models untouched', untouchedModels);
  check('case1 existing boards untouched', untouchedBoards);
  check('case1 brand list untouched', JSON.stringify(live.brands) === JSON.stringify(original.brands));

  // --- case 2: idempotent second pass
  const snapshot = JSON.stringify(live);
  const r2 = mergeSeedDevices(live, makeSeeds(), targets, '2027-01-01T00:05:00.000Z');
  check('case2 second pass changes nothing', !r2.changed, r2);
  check('case2 state identical after second pass', JSON.stringify(live) === snapshot);
}

// --- case 3: model exists but its boards are missing
{
  const live = makeLive();
  live.bvModels.push({ id: 200, brandId: 1, slug: 'galaxy-a12', name: 'Galaxy A12 (SM-A127F)' } as any);
  const r = mergeSeedDevices(live, makeSeeds(), targets, '2027-01-01T00:00:00.000Z');
  check('case3 only iphone model added', r.addedModels.length === 1 && live.bvModels.find((m) => m.id === r.addedModels[0])?.slug === 'iphone-11-pro', r.addedModels);
  check('case3 boards added for both devices', r.addedBoards.length === 3, r.addedBoards);
  check('case3 a12 model untouched', JSON.stringify(live.bvModels.find((m) => m.id === 200)) === JSON.stringify({ id: 200, brandId: 1, slug: 'galaxy-a12', name: 'Galaxy A12 (SM-A127F)' }));
  check('case3 boards attached to existing model', live.bvBoards.filter((b) => b.modelId === 200).length === 2);
}

// --- case 4: live state already has everything (preview-like)
{
  const live = makeLive();
  mergeSeedDevices(live, makeSeeds(), targets, '2027-01-01T00:00:00.000Z');
  const r = mergeSeedDevices(live, makeSeeds(), targets, '2027-01-01T00:10:00.000Z');
  check('case4 stable', !r.changed);
}

console.log(failures === 0 ? 'ALL PASS' : `${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
