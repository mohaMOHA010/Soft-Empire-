import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Cpu,
  Crosshair,
  Crown,
  Eye,
  EyeOff,
  Filter,
  FlipHorizontal2,
  Focus,
  Hand,
  Image as ImageIcon,
  HardDriveDownload,
  Layers,
  Lock,
  Maximize2,
  MousePointer2,
  RefreshCw,
  RotateCw,
  Save,
  Search,
  Settings,
  Sparkles,
  Trash2,
  WifiOff,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BoardviewCanvas,
  type BoardviewCanvasHandle,
} from '../components/boardviews/BoardviewCanvas';
import {
  BoardPhotoCanvas,
  type BoardPhotoCanvasHandle,
  type PhotoPath,
} from '../components/boardviews/BoardPhotoCanvas';
import { A12_BOARD_PHOTO } from '../data/a12BoardPhotoMap';
import { BoardviewsPaywallModal } from '../components/boardviews/BoardviewsPaywallModal';
import { PartDiagnosticCard } from '../components/boardviews/PartDiagnosticCard';
import { loadPartFacts, partCardHref, type PartFacts } from '../lib/partFacts';
import { buildConnectivityDocumentFromSeed } from '../data/a15ConnectivityData';
import { DEMO_BOARD_PRESETS } from '../data/boardviewDemoData';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ApiError, apiRequest } from '../lib/api';
import { photoSnapshot, paintProbe, reportZoom, startRafSampler } from '../lib/zoomDiag';
import {
  buildPowerPathChain,
  inferNetKind,
} from '../lib/boardviewConnectivity';
import {
  listOfflineCachedBoards,
  loadBoardFromOfflineCache,
  removeBoardFromOfflineCache,
  saveBoardToOfflineCache,
  type CachedBoardEntry,
} from '../lib/boardviewCache';
import { applySeoMetadata } from '../lib/seo';
import type {
  BoardviewAccessStatus,
  BoardviewBrand,
  PhoneBoard,
  PhoneModel,
} from '../types';
import type {
  BoardBookmark,
  BoardComponent,
  BoardPin,
  BoardSide,
  BoardviewDocument,
  PinCustomData,
  SavedViewState,
  ViewerLayers,
  ViewerMode,
  ViewerTool,
} from '../types/boardview';

type DrawerTab = 'none' | 'layers' | 'search' | 'settings' | 'inspect';

/** Arabic names for the component kinds the board files use; unknown kinds fall back to the raw token. */
const KIND_AR: Record<string, string> = {
  ic: 'دائرة متكاملة',
  bga: 'شريحة BGA',
  capacitor: 'مكثف',
  resistor: 'مقاومة',
  inductor: 'ملف',
  diode: 'ديود',
  connector: 'كونيكتور',
  testpoint: 'نقطة قياس',
  oscillator: 'مذبذب',
  crystal: 'كريستالة',
  transistor: 'ترانزستور',
  switch: 'مفتاح',
  filter: 'فلتر',
  shield: 'غطاء معدني',
};

function kindAr(kind: string): string {
  return KIND_AR[kind?.toLowerCase?.() ?? ''] ?? (kind || '').toUpperCase();
}

const DEFAULT_LAYERS: ViewerLayers = {
  silkscreen: true,
  outlines: true,
  pinNumbers: true,
  netNames: true,
  measurements: true,
  netLines: true,
};

interface PersistedBoardPrefs {
  view?: SavedViewState;
  customPins?: Record<string, PinCustomData>;
  bookmarks?: BoardBookmark[];
}

function getPrefsKey(boardId: string) {
  return `soft_empire_bv_viewer_v2_${boardId}`;
}

function loadPrefs(boardId: string): PersistedBoardPrefs {
  try {
    const raw = window.localStorage.getItem(getPrefsKey(boardId));
    if (!raw) return {};
    return JSON.parse(raw) as PersistedBoardPrefs;
  } catch {
    return {};
  }
}

function savePrefs(boardId: string, prefs: PersistedBoardPrefs) {
  try {
    window.localStorage.setItem(getPrefsKey(boardId), JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues
  }
}

function getUniqueComponentNets(comp: BoardComponent): string[] {
  const nonGround: string[] = [];
  const hasGround = comp.pins.some((p) => p.net === 'GND');
  const seen = new Set<string>();
  for (const pin of comp.pins) {
    if (!pin.net || pin.net === 'NC' || pin.net === 'GND') continue;
    if (!seen.has(pin.net)) {
      seen.add(pin.net);
      nonGround.push(pin.net);
    }
  }
  if (nonGround.length === 0 && hasGround) {
    return ['GND'];
  }
  return nonGround;
}

export function BoardviewViewerPage({
  boardId,
  initialSectionSlug,
  initialComponentDesignator,
  initialNetName,
  onNavigate,
}: {
  boardId: string;
  initialSectionSlug?: string;
  initialComponentDesignator?: string;
  initialNetName?: string;
  onNavigate: (path: string) => void;
}) {
  const { firebaseUser, getToken } = useAuth();
  const { showToast } = useToast();
  const canvasRef = useRef<BoardviewCanvasHandle | null>(null);
  const photoRef = useRef<BoardPhotoCanvasHandle | null>(null);

  // Pinch inside the viewer belongs to the board, never to the browser. The
  // stage already refuses page gestures, but a pinch that starts on the toolbar
  // or the inspect sheet used to zoom the whole page, which on Android Chrome
  // leaves a blank (black) page behind the fixed full-screen layout.
  useEffect(() => {
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return;
    const previous = meta.getAttribute('content') ?? '';
    meta.setAttribute(
      'content',
      'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'
    );
    return () => meta.setAttribute('content', previous);
  }, []);

  // Temporary zoom diagnostics (removed with the rest of that surface). This is
  // the page-level reporter: the per-canvas heartbeat only existed while the
  // photo canvas was mounted, was silent whenever the tab was not visible, and
  // could not tell a dead renderer apart from a technician who had left the
  // page. This one beats from the viewer itself, in either mode, whatever the
  // visibility, and says which mode it was in and what is painted on top of the
  // board.
  useEffect(() => {
    const sc = () => document.querySelector<HTMLElement>('[data-photo-scroller]');
    const im = () => document.querySelector<HTMLImageElement>('[data-photo-img]');
    const zoomNow = () => {
      const a = sc();
      const b = im();
      return a && b && b.naturalWidth ? a.scrollWidth / b.naturalWidth : Number.NaN;
    };
    const snap = () => ({
      mode: sc() ? 'photo' : 'schematic',
      ...photoSnapshot(sc(), im(), zoomNow()),
      ...paintProbe(),
    });
    startRafSampler();
    reportZoom('viewer-boot', snap, true);
    const beat = window.setInterval(() => reportZoom('viewer-beat', snap), 5000);
    const probe = window.setInterval(() => reportZoom('paint', snap), 15000);
    const onVis = () => reportZoom('viewer-vis', snap, true);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onVis);
    return () => {
      window.clearInterval(beat);
      window.clearInterval(probe);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onVis);
    };
  }, []);

  const [doc, setDoc] = useState<BoardviewDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [returnPath, setReturnPath] = useState('/boardviews');
  const [reloadSeq, setReloadSeq] = useState(0);

  // Paywall / Offline / Error states
  const [paywallState, setPaywallState] = useState<{
    reason: string;
    requiredLevel?: string;
    modelId?: number;
    boardVersion?: string;
    accessStatus?: BoardviewAccessStatus | null;
  } | null>(null);
  const [paywallModalOpen, setPaywallModalOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isOfflineCached, setIsOfflineCached] = useState(false);
  const [cachedBoards, setCachedBoards] = useState<CachedBoardEntry[]>(() =>
    listOfflineCachedBoards()
  );

  // Viewer states
  const [side, setSide] = useState<BoardSide>('top');
  const [mode, setMode] = useState<ViewerMode>('pcb');
  // Photo-first board map (prototype): the service-manual PBA photograph with
  // tappable designators, with the abstract schematic kept as the second mode.
  const [photoMode, setPhotoMode] = useState(false);
  const [tool, setTool] = useState<ViewerTool>('select');
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [layers, setLayers] = useState<ViewerLayers>(DEFAULT_LAYERS);
  const [savedInitialView, setSavedInitialView] = useState<{
    scale: number;
    x: number;
    y: number;
  } | null>(null);
  const [showRestOfBoard, setShowRestOfBoard] = useState<boolean>(
    !initialSectionSlug
  );

  // Connectivity selection states
  const [selectedComponent, setSelectedComponent] =
    useState<BoardComponent | null>(null);
  const [selectedPin, setSelectedPin] = useState<BoardPin | null>(null);
  const [selectedNets, setSelectedNets] = useState<string[]>([]);
  const [partFacts, setPartFacts] = useState<PartFacts | null>(null);
  // Mobile: the inspect sheet is resizable so the board stays visible while reading pins.
  const [sheetH, setSheetH] = useState(30);
  const [viewportH, setViewportH] = useState(() =>
    typeof window === 'undefined' ? 800 : window.innerHeight
  );
  const [isNarrowScreen, setIsNarrowScreen] = useState(() =>
    typeof window === 'undefined' ? false : window.innerWidth < 768
  );
  useEffect(() => {
    const onResize = () => {
      setViewportH(window.innerHeight);
      setIsNarrowScreen(window.innerWidth < 768);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const photoSide = photoMode ? A12_BOARD_PHOTO[side] ?? null : null;
  useEffect(() => {
    if (doc?.modelSlug === 'galaxy-a12') setPhotoMode(true);
  }, [doc?.modelSlug]);
  const sheetDrag = useRef<{ startY: number; startH: number } | null>(null);
  const [isolatedNet, setIsolatedNet] = useState<string | null>(null);
  const [activePowerNet, setActivePowerNet] = useState<string | null>(null);

  // Sheet / Panel & Search
  const [drawer, setDrawer] = useState<DrawerTab>('none');
  const [searchQuery, setSearchQuery] = useState('');

  // Custom pin measurements, notes & bookmarks
  const [customPinData, setCustomPinData] = useState<
    Record<string, PinCustomData>
  >({});
  const [bookmarks, setBookmarks] = useState<BoardBookmark[]>([]);
  const [pinDiodeInput, setPinDiodeInput] = useState('');
  const [pinResInput, setPinResInput] = useState('');
  const [pinNoteInput, setPinNoteInput] = useState('');

  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  const cameraRef = useRef<{ scale: number; x: number; y: number }>({
    scale: 1,
    x: 0,
    y: 0,
  });

  const activeSection = useMemo(() => {
    if (!doc || !initialSectionSlug) return null;
    return (
      doc.sections?.find(
        (s) =>
          s.slug === initialSectionSlug ||
          String(s.id) === String(initialSectionSlug)
      ) ?? null
    );
  }, [doc, initialSectionSlug]);

  // Keep showRestOfBoard synced when switching between section-scoped and full-board URLs
  useEffect(() => {
    setShowRestOfBoard(!initialSectionSlug);
  }, [initialSectionSlug]);

  // Escape closes drawer or clears selection
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !paywallModalOpen) {
        if (isolatedNet) {
          setIsolatedNet(null);
        } else if (drawer !== 'none') {
          setDrawer('none');
        } else if (
          selectedComponent ||
          selectedPin ||
          selectedNets.length > 0
        ) {
          setSelectedComponent(null);
          setSelectedPin(null);
          setSelectedNets([]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    drawer,
    isolatedNet,
    paywallModalOpen,
    selectedComponent,
    selectedNets.length,
    selectedPin,
  ]);

  // Load board document (connectivityDoc -> boardJson -> fallback seed)
  useEffect(() => {
    let active = true;
    setLoading(true);
    setPaywallState(null);
    setLoadError(null);
    setIsOfflineCached(false);
    setSelectedComponent(null);
    setSelectedPin(null);
    setSelectedNets([]);
    setIsolatedNet(null);

    const prefs = loadPrefs(boardId);
    if (prefs.view && !initialSectionSlug) {
      setSide(prefs.view.side ?? 'top');
      setMode(prefs.view.mode ?? 'pcb');
      setRotation(prefs.view.rotation ?? 0);
      setLayers(prefs.view.layers ?? DEFAULT_LAYERS);
      setSavedInitialView({
        scale: prefs.view.scale,
        x: prefs.view.x,
        y: prefs.view.y,
      });
      cameraRef.current = {
        scale: prefs.view.scale,
        x: prefs.view.x,
        y: prefs.view.y,
      };
    } else {
      setSide('top');
      setMode('pcb');
      setRotation(0);
      setLayers(DEFAULT_LAYERS);
      setSavedInitialView(null);
    }
    setCustomPinData(prefs.customPins ?? {});
    setBookmarks(prefs.bookmarks ?? []);

    const demoMatch = DEMO_BOARD_PRESETS.find((d) => d.id === boardId);
    if (demoMatch) {
      const built = buildConnectivityDocumentFromSeed({
        boardId: demoMatch.id,
        brandName: demoMatch.brandName,
        brandSlug: demoMatch.brandSlug,
        modelName: demoMatch.modelName,
        modelSlug: demoMatch.modelSlug,
        boardVersion: demoMatch.boardVersion,
      });
      saveBoardToOfflineCache(built);
      setCachedBoards(listOfflineCachedBoards());
      setDoc(built);
      setReturnPath(`/boardviews/${demoMatch.brandSlug}/${demoMatch.modelSlug}`);
      applySeoMetadata({
        title: `عارض المخطط · ${demoMatch.brandName} ${demoMatch.modelName} | Soft Empire`,
        description: `عارض البورد فيو التفاعلي لهاتف ${demoMatch.brandName} ${demoMatch.modelName} (${demoMatch.boardVersion}).`,
        path: `/boardviews/viewer/${demoMatch.id}`,
      });
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const token = firebaseUser ? await getToken().catch(() => null) : null;
        const res = await apiRequest<{
          board: PhoneBoard & { boardJson?: string | null };
          model: PhoneModel;
          brand: BoardviewBrand | null;
          connectivityDoc?: BoardviewDocument | null;
          accessStatus?: BoardviewAccessStatus;
        }>(`/api/boardviews/boards/${encodeURIComponent(boardId)}`, { token });

        if (!active) return;
        const cleanModelName = res.model.name.replace(/\s*\([^)]+\)\s*$/, '');
        let built: BoardviewDocument | null = res.connectivityDoc ?? null;

        if (!built && res.board.boardJson) {
          try {
            const parsed = JSON.parse(res.board.boardJson) as BoardviewDocument;
            if (
              parsed &&
              Array.isArray(parsed.components) &&
              parsed.components.length > 0
            ) {
              built = {
                ...parsed,
                id: String(res.board.id),
                brandName:
                  res.brand?.nameEn || res.brand?.name || parsed.brandName || 'Phone',
                brandSlug: res.brand?.slug || parsed.brandSlug || 'samsung',
                modelName: cleanModelName || parsed.modelName,
                modelSlug: res.model.slug || parsed.modelSlug,
                boardVersion: res.board.boardVersion || parsed.boardVersion,
              };
            }
          } catch {
            built = null;
          }
        }

        if (!built) {
          built = buildConnectivityDocumentFromSeed({
            boardId: res.board.id,
            brandName: res.brand?.nameEn || res.brand?.name || 'Phone',
            brandSlug: res.brand?.slug || 'samsung',
            modelName: cleanModelName,
            modelSlug: res.model.slug,
            boardVersion: res.board.boardVersion,
          });
        }

        saveBoardToOfflineCache(built);
        setCachedBoards(listOfflineCachedBoards());
        setDoc(built);

        const matchedSec = initialSectionSlug
          ? built.sections?.find(
              (s) =>
                s.slug === initialSectionSlug ||
                String(s.id) === String(initialSectionSlug)
            )
          : null;

        if (matchedSec?.circuitSlug) {
          setReturnPath(
            `/boardviews/device/${res.board.id}/circuit/${matchedSec.circuitSlug}`
          );
        } else {
          setReturnPath(`/boardviews/device/${res.board.id}`);
        }

        applySeoMetadata({
          title: matchedSec
            ? `${matchedSec.nameAr} · ${built.modelName} | Soft Empire`
            : `عارض المخطط · ${built.brandName} ${built.modelName} | Soft Empire`,
          description: `عارض البورد فيو التفاعلي لهاتف ${built.brandName} ${built.modelName} (${built.boardVersion}).`,
          path: `/boardviews/viewer/${boardId}`,
        });
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 403) {
          setDoc(null);
          setPaywallState({
            reason: err.message,
            requiredLevel: String(err.data?.requiredLevel || 'pro'),
            modelId: Number(err.data?.modelId) || undefined,
            boardVersion: String(err.data?.boardVersion || ''),
            accessStatus: (err.data?.accessStatus as BoardviewAccessStatus) || null,
          });
          setPaywallModalOpen(true);
          return;
        }

        const offline = loadBoardFromOfflineCache(boardId);
        if (offline) {
          setDoc(offline.doc);
          setIsOfflineCached(true);
          setReturnPath(`/boardviews/device/${boardId}`);
          showToast(
            'تم فتح النسخة المحفوظة محلياً (وضع عدم الاتصال).',
            'info'
          );
          return;
        }

        if (err instanceof ApiError && err.status === 404) {
          setDoc(null);
          setLoadError('المخطط المطلوب غير موجود أو تم أرشفته.');
          return;
        }

        setDoc(null);
        setLoadError(
          err instanceof Error
            ? err.message
            : 'تعذر تحميل المخطط. تأكد من اتصالك بالإنترنت وأعد المحاولة.'
        );
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [boardId, firebaseUser, getToken, initialSectionSlug, reloadSeq, showToast]);

  // Card facts for the selected component (part code, chains, siblings, guide text).
  useEffect(() => {
    const designator = selectedComponent?.designator;
    if (!designator || !doc?.brandSlug || !doc?.modelSlug) {
      setPartFacts(null);
      return;
    }
    let alive = true;
    loadPartFacts(`${doc.brandSlug}/${doc.modelSlug}`, designator)
      .then((facts) => {
        if (alive) setPartFacts(facts);
      })
      .catch(() => {
        if (alive) setPartFacts(null);
      });
    return () => {
      alive = false;
    };
  }, [selectedComponent?.designator, doc?.brandSlug, doc?.modelSlug]);

  // Auto-focus section bounding box & optional initial component after doc mounts
  useEffect(() => {
    if (loading || !doc) return;
    const timer = window.setTimeout(() => {
      if (activeSection) {
        canvasRef.current?.fitSection(activeSection.bbox);
      }
      if (initialNetName && (doc.nets ?? []).some((n) => n.name === initialNetName)) {
        setSelectedNets([initialNetName]);
        setIsolatedNet(initialNetName);
        setSelectedComponent(null);
        setSelectedPin(null);
        setDrawer('inspect');
      }
      if (initialComponentDesignator) {
        const comp = doc.components.find(
          (c) =>
            c.designator.toLowerCase() ===
            initialComponentDesignator.toLowerCase()
        );
        if (comp) {
          if (comp.side !== side) setSide(comp.side);
          const compNets = getUniqueComponentNets(comp);
          setSelectedComponent(comp);
          setSelectedPin(null);
          setSelectedNets(compNets);
          setIsolatedNet(null);
          setDrawer('inspect');
        }
      }
    }, 60);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, doc?.id, initialSectionSlug, initialComponentDesignator, initialNetName]);

  const persistPrefs = useCallback(
    (
      nextCustomPins?: Record<string, PinCustomData>,
      nextBookmarks?: BoardBookmark[]
    ) => {
      savePrefs(boardId, {
        view: {
          scale: cameraRef.current.scale,
          x: cameraRef.current.x,
          y: cameraRef.current.y,
          rotation,
          side,
          mode,
          layers,
        },
        customPins: nextCustomPins ?? customPinData,
        bookmarks: nextBookmarks ?? bookmarks,
      });
    },
    [boardId, bookmarks, customPinData, layers, mode, rotation, side]
  );

  useEffect(() => {
    if (!loading && doc) {
      persistPrefs();
    }
  }, [side, mode, rotation, layers, loading, doc, persistPrefs]);

  useEffect(() => {
    if (!selectedPin) return;
    const saved = customPinData[selectedPin.id];
    setPinDiodeInput(saved?.diodeMeasured ?? '');
    setPinResInput(saved?.resistanceMeasured ?? '');
    setPinNoteInput(saved?.note ?? '');
  }, [selectedPin, customPinData]);

  // Active highlight net set (isolated single net overrides multi-net component selection)
  const effectiveHighlightNets = useMemo(
    () => (isolatedNet ? [isolatedNet] : selectedNets),
    [isolatedNet, selectedNets]
  );

  // All connected components & pins for the currently highlighted net(s)
  const connectedNetEntries = useMemo(() => {
    if (!doc || effectiveHighlightNets.length === 0) return [];
    const netSet = new Set(effectiveHighlightNets);
    const entries: Array<{
      component: BoardComponent;
      pin: BoardPin;
      netName: string;
    }> = [];
    for (const comp of doc.components) {
      for (const pin of comp.pins) {
        if (netSet.has(pin.net)) {
          entries.push({ component: comp, pin, netName: pin.net });
        }
      }
    }
    return entries;
  }, [doc, effectiveHighlightNets]);

  // What the tapped part connects to, expressed on the photograph: the parts
  // that share a net with it and are themselves placed on the photo. The rest
  // of the net is counted but cannot be drawn, because the manual photograph
  // only gives positions for the designators it labels.
  const photoPath = useMemo<PhotoPath | null>(() => {
    if (!photoSide || !selectedComponent) return null;
    const placed = new Map(photoSide.hotspots.map((h) => [h.designator, h]));
    const self = placed.get(selectedComponent.designator);
    const nodes = new Map<string, { designator: string; x: number; y: number; nets: Set<string> }>();
    const others = new Set<string>();
    for (const entry of connectedNetEntries) {
      const d = entry.component.designator;
      if (!d || d === selectedComponent.designator) continue;
      others.add(entry.component.id);
      const spot = placed.get(d);
      if (!spot) continue;
      const node = nodes.get(d) ?? { designator: d, x: spot.x, y: spot.y, nets: new Set<string>() };
      node.nets.add(entry.netName);
      nodes.set(d, node);
    }
    return {
      self: self ? { x: self.x, y: self.y } : null,
      nodes: [...nodes.values()].map((n) => ({
        designator: n.designator,
        x: n.x,
        y: n.y,
        nets: [...n.nets],
      })),
      totalComponents: others.size,
      netNames: effectiveHighlightNets.slice(0, 3),
    };
  }, [photoSide, selectedComponent, connectedNetEntries, effectiveHighlightNets]);

  // Available power rails among currently highlighted nets
  const availablePowerRails = useMemo(() => {
    if (!doc || effectiveHighlightNets.length === 0) return [];
    return effectiveHighlightNets.filter(
      (n) => inferNetKind(n, doc.nets) === 'power'
    );
  }, [doc, effectiveHighlightNets]);

  useEffect(() => {
    if (availablePowerRails.length === 0) {
      setActivePowerNet(null);
      return;
    }
    if (!activePowerNet || !availablePowerRails.includes(activePowerNet)) {
      setActivePowerNet(availablePowerRails[0]);
    }
  }, [activePowerNet, availablePowerRails]);

  const activePowerChain = useMemo(() => {
    if (!doc || !activePowerNet) return null;
    return buildPowerPathChain(activePowerNet, doc);
  }, [activePowerNet, doc]);

  // Search index
  const searchResults = useMemo(() => {
    if (!doc) return { components: [], nets: [], pins: [] };
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { components: [], nets: [], pins: [] };

    const matchedComponents = doc.components
      .filter(
        (c) =>
          c.designator.toLowerCase().includes(q) ||
          c.value.toLowerCase().includes(q)
      )
      .slice(0, 12);

    const netSet = new Map<string, number>();
    const matchedPins: Array<{ comp: BoardComponent; pin: BoardPin }> = [];

    for (const comp of doc.components) {
      for (const pin of comp.pins) {
        if (pin.net.toLowerCase().includes(q)) {
          netSet.set(pin.net, (netSet.get(pin.net) ?? 0) + 1);
        }
        const fullPin = `${comp.designator}-${pin.pinNumber}`.toLowerCase();
        const dotPin = `${comp.designator}.${pin.pinNumber}`.toLowerCase();
        if (
          matchedPins.length < 10 &&
          (fullPin.includes(q) ||
            dotPin.includes(q) ||
            pin.pinNumber.toLowerCase() === q)
        ) {
          matchedPins.push({ comp, pin });
        }
      }
    }

    const matchedNets = Array.from(netSet.entries())
      .slice(0, 10)
      .map(([net, count]) => ({ net, count }));

    return {
      components: matchedComponents,
      nets: matchedNets,
      pins: matchedPins,
    };
  }, [doc, searchQuery]);

  // Tap handlers
  const handleSelectComponent = useCallback((comp: BoardComponent | null) => {
    if (!comp) {
      setSelectedComponent(null);
      setSelectedPin(null);
      setSelectedNets([]);
      setIsolatedNet(null);
      return;
    }
    const netsList = getUniqueComponentNets(comp);
    setSelectedComponent(comp);
    setSelectedPin(null);
    setSelectedNets(netsList);
    setIsolatedNet(null);
    setDrawer('inspect');
    // Tapped on the board itself: on a phone, pull the sheet back and lift the
    // part into the visible strip so the finger target is not covered.
    if (window.innerWidth < 768) {
      if (sheetH > 34) setSheetH(30);
      window.setTimeout(() => {
        canvasRef.current?.focusOnPoint(
          comp.x + comp.w / 2,
          comp.y + comp.h / 2,
          Math.max(cameraRef.current.scale, 1.4)
        );
      }, 90);
    }
  }, [sheetH]);

  // Tapping a marker on the board photograph. Designators the manual labels but
  // the connectivity document does not carry get a stand-in component so the
  // diagnostic card still opens with what we actually know about them.
  const handlePhotoSelect = useCallback(
    (designator: string) => {
      const existing = doc?.components.find((c) => c.designator === designator);
      if (existing) {
        handleSelectComponent(existing);
        return;
      }
      const spot = A12_BOARD_PHOTO[side]?.hotspots.find((h) => h.designator === designator);
      if (!spot) return;
      handleSelectComponent({
        id: `photo-${designator}`,
        designator,
        kind: 'ic',
        side,
        x: spot.x,
        y: spot.y,
        w: 40,
        h: 40,
        value: '',
        package: '',
        description: spot.ar,
        sectionId: null,
        sectionSlug: null,
        circuitSlug: null,
        isKey: false,
        pins: [],
      } as BoardComponent);
    },
    [doc, side, handleSelectComponent]
  );

  const handleSelectPin = useCallback((pin: BoardPin, comp: BoardComponent) => {
    setSelectedComponent(comp);
    setSelectedPin(pin);
    setSelectedNets([pin.net]);
    setIsolatedNet(null);
    setDrawer('inspect');
  }, []);

  const handleSelectNet = useCallback((netName: string) => {
    setSelectedPin(null);
    setSelectedNets([netName]);
    setIsolatedNet(null);
    setDrawer('inspect');
  }, []);

  const handleToggleIsolateNet = useCallback(
    (netName: string) => {
      setIsolatedNet((prev) => {
        const next = prev === netName ? null : netName;
        if (next) {
          showToast(`تم عزل المسار ${next} وإخفاء باقي المسارات`, 'info');
        }
        return next;
      });
    },
    [showToast]
  );

  const handleClearSelection = useCallback(() => {
    setSelectedComponent(null);
    setSelectedPin(null);
    setSelectedNets([]);
    setIsolatedNet(null);
    setDrawer((prev) => (prev === 'inspect' ? 'none' : prev));
  }, []);

  const onSheetDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    sheetDrag.current = { startY: e.clientY, startH: sheetH };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onSheetDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = sheetDrag.current;
    if (!start) return;
    const deltaVh = ((start.startY - e.clientY) / window.innerHeight) * 100;
    setSheetH(Math.min(88, Math.max(22, start.startH + deltaVh)));
  };
  const onSheetDragEnd = () => {
    sheetDrag.current = null;
  };

  const jumpToComponent = (comp: BoardComponent, pin?: BoardPin) => {
    const needsSideFlip = comp.side !== side;
    if (needsSideFlip) {
      setSide(comp.side);
    }
    const targetX = pin ? comp.x + pin.rx + pin.rw / 2 : comp.x + comp.w / 2;
    const targetY = pin ? comp.y + pin.ry + pin.rh / 2 : comp.y + comp.h / 2;
    setSelectedComponent(comp);
    // On a phone the sheet covers the bottom of the board, so collapse it back
    // to the compact height before centring the part in the space that is left.
    const collapseSheet = window.innerWidth < 768 && sheetH > 34;
    if (collapseSheet) setSheetH(30);
    if (pin) {
      setSelectedPin(pin);
      if (!isolatedNet) {
        setSelectedNets([pin.net]);
      }
    } else {
      setSelectedPin(null);
      if (!isolatedNet) {
        setSelectedNets(getUniqueComponentNets(comp));
      }
    }
    setDrawer('inspect');
    window.setTimeout(
      () => {
        canvasRef.current?.focusOnPoint(targetX, targetY, pin ? 2.5 : 1.9);
      },
      (needsSideFlip ? 40 : 16) + (collapseSheet ? 90 : 0)
    );
  };

  const handleSavePinCustomData = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPin) return;
    const updated: Record<string, PinCustomData> = {
      ...customPinData,
      [selectedPin.id]: {
        diodeMeasured: pinDiodeInput.trim() || undefined,
        resistanceMeasured: pinResInput.trim() || undefined,
        note: pinNoteInput.trim() || undefined,
        updatedAt: new Date().toISOString(),
      },
    };
    setCustomPinData(updated);
    persistPrefs(updated, undefined);
    showToast(
      `تم حفظ قياسات وملاحظة ${selectedPin.designator}.${selectedPin.pinNumber}`,
      'success'
    );
  };

  const primaryNetLabel = isolatedNet ?? selectedNets[0] ?? null;

  const toggleBookmarkCurrent = () => {
    if (!selectedComponent && !primaryNetLabel) return;
    const id = selectedPin
      ? `pin:${selectedPin.id}`
      : isolatedNet
      ? `net:${isolatedNet}`
      : selectedComponent
      ? `comp:${selectedComponent.id}`
      : `net:${primaryNetLabel}`;

    const exists = bookmarks.some((b) => b.id === id);
    let next: BoardBookmark[];
    if (exists) {
      next = bookmarks.filter((b) => b.id !== id);
      showToast('تمت إزالة الإشارة المرجعية', 'info');
    } else {
      const targetComp = selectedComponent ?? connectedNetEntries[0]?.component;
      const targetPin = selectedPin ?? connectedNetEntries[0]?.pin;
      const newBookmark: BoardBookmark = {
        id,
        targetType: selectedPin ? 'pin' : isolatedNet ? 'net' : 'component',
        label: selectedPin
          ? `${selectedPin.designator}.${selectedPin.pinNumber}`
          : isolatedNet
          ? isolatedNet
          : selectedComponent!.designator,
        sublabel: selectedPin
          ? selectedPin.net
          : isolatedNet
          ? `مسار (${connectedNetEntries.length} نقطة)`
          : selectedComponent!.value,
        side: targetComp?.side ?? side,
        x: targetComp
          ? targetComp.x + (targetPin ? targetPin.rx : targetComp.w / 2)
          : 800,
        y: targetComp
          ? targetComp.y + (targetPin ? targetPin.ry : targetComp.h / 2)
          : 480,
        componentId: targetComp?.id,
        pinId: targetPin?.id,
        netName: primaryNetLabel ?? undefined,
        createdAt: new Date().toISOString(),
      };
      next = [newBookmark, ...bookmarks];
      showToast('تم حفظ الإشارة المرجعية للرجوع السريع', 'success');
    }
    setBookmarks(next);
    persistPrefs(undefined, next);
  };

  const isCurrentBookmarked = useMemo(() => {
    const id = selectedPin
      ? `pin:${selectedPin.id}`
      : isolatedNet
      ? `net:${isolatedNet}`
      : selectedComponent
      ? `comp:${selectedComponent.id}`
      : primaryNetLabel
      ? `net:${primaryNetLabel}`
      : '';
    return Boolean(id && bookmarks.some((b) => b.id === id));
  }, [bookmarks, isolatedNet, primaryNetLabel, selectedComponent, selectedPin]);

  const toggleLayer = (key: keyof ViewerLayers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Long-press pointer handlers for net rows
  const handleNetPointerDown = (netName: string) => {
    longPressTriggeredRef.current = false;
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      handleToggleIsolateNet(netName);
    }, 450);
  };

  const cancelLongPressTimer = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[var(--bg)] text-[var(--ink)]">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--link-and-active)]">
          <Cpu className="h-7 w-7 animate-spin" />
        </div>
        <p className="text-sm font-bold text-[var(--text-muted)]">
          جاري تحميل المخطط المترابط ومسارات التوصيل...
        </p>
      </div>
    );
  }

  if (paywallState) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[var(--bg)] text-[var(--ink)]">
        <header className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
          <button
            type="button"
            onClick={() => onNavigate(returnPath)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)]"
          >
            <ArrowRight className="h-4 w-4 text-[var(--link-and-active)]" />
            <span>العودة للمخططات</span>
          </button>
          <span className="text-xs font-bold text-[var(--warning)]">محتوى للمشتركين</span>
        </header>

        <div className="mx-auto my-auto w-full max-w-2xl px-4 py-10">
          <div className="bv-glass-surface space-y-5 rounded-[24px] border border-[var(--warning-border)] p-6 text-center sm:p-8">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]">
              <Lock className="h-8 w-8" />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-extrabold text-[var(--ink)] sm:text-2xl">
                هذا المخطط يتطلب اشتراكاً أو رصيد موديلات
              </h1>
              {paywallState.boardVersion && (
                <p className="font-mono text-xs text-[var(--link-and-active)]" dir="ltr">
                  {paywallState.boardVersion} ·{' '}
                  {(paywallState.requiredLevel || 'pro').toUpperCase()}
                </p>
              )}
              <p className="mx-auto max-w-lg text-sm leading-relaxed text-[var(--text-muted)]">
                {paywallState.reason}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPaywallModalOpen(true)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[var(--brand)] px-7 py-3.5 text-sm font-extrabold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
              >
                <Crown className="h-4 w-4 text-[var(--accent)]" />
                <span>عرض الباقات والفتح الفوري</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/boardviews')}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-5 py-3.5 text-sm font-bold text-[var(--ink)] hover:border-[var(--brand)]"
              >
                <span>تصفح المخططات المجانية</span>
              </button>
            </div>
          </div>
        </div>

        <BoardviewsPaywallModal
          open={paywallModalOpen}
          onClose={() => setPaywallModalOpen(false)}
          onNavigate={onNavigate}
          reasonMessage={paywallState.reason}
          requiredLevel={paywallState.requiredLevel}
          targetModelId={paywallState.modelId}
          accessStatus={paywallState.accessStatus}
          onAccessUpdated={() => {
            setPaywallModalOpen(false);
            setReloadSeq((s) => s + 1);
          }}
        />
      </div>
    );
  }

  if (loadError || !doc) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-[var(--bg)] px-4 text-center text-[var(--ink)]">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]">
          <WifiOff className="h-8 w-8" />
        </div>
        <div className="max-w-md space-y-2">
          <h1 className="text-xl font-extrabold text-[var(--ink)]">تعذر فتح المخطط</h1>
          <p className="text-sm text-[var(--text-muted)]">
            {loadError || 'لم نتمكن من تحميل بيانات اللوحة حالياً.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setReloadSeq((s) => s + 1)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
          >
            <RefreshCw className="h-4 w-4" />
            <span>إعادة المحاولة</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/boardviews')}
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-bold text-[var(--ink)] hover:border-[var(--brand)]"
          >
            العودة للمكتبة
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[var(--bg)] text-[var(--ink)]"
      style={{ touchAction: 'pan-y', overscrollBehavior: 'contain' }}
    >
      {/* Top Professional CAD Toolbar */}
      <header className="z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 sm:px-4">
        {/* Back + Mode Toggle + Active Section Indicator */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate(returnPath)}
            title={activeSection ? 'العودة للأقسام' : 'العودة للدوائر'}
            className="inline-flex h-11 min-w-[44px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-xs font-bold text-[var(--ink)] transition hover:border-[var(--brand)]"
          >
            <ArrowRight className="h-4 w-4 text-[var(--link-and-active)]" />
            <span className="hidden sm:inline">
              {activeSection ? 'الأقسام' : 'الدوائر'}
            </span>
          </button>

          <div
            className="inline-flex h-11 items-center rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1"
            role="group"
            aria-label="وضع العرض"
          >
            <button
              type="button"
              onClick={() => setMode('pcb')}
              className={`h-9 rounded-lg px-2.5 text-xs font-bold transition sm:px-3 ${
                mode === 'pcb'
                  ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                  : 'text-[var(--text-muted)] hover:text-[var(--ink)]'
              }`}
              dir="ltr"
            >
              خريطة اللوحة
            </button>
            <button
              type="button"
              onClick={() => setMode('schematic')}
              className={`h-9 rounded-lg px-2.5 text-xs font-bold transition sm:px-3 ${
                mode === 'schematic'
                  ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                  : 'text-[var(--text-muted)] hover:text-[var(--ink)]'
              }`}
              dir="ltr"
            >
              المخطط
            </button>
          </div>
        </div>

        {/* Center / Left Tools (44px+ touch targets) */}
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto py-0.5">
          {activeSection && (
            <>
              <button
                type="button"
                onClick={() => setShowRestOfBoard((v) => !v)}
                aria-pressed={showRestOfBoard}
                title="تبديل عرض أو تعتيم باقي أجزاء اللوحة"
                className={`inline-flex h-11 min-w-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                  showRestOfBoard
                    ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]'
                    : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink)] hover:border-[var(--brand)]'
                }`}
              >
                {showRestOfBoard ? (
                  <Eye className="h-4 w-4 shrink-0" />
                ) : (
                  <EyeOff className="h-4 w-4 shrink-0" />
                )}
                <span>عرض باقي اللوحة</span>
              </button>

              <ToolbarIconButton
                label="ملاءمة القسم الحالي"
                onClick={() => canvasRef.current?.fitSection(activeSection.bbox)}
                icon={<Focus className="h-4 w-4" />}
              />
            </>
          )}

          <ToolbarIconButton
            label="عرض كامل اللوحة"
            onClick={() =>
              photoSide ? photoRef.current?.reset() : canvasRef.current?.fitToScreen()
            }
            icon={<Maximize2 className="h-4 w-4" />}
          />

          {A12_BOARD_PHOTO[side] && (
            <button
              type="button"
              onClick={() => setPhotoMode((v) => !v)}
              title={photoMode ? 'التبديل إلى المخطط' : 'التبديل إلى صورة اللوحة'}
              aria-pressed={photoMode}
              className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[11px] font-bold transition ${
                photoMode
                  ? 'border-[var(--brand)] bg-[var(--brand)] text-white'
                  : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink)] hover:border-[var(--brand)]'
              }`}
            >
              <ImageIcon className="h-4 w-4 shrink-0" />
              <span>{photoMode ? 'صورة اللوحة' : 'المخطط'}</span>
            </button>
          )}

          <div className="mx-0.5 h-6 w-px bg-[var(--border)]" aria-hidden="true" />

          <ToolbarIconButton
            active={tool === 'select'}
            label="أداة التحديد (Select)"
            onClick={() => setTool('select')}
            icon={<MousePointer2 className="h-4 w-4" />}
          />
          <ToolbarIconButton
            active={tool === 'pan'}
            label="أداة التحريك (Pan)"
            onClick={() => setTool('pan')}
            icon={<Hand className="h-4 w-4" />}
          />

          <div className="mx-0.5 h-6 w-px bg-[var(--border)]" aria-hidden="true" />

          <ToolbarIconButton
            label="تكبير"
            onClick={() =>
              photoSide ? photoRef.current?.zoomIn() : canvasRef.current?.zoomIn()
            }
            icon={<ZoomIn className="h-4 w-4" />}
          />
          <ToolbarIconButton
            label="تصغير"
            onClick={() =>
              photoSide ? photoRef.current?.zoomOut() : canvasRef.current?.zoomOut()
            }
            icon={<ZoomOut className="h-4 w-4" />}
          />
          <ToolbarIconButton
            label="تدوير 90 درجة"
            onClick={() =>
              setRotation((prev) => ((prev + 90) % 360) as 0 | 90 | 180 | 270)
            }
            icon={<RotateCw className="h-4 w-4" />}
          />
          <button
            type="button"
            onClick={() => setSide((s) => (s === 'top' ? 'bottom' : 'top'))}
            title="قلب الوجه العلوي / السفلي"
            aria-label="قلب الوجه العلوي / السفلي"
            className={`inline-flex h-11 min-w-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition ${
              side === 'bottom'
                ? 'border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]'
                : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink)] hover:border-[var(--brand)]'
            }`}
          >
            <FlipHorizontal2 className="h-4 w-4 shrink-0" />
            <span className="text-[11px] font-bold">
              {side === 'top' ? 'علوي' : 'سفلي'}
            </span>
          </button>

          <ToolbarIconButton
            active={layers.measurements}
            label="إظهار / إخفاء قيم القياسات (Diode / Ref)"
            onClick={() => toggleLayer('measurements')}
            icon={<Activity className="h-4 w-4" />}
          />

          <div className="mx-0.5 h-6 w-px bg-[var(--border)]" aria-hidden="true" />

          <ToolbarIconButton
            active={drawer === 'search'}
            label="بحث بالمكوّن أو المسار"
            onClick={() =>
              setDrawer((d) => (d === 'search' ? 'none' : 'search'))
            }
            icon={<Search className="h-4 w-4" />}
          />
          <ToolbarIconButton
            active={drawer === 'layers'}
            label="إدارة الطبقات"
            onClick={() =>
              setDrawer((d) => (d === 'layers' ? 'none' : 'layers'))
            }
            icon={<Layers className="h-4 w-4" />}
          />
          <ToolbarIconButton
            active={drawer === 'settings'}
            label="الإعدادات والإشارات المرجعية"
            onClick={() =>
              setDrawer((d) => (d === 'settings' ? 'none' : 'settings'))
            }
            icon={<Settings className="h-4 w-4" />}
          />
        </div>
      </header>

      {/* Main Viewport Area - PCB Canvas stays dark in both modes */}
      <div className="relative flex-1 overflow-hidden bg-[#05070E]">
        {photoSide ? (
          <BoardPhotoCanvas
            ref={photoRef}
            side={photoSide}
            bottomInset={
              isNarrowScreen && drawer !== 'none'
                ? Math.round((sheetH / 100) * viewportH)
                : 0
            }
            selectedDesignator={selectedComponent?.designator ?? null}
            path={photoPath}
            onSelect={handlePhotoSelect}
            onBackgroundTap={handleClearSelection}
          />
        ) : (
        <BoardviewCanvas
          ref={canvasRef}
          doc={doc}
          side={side}
          mode={mode}
          tool={tool}
          rotation={rotation}
          layers={layers}
          activeSection={activeSection}
          showRestOfBoard={showRestOfBoard}
          selectedComponentId={selectedComponent?.id ?? null}
          selectedPinId={selectedPin?.id ?? null}
          selectedNets={selectedNets}
          isolatedNet={isolatedNet}
          customPinData={customPinData}
          initialView={savedInitialView}
          bottomInset={
            isNarrowScreen && drawer !== 'none'
              ? Math.round((sheetH / 100) * viewportH)
              : 0
          }
          onSelectComponent={handleSelectComponent}
          onSelectPin={handleSelectPin}
          onSelectNet={(net) => handleSelectNet(net)}
          onClearSelection={handleClearSelection}
          onViewChange={(view) => {
            cameraRef.current = view;
            savePrefs(boardId, {
              view: {
                ...view,
                rotation,
                side,
                mode,
                layers,
              },
              customPins: customPinData,
              bookmarks,
            });
          }}
        />
        )}

        {/* Top HUD: Active Section Banner or Highlighted Net Banner */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-center justify-center gap-2">
          {photoSide && selectedComponent && photoPath && (
            <div className="pointer-events-auto flex max-w-full flex-col items-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 px-3 py-1.5 text-[11px] shadow-[var(--shadow)]">
              {photoPath.totalComponents === 0 && photoPath.netNames.length === 0 ? (
                <div className="text-[var(--ink-muted,#6b7280)]">
                  لا توجد بيانات شبكة لهذا المكوّن في الدليل، فالمخطط لا يسجّل أطرافًا
                  له.
                </div>
              ) : (
                <>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="font-bold text-[var(--link-and-active)]">
                  {photoPath.netNames.length > 0
                    ? photoPath.netNames.join(' · ')
                    : 'بدون شبكة'}
                </span>
                <span className="text-[var(--ink)]">
                  {photoPath.totalComponents} مكوّن على الشبكة
                </span>
                <span className="font-bold text-[#0d7d92]">
                  {photoPath.nodes.length} منها على الصورة
                </span>
                {photoPath.nodes.length > 0 && (
                  <span className="text-[var(--ink-muted,#6b7280)]">
                    · المكوّنات المحددة بالسماوي متصلة، اضغط أي واحد للتنقل
                  </span>
                )}
              </div>
              {photoPath.nodes.length > 0 && (
                <div className="text-[10px] text-[var(--ink-muted,#6b7280)]">
                  الخطوط المنقّطة توصيل منطقي بين المكوّنات، وليست مسارًا نحاسيًا على اللوحة
                </div>
              )}
                </>
              )}
            </div>
          )}
          {activeSection && effectiveHighlightNets.length === 0 && (
            <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs shadow-[var(--shadow)]">
              <span className="font-bold text-[var(--link-and-active)]">القسم:</span>
              <span className="font-extrabold text-[var(--ink)]">
                {activeSection.nameAr}
              </span>
              <button
                type="button"
                onClick={() => onNavigate(`/boardviews/viewer/${boardId}`)}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--brand)]"
              >
                عرض اللوحة كاملة
              </button>
            </div>
          )}

          {effectiveHighlightNets.length > 0 && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--success-border)] bg-[var(--surface)] px-3.5 py-2 text-xs shadow-[var(--shadow)]">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--success)]" />
              {isolatedNet ? (
                <>
                  <span className="font-bold text-[var(--warning)]">مسار معزول:</span>
                  <span className="font-mono font-extrabold text-[var(--success)]" dir="ltr">
                    {isolatedNet}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsolatedNet(null)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--brand)]"
                  >
                    إلغاء العزل
                  </button>
                </>
              ) : (
                <>
                  <span className="font-mono font-bold text-[var(--success)]" dir="ltr">
                    {effectiveHighlightNets.length === 1
                      ? effectiveHighlightNets[0]
                      : `${effectiveHighlightNets.length} مسارات متصلة`}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    ({connectedNetEntries.length} نقطة)
                  </span>
                </>
              )}
              <button
                type="button"
                onClick={handleClearSelection}
                aria-label="إلغاء التحديد"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom-Left Device Label */}
        <div
          dir="ltr"
          className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs shadow-[var(--shadow)]"
        >
          <span className="font-bold text-[var(--link-and-active)]">{doc.brandName}</span>
          <span className="text-[var(--text-faint)]">|</span>
          <span className="font-bold text-[var(--ink)]">{doc.modelName}</span>
          <span className="text-[var(--text-faint)]">|</span>
          <span className="font-mono text-[var(--text-muted)]">{doc.boardVersion}</span>
          <span className="hidden text-[var(--text-faint)] sm:inline">|</span>
          <span className="hidden font-mono text-[11px] text-[var(--text-muted)] sm:inline">
            {doc.components.length} قطعة · {side === 'top' ? 'الوجه العلوي' : 'الوجه السفلي'}
          </span>
          {isOfflineCached && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--warning)]">
              <WifiOff className="h-3 w-3" />
              بدون إنترنت
            </span>
          )}
        </div>

        {/* Responsive Bottom Sheet (mobile) / Side Panel (desktop) */}
        {drawer !== 'none' && (
          <aside
            aria-label="لوحة فحص المكونات والمسارات"
            style={{ '--sheet-h': `${sheetH}vh` } as React.CSSProperties}
            className="
              absolute z-30 flex flex-col overflow-hidden border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]
              inset-x-0 bottom-0 h-[var(--sheet-h)] max-h-[88vh] rounded-t-3xl
              md:inset-x-auto md:top-3 md:right-3 md:bottom-3 md:h-auto md:w-[390px] md:max-h-none md:rounded-[20px]
            "
          >
            {/* Mobile drag handle: pull the sheet down to see the board again */}
            <div
              role="separator"
              aria-label="اسحب لتغيير ارتفاع البطاقة"
              aria-orientation="horizontal"
              onPointerDown={onSheetDragStart}
              onPointerMove={onSheetDragMove}
              onPointerUp={onSheetDragEnd}
              onPointerCancel={onSheetDragEnd}
              className="flex touch-none cursor-grab justify-center py-2.5 active:cursor-grabbing md:hidden"
            >
              <span className="h-1.5 w-10 rounded-full bg-[var(--border)]" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
              <span className="text-sm font-extrabold text-[var(--ink)]">
                {drawer === 'layers' && 'إدارة الطبقات (Layers)'}
                {drawer === 'search' && 'بحث في المكونات والمسارات'}
                {drawer === 'settings' && 'الإعدادات والإشارات المرجعية'}
                {drawer === 'inspect' &&
                  (isolatedNet
                    ? `المسار المعزول: ${isolatedNet}`
                    : selectedComponent
                    ? `فحص المكوّن: ${selectedComponent.designator}`
                    : primaryNetLabel
                    ? `المسار: ${primaryNetLabel}`
                    : 'التفاصيل')}
              </span>

              <div className="flex items-center gap-1.5">
                {drawer === 'inspect' &&
                  (selectedComponent || primaryNetLabel) && (
                    <button
                      type="button"
                      onClick={toggleBookmarkCurrent}
                      aria-label="حفظ كإشارة مرجعية"
                      className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border transition ${
                        isCurrentBookmarked
                          ? 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                          : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {isCurrentBookmarked ? (
                        <BookmarkCheck className="h-4 w-4" />
                      ) : (
                        <Bookmark className="h-4 w-4" />
                      )}
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => setDrawer('none')}
                  aria-label="إغلاق اللوحة"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)] hover:text-[var(--ink)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-4">
              {/* 1. LAYERS PANEL */}
              {drawer === 'layers' && (
                <div className="space-y-2.5">
                  {(
                    [
                      [
                        'silkscreen',
                        'طباعة الحرير (Designators)',
                        'إظهار أسماء العناصر U201, L503, C511',
                      ],
                      [
                        'outlines',
                        'حدود العناصر وأغطية الحماية',
                        'عرض إطارات الآيسيهات والـ Shield Cans',
                      ],
                      [
                        'pinNumbers',
                        'أرقام الأرجل (Pin Numbers)',
                        'عرض رقم كل رجل داخل المخطط عند التقريب',
                      ],
                      [
                        'netNames',
                        'أسماء المسارات (Net Names)',
                        'عرض اسم المسار داخل نقاط التوصيل',
                      ],
                      [
                        'measurements',
                        'قيم القياسات (Diode / Ω)',
                        'إظهار شارات الممانعة المرجعية والمخصصة',
                      ],
                      [
                        'netLines',
                        'خطوط التوصيل المتعامدة (Traces)',
                        'رسم المسارات النحاسية وخطوط الربط الخضراء',
                      ],
                    ] as Array<[keyof ViewerLayers, string, string]>
                  ).map(([key, title, desc]) => (
                    <label
                      key={key}
                      className="flex min-h-[56px] cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 transition hover:border-[var(--brand)]"
                    >
                      <div>
                        <div className="text-sm font-bold text-[var(--ink)]">{title}</div>
                        <div className="text-xs text-[var(--text-muted)]">{desc}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={layers[key]}
                        onChange={() => toggleLayer(key)}
                        className="h-5 w-5 cursor-pointer accent-[var(--brand)]"
                      />
                    </label>
                  ))}
                </div>
              )}

              {/* 2. SEARCH PANEL */}
              {drawer === 'search' && (
                <div className="space-y-4">
                  <div className="relative">
                    <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
                    <input
                      type="search"
                      autoFocus
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ابحث مثل: U201 أو L503 أو VBUS أو VPH_PWR"
                      className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] pr-10 pl-3 text-sm text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                    />
                  </div>

                  {!searchQuery.trim() ? (
                    <div className="space-y-2 text-xs text-[var(--text-muted)]">
                      <p className="font-semibold text-[var(--ink)]">بحث سريع:</p>
                      <div className="flex flex-wrap gap-2" dir="ltr">
                        {[
                          'U201',
                          'U301',
                          'U401',
                          'L503',
                          'VBUS',
                          'VPH_PWR',
                          'VDD_CORE',
                          'LCD_BL_ANODE',
                        ].map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => setSearchQuery(q)}
                            className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 font-mono text-xs text-[var(--link-and-active)] hover:border-[var(--brand)]"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {searchResults.nets.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-xs font-bold text-[var(--success)]">
                            المسارات (Nets)
                          </p>
                          {searchResults.nets.map((item) => (
                            <button
                              key={item.net}
                              type="button"
                              onClick={() => {
                                handleSelectNet(item.net);
                                const firstMatch = doc.components
                                  .flatMap((c) => c.pins.map((p) => ({ c, p })))
                                  .find((x) => x.p.net === item.net);
                                if (firstMatch) {
                                  const needsFlip = firstMatch.c.side !== side;
                                  if (needsFlip) setSide(firstMatch.c.side);
                                  window.setTimeout(
                                    () => {
                                      canvasRef.current?.focusOnPoint(
                                        firstMatch.c.x + firstMatch.p.rx,
                                        firstMatch.c.y + firstMatch.p.ry,
                                        1.8
                                      );
                                    },
                                    needsFlip ? 40 : 16
                                  );
                                }
                              }}
                              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-left hover:border-[var(--success-border)]"
                              dir="ltr"
                            >
                              <span className="font-mono text-xs font-bold text-[var(--success)]">
                                {item.net}
                              </span>
                              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                                {item.count} pins
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {searchResults.components.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-xs font-bold text-[var(--warning)]">
                            المكونات (Components)
                          </p>
                          {searchResults.components.map((comp) => (
                            <button
                              key={comp.id}
                              type="button"
                              onClick={() => jumpToComponent(comp)}
                              className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-left hover:border-[var(--brand)]"
                              dir="ltr"
                            >
                              <div>
                                <div className="font-mono text-xs font-bold text-[var(--ink)]">
                                  {comp.designator}{' '}
                                  <span className="text-[var(--text-muted)]">
                                    ({comp.side === 'top' ? 'الوجه العلوي' : 'الوجه السفلي'})
                                  </span>
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)]">
                                  {comp.value}
                                </div>
                              </div>
                              <Crosshair className="h-4 w-4 text-[var(--link-and-active)]" />
                            </button>
                          ))}
                        </div>
                      )}

                      {searchResults.pins.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-xs font-bold text-[var(--link-and-active)]">
                            الأرجل (Pins)
                          </p>
                          {searchResults.pins.map(({ comp, pin }) => (
                            <button
                              key={pin.id}
                              type="button"
                              onClick={() => jumpToComponent(comp, pin)}
                              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-left hover:border-[var(--brand)]"
                              dir="ltr"
                            >
                              <span className="font-mono text-xs font-bold text-[var(--ink)]">
                                {comp.designator}.{pin.pinNumber} →{' '}
                                <span className="text-[var(--success)]">{pin.net}</span>
                              </span>
                              <Crosshair className="h-3.5 w-3.5 text-[var(--link-and-active)]" />
                            </button>
                          ))}
                        </div>
                      )}

                      {searchResults.nets.length === 0 &&
                        searchResults.components.length === 0 &&
                        searchResults.pins.length === 0 && (
                          <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                            لا توجد نتائج مطابقة لـ «{searchQuery}»
                          </p>
                        )}
                    </div>
                  )}
                </div>
              )}

              {/* 3. SETTINGS & BOOKMARKS */}
              {drawer === 'settings' && (
                <div className="space-y-6">
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold text-[var(--warning)]">
                      الإشارات المرجعية المحفوظة ({bookmarks.length})
                    </h4>
                    {bookmarks.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">
                        حدد أي مكوّن أو مسار واضغط أيقونة الحفظ لإضافته هنا.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {bookmarks.map((bm) => (
                          <div
                            key={bm.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (bm.side !== side) setSide(bm.side);
                                if (bm.componentId) {
                                  const comp = doc.components.find(
                                    (c) => c.id === bm.componentId
                                  );
                                  if (comp) {
                                    const pin = bm.pinId
                                      ? comp.pins.find((p) => p.id === bm.pinId)
                                      : undefined;
                                    jumpToComponent(comp, pin);
                                    return;
                                  }
                                }
                                if (bm.netName) handleSelectNet(bm.netName);
                                canvasRef.current?.focusOnPoint(bm.x, bm.y, 2.2);
                              }}
                              className="min-h-[40px] flex-1 text-right"
                            >
                              <div className="font-mono text-xs font-bold text-[var(--ink)]" dir="ltr">
                                {bm.label}
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)]" dir="ltr">
                                {bm.sublabel}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const next = bookmarks.filter(
                                  (x) => x.id !== bm.id
                                );
                                setBookmarks(next);
                                persistPrefs(undefined, next);
                              }}
                              aria-label="حذف الإشارة المرجعية"
                              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[var(--text-faint)] hover:text-[var(--danger)]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 border-t border-[var(--divider)] pt-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-[var(--success)]">
                        المخططات المحفوظة أوفلاين ({cachedBoards.length})
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          const ok = saveBoardToOfflineCache(doc);
                          setCachedBoards(listOfflineCachedBoards());
                          showToast(
                            ok
                              ? 'تم حفظ المخطط محلياً للاستخدام بدون إنترنت'
                              : 'تعذر الحفظ بسبب امتلاء مساحة التخزين',
                            ok ? 'success' : 'error'
                          );
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--success)] hover:border-[var(--success)]"
                      >
                        <HardDriveDownload className="h-3.5 w-3.5" />
                        <span>حفظ الآن</span>
                      </button>
                    </div>
                    {cachedBoards.length > 0 && (
                      <div className="max-h-40 space-y-1.5 overflow-y-auto">
                        {cachedBoards.map((entry) => (
                          <div
                            key={entry.boardId}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setDrawer('none');
                                onNavigate(`/boardviews/viewer/${entry.boardId}`);
                              }}
                              className="min-w-0 flex-1 text-right"
                            >
                              <div className="truncate text-xs font-bold text-[var(--ink)]" dir="ltr">
                                {entry.brandName} {entry.modelName}
                              </div>
                              <div className="truncate text-[10px] text-[var(--text-muted)]" dir="ltr">
                                {entry.boardVersion} · {entry.componentsCount} قطعة
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                removeBoardFromOfflineCache(entry.boardId);
                                setCachedBoards(listOfflineCachedBoards());
                              }}
                              aria-label="حذف النسخة المحفوظة"
                              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[var(--text-faint)] hover:text-[var(--danger)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-[var(--divider)] pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setRotation(0);
                        setSide('top');
                        setLayers(DEFAULT_LAYERS);
                        if (activeSection) {
                          canvasRef.current?.fitSection(activeSection.bbox);
                        } else {
                          canvasRef.current?.fitToScreen();
                        }
                        showToast('تمت إعادة ضبط زاوية الرؤية والطبقات', 'info');
                      }}
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] py-2.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--brand)]"
                    >
                      إعادة ضبط العرض والطبقات الافتراضية
                    </button>
                  </div>
                </div>
              )}

              {/* 4. INSPECT BOTTOM SHEET / PANEL */}
              {drawer === 'inspect' && (
                <div className="space-y-4">
                  {/* Diagnostic card for the selected component */}
                  {selectedComponent && (
                    <PartDiagnosticCard
                      designator={selectedComponent.designator}
                      facts={partFacts}
                      boardDoc={doc}
                      modelTitle={
                        doc?.brandName && doc?.modelName
                          ? `${doc.brandName} ${doc.modelName}`
                          : 'الموديل'
                      }
                      modelHref={
                        doc?.brandSlug && doc?.modelSlug
                          ? `/boardviews/${doc.brandSlug}/${doc.modelSlug}`
                          : '/boardviews'
                      }
                      chainHref={({ model, anchor }) => `/boardviews/${model}?tab=guide#guide-${anchor}`}
                      partHref={(d) =>
                        doc?.brandSlug && doc?.modelSlug
                          ? partCardHref(doc.brandSlug, doc.modelSlug, d)
                          : '/boardviews'
                      }
                      onOpenDesignator={(d) => {
                        const target = doc?.components.find(
                          (c) => c.designator.toUpperCase() === d.toUpperCase()
                        );
                        if (target) {
                          jumpToComponent(target);
                        } else if (doc?.brandSlug && doc?.modelSlug) {
                          onNavigate(partCardHref(doc.brandSlug, doc.modelSlug, d));
                        }
                      }}
                      onPinSelect={(comp, pin) => handleSelectPin(pin, comp)}
                      onIsolateNet={handleToggleIsolateNet}
                      onNavigate={onNavigate}
                    />
                  )}

                  {/* Power-Path Mode Card — shown when a net is inspected on its own.
                      With a component selected, the diagnostic card carries the same
                      path so the panel is not saying it twice. */}
                  {!selectedComponent && availablePowerRails.length > 0 && activePowerChain && (
                    <div className="space-y-3 rounded-2xl border border-[var(--warning-border)] bg-[var(--bg)] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Zap className="h-4 w-4 text-[var(--warning)]" />
                          <span className="text-xs font-extrabold text-[var(--warning)]">
                            وضع مسار الطاقة (Power-Path)
                          </span>
                        </div>
                        {activePowerNet && (
                          <span
                            className="font-mono text-xs font-bold text-[var(--success)]"
                            dir="ltr"
                          >
                            {activePowerNet}
                          </span>
                        )}
                      </div>

                      {availablePowerRails.length > 1 && (
                        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1" dir="ltr">
                          {availablePowerRails.map((rail) => (
                            <button
                              key={rail}
                              type="button"
                              onClick={() => setActivePowerNet(rail)}
                              className={`min-h-[34px] shrink-0 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                                activePowerNet === rail
                                  ? 'border-[var(--warning)] bg-[var(--warning-bg)] text-[var(--warning)]'
                                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--ink)]'
                              }`}
                            >
                              {rail}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="space-y-2">
                        {activePowerChain.map((stage, sIdx) => (
                          <div key={stage.stage} className="space-y-1.5">
                            <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--ink)]">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--warning-bg)] font-mono text-[10px] text-[var(--warning)]">
                                {sIdx + 1}
                              </span>
                              <span>{stage.titleAr}</span>
                            </div>

                            <div className="flex flex-wrap gap-1.5 pr-6" dir="ltr">
                              {stage.items.map(({ component, pin }) => (
                                <button
                                  key={`${stage.stage}-${pin.id}`}
                                  type="button"
                                  onClick={() => jumpToComponent(component, pin)}
                                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--ink)] transition hover:border-[var(--brand)] hover:text-[var(--link-and-active)]"
                                >
                                  <span>{component.designator}</span>
                                  <span className="text-[10px] text-[var(--text-muted)]">
                                    .{pin.pinNumber}
                                  </span>
                                </button>
                              ))}
                            </div>

                            {sIdx < activePowerChain.length - 1 && (
                              <div className="flex items-center pr-2 text-[var(--warning)]">
                                <ArrowLeft className="h-3.5 w-3.5 -rotate-90" />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Selected Pin Custom Measurement Form */}
                  {selectedPin && (
                    <form
                      onSubmit={handleSavePinCustomData}
                      className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-[var(--link-and-active)]">
                          قياسات الرجل {selectedPin.designator}.
                          {selectedPin.pinNumber}
                        </span>
                        {(selectedPin.diodeValue || selectedPin.refValue) && (
                          <span
                            className="rounded-md bg-[var(--warning-bg)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--warning)]"
                            dir="ltr"
                          >
                            Ref: {selectedPin.diodeValue || selectedPin.refValue}V
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="mb-1 block text-[11px] text-[var(--text-muted)]">
                            قيمة الممانعة (Diode)
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={pinDiodeInput}
                            onChange={(e) => setPinDiodeInput(e.target.value)}
                            placeholder={
                              selectedPin.diodeValue ||
                              selectedPin.refValue ||
                              '0.390'
                            }
                            className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-[var(--text-muted)]">
                            المقاومة المقاسة (Ω)
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={pinResInput}
                            onChange={(e) => setPinResInput(e.target.value)}
                            placeholder={selectedPin.resistanceValue || '1.2 kΩ'}
                            className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] text-[var(--text-muted)]">
                          ملاحظة الفني
                        </label>
                        <textarea
                          rows={2}
                          value={pinNoteInput}
                          onChange={(e) => setPinNoteInput(e.target.value)}
                          placeholder="سجّل قراءتك أو حالة العطل..."
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-xs text-[var(--ink)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand)] focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--brand)] py-2 text-xs font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)]"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>حفظ القياس والملاحظة</span>
                      </button>
                    </form>
                  )}

                  {/* Connected Components & Pins Across Highlighted Nets */}
                  {effectiveHighlightNets.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-extrabold text-[var(--success)]">
                          كل المكونات المتصلة بالمسار ({connectedNetEntries.length})
                        </h4>
                        {isolatedNet && (
                          <button
                            type="button"
                            onClick={() => setIsolatedNet(null)}
                            className="text-[11px] font-bold text-[var(--warning)] underline"
                          >
                            عرض جميع مسارات العنصر
                          </button>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        {connectedNetEntries
                          .slice(0, 80)
                          .map(({ component, pin, netName }) => {
                            const isCurrent = selectedPin?.id === pin.id;
                            const custom = customPinData[pin.id];
                            return (
                              <button
                                key={`${pin.id}-${netName}`}
                                type="button"
                                onClick={() => jumpToComponent(component, pin)}
                                className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                                  isCurrent
                                    ? 'border-[var(--success-border)] bg-[var(--success-bg)]'
                                    : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)]'
                                }`}
                                dir="ltr"
                              >
                                <div className="min-w-0">
                                  <div className="font-mono text-xs font-bold text-[var(--ink)]">
                                    {component.designator}.{pin.pinNumber}{' '}
                                    <span className="text-[var(--success)]">
                                      ({netName})
                                    </span>{' '}
                                    <span className="text-[10px] text-[var(--text-muted)]">
                                      [{component.side === 'top' ? 'الوجه العلوي' : 'الوجه السفلي'}]
                                    </span>
                                  </div>
                                  <div className="truncate text-[11px] text-[var(--text-muted)]">
                                    {component.value}
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1.5">
                                  {(custom?.diodeMeasured ||
                                    pin.diodeValue ||
                                    pin.refValue) && (
                                    <span
                                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                        pin.badgeTone === 'red' ||
                                        custom?.diodeMeasured
                                          ? 'bg-[var(--danger-bg)] text-[var(--danger)]'
                                          : 'bg-[var(--warning-bg)] text-[var(--warning)]'
                                      }`}
                                    >
                                      {custom?.diodeMeasured ||
                                        pin.diodeValue ||
                                        pin.refValue}
                                    </span>
                                  )}
                                  <Crosshair className="h-3.5 w-3.5 text-[var(--success)]" />
                                </div>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

function ToolbarIconButton({
  icon,
  label,
  active = false,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center rounded-xl border transition ${
        active
          ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
          : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]'
      }`}
    >
      {icon}
    </button>
  );
}
