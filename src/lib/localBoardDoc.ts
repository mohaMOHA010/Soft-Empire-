import { buildConnectivityDocumentFromSeed } from '../data/a15ConnectivityData';
import { buildA12ConnectivityPayload, buildA12SchematicBlocks } from '../data/a12ConnectivityData';
import { buildIphone11ProConnectivityPayload } from '../data/iphone11ProConnectivityData';
import type { BoardviewDocument } from '../types/boardview';

/**
 * Builds a board document locally for the models whose payload ships with the app.
 *
 * The viewer normally gets its document from the API. The standalone part card has
 * to work without opening the viewer (and for parts that are not drawn on the
 * board at all), so it builds the same document from the same payload instead of
 * pulling a multi-megabyte board response just to read a pin list.
 */
const MODELS: Record<string, { boardId: number; brandName: string; modelName: string; boardVersion: string; payload: () => ReturnType<typeof buildA12ConnectivityPayload>; schematic?: () => ReturnType<typeof buildA12SchematicBlocks> }> = {
  'samsung/galaxy-a12': {
    boardId: 21,
    brandName: 'Samsung',
    modelName: 'Galaxy A12',
    boardVersion: 'Main Board Rev 1.0',
    payload: buildA12ConnectivityPayload,
    schematic: buildA12SchematicBlocks,
  },
  'apple/iphone-11-pro': {
    boardId: 187,
    brandName: 'Apple',
    modelName: 'iPhone 11 Pro',
    boardVersion: 'AP+BB',
    payload: buildIphone11ProConnectivityPayload,
  },
};

const cache = new Map<string, BoardviewDocument | null>();

export function boardIdForModel(brandSlug: string, modelSlug: string): number | null {
  return MODELS[`${brandSlug}/${modelSlug}`]?.boardId ?? null;
}

export function buildLocalBoardDocument(brandSlug: string, modelSlug: string): BoardviewDocument | null {
  const key = `${brandSlug}/${modelSlug}`;
  if (cache.has(key)) return cache.get(key) ?? null;
  const meta = MODELS[key];
  if (!meta) {
    cache.set(key, null);
    return null;
  }
  const doc = buildConnectivityDocumentFromSeed({
    boardId: meta.boardId,
    brandName: meta.brandName,
    brandSlug,
    modelName: meta.modelName,
    modelSlug,
    boardVersion: meta.boardVersion,
    payload: meta.payload(),
    schematicBlocks: meta.schematic?.(),
  });
  cache.set(key, doc);
  return doc;
}
