import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import Konva from 'konva';
import {
  computeOrthogonalNetTraces,
  type OrthogonalPolyline,
} from '../../lib/boardviewConnectivity';
import type {
  BoardComponent,
  BoardPin,
  BoardSectionBBox,
  BoardSectionMeta,
  BoardSide,
  BoardviewDocument,
  PinCustomData,
  ViewerLayers,
  ViewerMode,
  ViewerTool,
} from '../../types/boardview';

export interface BoardviewCanvasHandle {
  fitToScreen: () => void;
  fitSection: (bbox: BoardSectionBBox) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  focusOnPoint: (wx: number, wy: number, targetScale?: number) => void;
}

export interface BoardviewCanvasProps {
  doc: BoardviewDocument;
  side: BoardSide;
  mode: ViewerMode;
  tool: ViewerTool;
  rotation: 0 | 90 | 180 | 270;
  layers: ViewerLayers;
  activeSection?: BoardSectionMeta | null;
  showRestOfBoard?: boolean;
  selectedComponentId: string | null;
  selectedPinId: string | null;
  selectedNet?: string | null;
  selectedNets?: string[];
  isolatedNet?: string | null;
  customPinData: Record<string, PinCustomData>;
  initialView?: { scale: number; x: number; y: number } | null;
  onSelectComponent: (component: BoardComponent | null) => void;
  onSelectPin: (pin: BoardPin, component: BoardComponent) => void;
  onSelectNet: (netName: string, originPin?: BoardPin | null) => void;
  onClearSelection: () => void;
  onViewChange?: (view: { scale: number; x: number; y: number }) => void;
  /**
   * Pixels of the canvas that are hidden behind the mobile bottom sheet.
   * Fit, section-fit and focus all centre inside the area above it, so a
   * component the technician taps never lands under the sheet.
   */
  bottomInset?: number;
}

const MIN_SCALE = 0.25;
const MAX_SCALE = 7.5;

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

export const BoardviewCanvas = forwardRef<
  BoardviewCanvasHandle,
  BoardviewCanvasProps
>(function BoardviewCanvas(
  {
    doc,
    side,
    mode,
    tool,
    rotation,
    layers,
    activeSection = null,
    showRestOfBoard = true,
    selectedComponentId,
    selectedPinId,
    selectedNet = null,
    selectedNets,
    isolatedNet = null,
    customPinData,
    initialView,
    onSelectComponent,
    onSelectPin,
    onSelectNet,
    onClearSelection,
    onViewChange,
    bottomInset = 0,
  },
  ref
) {
  const effectiveSelectedNets = useMemo(
    () => selectedNets ?? (selectedNet ? [selectedNet] : []),
    [selectedNet, selectedNets]
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);
  const worldGroupRef = useRef<Konva.Group | null>(null);
  const boardLayerRef = useRef<Konva.Layer | null>(null);
  const bottomInsetRef = useRef(bottomInset);
  bottomInsetRef.current = bottomInset;

  // Height of the canvas that is actually visible (above the mobile sheet).
  const visibleHeight = useCallback((stageHeight: number) => {
    const inset = Math.max(0, bottomInsetRef.current || 0);
    return Math.max(140, stageHeight - inset);
  }, []);

  // Pre-compute derived orthogonal traces per side & net from pin coordinates
  const derivedTracesBySide = useMemo(() => {
    const buildForSide = (targetSide: BoardSide) => {
      const pinsByNet = new Map<string, Array<{ x: number; y: number }>>();
      for (const comp of doc.components) {
        if (comp.side !== targetSide) continue;
        for (const pin of comp.pins) {
          if (!pin.net || pin.net === 'NC') continue;
          const arr = pinsByNet.get(pin.net) ?? [];
          arr.push({
            x: comp.x + pin.rx + pin.rw / 2,
            y: comp.y + pin.ry + pin.rh / 2,
          });
          pinsByNet.set(pin.net, arr);
        }
      }
      const traceMap = new Map<string, OrthogonalPolyline[]>();
      for (const [netName, pts] of pinsByNet.entries()) {
        if (pts.length >= 2) {
          traceMap.set(netName, computeOrthogonalNetTraces(pts));
        }
      }
      return traceMap;
    };

    return {
      top: buildForSide('top'),
      bottom: buildForSide('bottom'),
    };
  }, [doc.components]);

  const sideComponents = useMemo(() => {
    const top: BoardComponent[] = [];
    const bottom: BoardComponent[] = [];
    for (const c of doc.components) {
      if (c.side === 'top') top.push(c);
      else bottom.push(c);
    }
    return { top, bottom };
  }, [doc]);

  const propsRef = useRef({
    doc,
    side,
    mode,
    tool,
    rotation,
    layers,
    activeSection,
    showRestOfBoard,
    selectedComponentId,
    selectedPinId,
    selectedNets: effectiveSelectedNets,
    isolatedNet,
    customPinData,
    derivedTracesBySide,
    onSelectComponent,
    onSelectPin,
    onSelectNet,
    onClearSelection,
    onViewChange,
  });
  propsRef.current = {
    doc,
    side,
    mode,
    tool,
    rotation,
    layers,
    activeSection,
    showRestOfBoard,
    selectedComponentId,
    selectedPinId,
    selectedNets: effectiveSelectedNets,
    isolatedNet,
    customPinData,
    derivedTracesBySide,
    onSelectComponent,
    onSelectPin,
    onSelectNet,
    onClearSelection,
    onViewChange,
  };

  const sideComponentsRef = useRef(sideComponents);
  sideComponentsRef.current = sideComponents;

  const notifyViewChange = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    propsRef.current.onViewChange?.({
      scale: stage.scaleX(),
      x: stage.x(),
      y: stage.y(),
    });
  }, []);

  const computeFitTransform = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return null;
    const vw = stage.width();
    const vh = visibleHeight(stage.height());
    const currentRot = propsRef.current.rotation;
    const isRotated = currentRot === 90 || currentRot === 270;
    const contentW = isRotated ? doc.height : doc.width;
    const contentH = isRotated ? doc.width : doc.height;
    const padding = vw < 520 ? 24 : 48;
    const containScale = Math.min((vw - padding) / contentW, (vh - padding) / contentH);
    // A wide board on a phone: fitting the whole width leaves a thin strip in a
    // black field, with labels too small to read. Fill the screen height instead
    // and let the technician pan sideways. Capped so a very wide board still
    // shows a sensible slice rather than a zoomed-in corner.
    const isNarrow = vw < 560;
    const isLandscapeBoard = contentW / contentH >= 1.15;
    const fillScale = ((vh - padding) / contentH) * 0.82;
    const scale = clamp(
      isNarrow && isLandscapeBoard
        ? Math.min(fillScale, containScale * 2.2)
        : containScale,
      MIN_SCALE,
      2.5
    );
    const x = (vw - doc.width * scale) / 2;
    const y = (vh - doc.height * scale) / 2;
    return { scale, x, y };
  }, [doc.height, doc.width, visibleHeight]);

  const fitToScreen = useCallback(() => {
    const stage = stageRef.current;
    const fit = computeFitTransform();
    if (!stage || !fit) return;
    stage.scale({ x: fit.scale, y: fit.scale });
    stage.position({ x: fit.x, y: fit.y });
    boardLayerRef.current?.batchDraw();
    notifyViewChange();
  }, [computeFitTransform, notifyViewChange]);

  const fitSection = useCallback(
    (bbox: BoardSectionBBox) => {
      const stage = stageRef.current;
      const worldGroup = worldGroupRef.current;
      if (!stage || !worldGroup) return;

      const vw = stage.width();
      const vh = visibleHeight(stage.height());
      const pad = 76;
      const currentRot = propsRef.current.rotation;
      const isRotated = currentRot === 90 || currentRot === 270;
      const boxW = (isRotated ? bbox.h : bbox.w) + pad;
      const boxH = (isRotated ? bbox.w : bbox.h) + pad;

      const targetScale = clamp(
        Math.min(vw / Math.max(120, boxW), vh / Math.max(120, boxH)),
        0.5,
        3.6
      );

      const cx = bbox.x + bbox.w / 2;
      const cy = bbox.y + bbox.h / 2;
      const localTransform = worldGroup.getTransform();
      const transformed = localTransform.point({ x: cx, y: cy });

      const newX = vw / 2 - transformed.x * targetScale;
      const newY = vh / 2 - transformed.y * targetScale;

      stage.scale({ x: targetScale, y: targetScale });
      stage.position({ x: newX, y: newY });
      boardLayerRef.current?.batchDraw();
      notifyViewChange();
    },
    [notifyViewChange, visibleHeight]
  );

  const zoomAtPoint = useCallback(
    (factor: number, clientPt?: { x: number; y: number }) => {
      const stage = stageRef.current;
      if (!stage) return;
      const oldScale = stage.scaleX();
      const newScale = clamp(oldScale * factor, MIN_SCALE, MAX_SCALE);
      const center = clientPt ?? {
        x: stage.width() / 2,
        y: visibleHeight(stage.height()) / 2,
      };
      const mousePointTo = {
        x: (center.x - stage.x()) / oldScale,
        y: (center.y - stage.y()) / oldScale,
      };
      const newPos = {
        x: center.x - mousePointTo.x * newScale,
        y: center.y - mousePointTo.y * newScale,
      };
      stage.scale({ x: newScale, y: newScale });
      stage.position(newPos);
      boardLayerRef.current?.batchDraw();
      notifyViewChange();
    },
    [notifyViewChange, visibleHeight]
  );

  const focusOnPoint = useCallback(
    (wx: number, wy: number, targetScale = 2.2) => {
      const stage = stageRef.current;
      const worldGroup = worldGroupRef.current;
      if (!stage || !worldGroup) return;
      const clampedScale = clamp(
        Math.max(stage.scaleX(), targetScale),
        MIN_SCALE,
        MAX_SCALE
      );
      const localTransform = worldGroup.getTransform();
      const transformed = localTransform.point({ x: wx, y: wy });
      const newX = stage.width() / 2 - transformed.x * clampedScale;
      const newY = visibleHeight(stage.height()) / 2 - transformed.y * clampedScale;
      stage.scale({ x: clampedScale, y: clampedScale });
      stage.position({ x: newX, y: newY });
      boardLayerRef.current?.batchDraw();
      notifyViewChange();
    },
    [notifyViewChange, visibleHeight]
  );

  useImperativeHandle(
    ref,
    () => ({
      fitToScreen,
      fitSection,
      zoomIn: () => zoomAtPoint(1.32),
      zoomOut: () => zoomAtPoint(1 / 1.32),
      focusOnPoint,
    }),
    [fitSection, fitToScreen, focusOnPoint, zoomAtPoint]
  );

  // Initialize Konva Stage once per document
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const stage = new Konva.Stage({
      container,
      width: container.clientWidth || 800,
      height: container.clientHeight || 600,
      draggable: false,
    });

    const layer = new Konva.Layer({ listening: false });
    const worldGroup = new Konva.Group({
      x: propsRef.current.doc.width / 2,
      y: propsRef.current.doc.height / 2,
      offsetX: propsRef.current.doc.width / 2,
      offsetY: propsRef.current.doc.height / 2,
      rotation: propsRef.current.rotation,
      scaleX: propsRef.current.side === 'bottom' ? -1 : 1,
      scaleY: 1,
      listening: false,
    });

    const customShape = new Konva.Shape({
      listening: false,
      sceneFunc: (ctx) => {
        const state = propsRef.current;
        const currentScale = stage.scaleX();
        const nativeCtx = (
          ctx as unknown as { _context: CanvasRenderingContext2D }
        )._context;

        if (state.mode === 'schematic') {
          drawSchematicScene(nativeCtx, state, currentScale);
          return;
        }

        const activeComps =
          state.side === 'top'
            ? sideComponentsRef.current.top
            : sideComponentsRef.current.bottom;
        const activeTraces =
          state.side === 'top'
            ? state.derivedTracesBySide.top
            : state.derivedTracesBySide.bottom;

        drawPcbScene(
          nativeCtx,
          stage,
          worldGroup,
          state,
          activeComps,
          activeTraces,
          currentScale
        );
      },
    });

    worldGroup.add(customShape);
    layer.add(worldGroup);
    stage.add(layer);

    stageRef.current = stage;
    worldGroupRef.current = worldGroup;
    boardLayerRef.current = layer;

    // Initial camera setup: prioritize activeSection bounding box, else saved view, else full fit
    if (activeSection) {
      fitSection(activeSection.bbox);
    } else if (initialView && initialView.scale > 0) {
      stage.scale({ x: initialView.scale, y: initialView.scale });
      stage.position({ x: initialView.x, y: initialView.y });
      layer.batchDraw();
    } else {
      const fit = computeFitTransform();
      if (fit) {
        stage.scale({ x: fit.scale, y: fit.scale });
        stage.position({ x: fit.x, y: fit.y });
        layer.batchDraw();
      }
    }

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      stage.width(container.clientWidth || 800);
      stage.height(container.clientHeight || 600);
      layer.batchDraw();
    });
    resizeObserver.observe(container);

    const screenToBoard = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const inv = worldGroup.getAbsoluteTransform().copy().invert();
      return { boardPt: inv.point({ x: sx, y: sy }), screenPt: { x: sx, y: sy } };
    };

    const handleTapAt = (clientX: number, clientY: number) => {
      const state = propsRef.current;
      const { boardPt } = screenToBoard(clientX, clientY);

      if (state.mode === 'schematic') {
        const hitSch = hitTestSchematic(state.doc, boardPt.x, boardPt.y);
        if (hitSch?.pin) {
          state.onSelectNet(hitSch.pin.net, null);
        } else if (hitSch?.block) {
          const matchedComp = state.doc.components.find(
            (c) => c.designator === hitSch.block!.designator
          );
          if (matchedComp) state.onSelectComponent(matchedComp);
        } else {
          state.onClearSelection();
        }
        return;
      }

      const activeComps =
        state.side === 'top'
          ? sideComponentsRef.current.top
          : sideComponentsRef.current.bottom;

      const hit = hitTestBoard(
        activeComps,
        boardPt.x,
        boardPt.y,
        stage.scaleX()
      );
      if (hit?.pin && hit.component) {
        state.onSelectPin(hit.pin, hit.component);
      } else if (hit?.component) {
        state.onSelectComponent(hit.component);
      } else {
        state.onClearSelection();
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = container.getBoundingClientRect();
      const pointer = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
      const direction = e.deltaY > 0 ? -1 : 1;
      const factor = direction > 0 ? 1.14 : 1 / 1.14;
      zoomAtPoint(factor, pointer);
    };
    container.addEventListener('wheel', onWheel, { passive: false });

    let isPanning = false;
    let panMoved = false;
    let startClient = { x: 0, y: 0 };
    let startStagePos = { x: 0, y: 0 };
    let lastTapTime = 0;
    let lastTapPos = { x: 0, y: 0 };

    let lastTouchDist = 0;
    let lastTouchCenter: { x: number; y: number } | null = null;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 && e.button !== 1) return;
      isPanning = true;
      panMoved = false;
      startClient = { x: e.clientX, y: e.clientY };
      startStagePos = { x: stage.x(), y: stage.y() };
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isPanning) return;
      const dx = e.clientX - startClient.x;
      const dy = e.clientY - startClient.y;
      if (Math.hypot(dx, dy) > 5) panMoved = true;
      if (panMoved) {
        stage.position({ x: startStagePos.x + dx, y: startStagePos.y + dy });
        layer.batchDraw();
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (!isPanning) return;
      isPanning = false;
      if (panMoved) {
        notifyViewChange();
        return;
      }
      const now = performance.now();
      const distSinceLastTap = Math.hypot(
        e.clientX - lastTapPos.x,
        e.clientY - lastTapPos.y
      );
      if (now - lastTapTime < 280 && distSinceLastTap < 24) {
        lastTapTime = 0;
        const rect = container.getBoundingClientRect();
        const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        if (stage.scaleX() > 2.8) {
          if (propsRef.current.activeSection) {
            fitSection(propsRef.current.activeSection.bbox);
          } else {
            fitToScreen();
          }
        } else {
          zoomAtPoint(1.8, pt);
        }
        return;
      }
      lastTapTime = now;
      lastTapPos = { x: e.clientX, y: e.clientY };
      if (propsRef.current.tool === 'select') {
        handleTapAt(e.clientX, e.clientY);
      }
    };

    const getTouchDistance = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const getTouchMidpoint = (t1: Touch, t2: Touch) => {
      const rect = container.getBoundingClientRect();
      return {
        x: (t1.clientX + t2.clientX) / 2 - rect.left,
        y: (t1.clientY + t2.clientY) / 2 - rect.top,
      };
    };

    let touchSingleStart = { x: 0, y: 0 };
    let touchMoved = false;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        const t = e.touches[0];
        isPanning = true;
        touchMoved = false;
        touchSingleStart = { x: t.clientX, y: t.clientY };
        startStagePos = { x: stage.x(), y: stage.y() };
        lastTouchDist = 0;
        lastTouchCenter = null;
      } else if (e.touches.length === 2) {
        isPanning = false;
        touchMoved = true;
        lastTouchDist = getTouchDistance(e.touches[0], e.touches[1]);
        lastTouchCenter = getTouchMidpoint(e.touches[0], e.touches[1]);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      if (e.touches.length === 2) {
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = getTouchDistance(t1, t2);
        const center = getTouchMidpoint(t1, t2);
        if (lastTouchDist > 0 && lastTouchCenter) {
          const oldScale = stage.scaleX();
          const newScale = clamp(
            oldScale * (dist / lastTouchDist),
            MIN_SCALE,
            MAX_SCALE
          );
          const worldPt = {
            x: (lastTouchCenter.x - stage.x()) / oldScale,
            y: (lastTouchCenter.y - stage.y()) / oldScale,
          };
          stage.scale({ x: newScale, y: newScale });
          stage.position({
            x: center.x - worldPt.x * newScale,
            y: center.y - worldPt.y * newScale,
          });
          layer.batchDraw();
        }
        lastTouchDist = dist;
        lastTouchCenter = center;
      } else if (e.touches.length === 1 && isPanning) {
        const t = e.touches[0];
        const dx = t.clientX - touchSingleStart.x;
        const dy = t.clientY - touchSingleStart.y;
        if (Math.hypot(dx, dy) > 8) touchMoved = true;
        if (touchMoved) {
          stage.position({
            x: startStagePos.x + dx,
            y: startStagePos.y + dy,
          });
          layer.batchDraw();
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        lastTouchDist = 0;
        lastTouchCenter = null;
        if (isPanning && !touchMoved && e.changedTouches[0]) {
          const t = e.changedTouches[0];
          const now = performance.now();
          const distSinceLast = Math.hypot(
            t.clientX - lastTapPos.x,
            t.clientY - lastTapPos.y
          );
          if (now - lastTapTime < 280 && distSinceLast < 30) {
            lastTapTime = 0;
            const rect = container.getBoundingClientRect();
            const pt = { x: t.clientX - rect.left, y: t.clientY - rect.top };
            if (stage.scaleX() > 2.8) {
              if (propsRef.current.activeSection) {
                fitSection(propsRef.current.activeSection.bbox);
              } else {
                fitToScreen();
              }
            } else {
              zoomAtPoint(1.8, pt);
            }
          } else {
            lastTapTime = now;
            lastTapPos = { x: t.clientX, y: t.clientY };
            if (propsRef.current.tool === 'select') {
              handleTapAt(t.clientX, t.clientY);
            }
          }
        } else if (touchMoved) {
          notifyViewChange();
        }
        isPanning = false;
      } else if (e.touches.length === 1) {
        const t = e.touches[0];
        lastTouchDist = 0;
        lastTouchCenter = null;
        isPanning = true;
        touchSingleStart = { x: t.clientX, y: t.clientY };
        startStagePos = { x: stage.x(), y: stage.y() };
      }
    };

    container.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    container.addEventListener('touchstart', onTouchStart, { passive: false });
    container.addEventListener('touchmove', onTouchMove, { passive: false });
    container.addEventListener('touchend', onTouchEnd);

    return () => {
      resizeObserver.disconnect();
      container.removeEventListener('wheel', onWheel);
      container.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      container.removeEventListener('touchstart', onTouchStart);
      container.removeEventListener('touchmove', onTouchMove);
      container.removeEventListener('touchend', onTouchEnd);
      stage.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id]);

  // Redraw immediately when any state changes
  useEffect(() => {
    const worldGroup = worldGroupRef.current;
    const layer = boardLayerRef.current;
    if (!worldGroup || !layer) return;

    worldGroup.x(doc.width / 2);
    worldGroup.y(doc.height / 2);
    worldGroup.offsetX(doc.width / 2);
    worldGroup.offsetY(doc.height / 2);
    worldGroup.rotation(rotation);
    worldGroup.scaleX(side === 'bottom' ? -1 : 1);
    layer.batchDraw();
  }, [
    doc.width,
    doc.height,
    side,
    mode,
    rotation,
    layers,
    activeSection,
    showRestOfBoard,
    selectedComponentId,
    selectedPinId,
    effectiveSelectedNets,
    isolatedNet,
    customPinData,
  ]);

  return (
    <div
      ref={containerRef}
      dir="ltr"
      className={`h-full w-full touch-none select-none bg-[#05070E] ${
        tool === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
      }`}
    />
  );
});

// ============================================================================
// Hit Testing
// ============================================================================

function hitTestBoard(
  components: BoardComponent[],
  wx: number,
  wy: number,
  scale: number
): { component: BoardComponent; pin?: BoardPin } | null {
  for (let i = components.length - 1; i >= 0; i--) {
    const comp = components[i];
    if (
      wx < comp.x - 5 ||
      wx > comp.x + comp.w + 5 ||
      wy < comp.y - 5 ||
      wy > comp.y + comp.h + 5
    ) {
      continue;
    }

    // Check pin boxes accurately
    if (
      scale >= 0.72 ||
      comp.kind === 'testpoint' ||
      comp.kind === 'connector' ||
      comp.kind === 'inductor' ||
      comp.kind === 'ic' ||
      comp.kind === 'bga'
    ) {
      for (const pin of comp.pins) {
        const px = comp.x + pin.rx;
        const py = comp.y + pin.ry;
        const padTol = scale < 1.2 ? 3.5 : 2;
        if (
          wx >= px - padTol &&
          wx <= px + pin.rw + padTol &&
          wy >= py - padTol &&
          wy <= py + pin.rh + padTol
        ) {
          return { component: comp, pin };
        }
      }
    }
    return { component: comp };
  }
  return null;
}

function hitTestSchematic(doc: BoardviewDocument, wx: number, wy: number) {
  for (const block of doc.schematicBlocks) {
    if (
      wx < block.x - 16 ||
      wx > block.x + block.w + 16 ||
      wy < block.y ||
      wy > block.y + block.h
    ) {
      continue;
    }
    const leftPins = block.pins.filter((p) => p.side === 'left');
    const rightPins = block.pins.filter((p) => p.side === 'right');

    for (let i = 0; i < leftPins.length; i++) {
      const py = block.y + 82 + i * 44;
      if (wx >= block.x - 14 && wx <= block.x + 125 && wy >= py - 14 && wy <= py + 14) {
        return { block, pin: leftPins[i] };
      }
    }
    for (let i = 0; i < rightPins.length; i++) {
      const py = block.y + 82 + i * 44;
      if (
        wx >= block.x + block.w - 125 &&
        wx <= block.x + block.w + 14 &&
        wy >= py - 14 &&
        wy <= py + 14
      ) {
        return { block, pin: rightPins[i] };
      }
    }
    return { block, pin: null };
  }
  return null;
}

// ============================================================================
// Canvas Text Helper
// ============================================================================

function drawReadableText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  flipX: boolean,
  rotation: number,
  options?: {
    align?: CanvasTextAlign;
    baseline?: CanvasTextBaseline;
    font?: string;
    color?: string;
    maxWidth?: number;
  }
) {
  ctx.save();
  ctx.translate(x, y);
  if (flipX) ctx.scale(-1, 1);
  if (rotation !== 0) ctx.rotate((-rotation * Math.PI) / 180);
  if (options?.font) ctx.font = options.font;
  if (options?.color) ctx.fillStyle = options.color;
  ctx.textAlign = options?.align ?? 'center';
  ctx.textBaseline = options?.baseline ?? 'middle';
  if (options?.maxWidth) {
    ctx.fillText(text, 0, 0, options.maxWidth);
  } else {
    ctx.fillText(text, 0, 0);
  }
  ctx.restore();
}

// ============================================================================
// High-FPS Connectivity-Based PCB Map Renderer
// ============================================================================

function drawOrthogonalPolylines(
  ctx: CanvasRenderingContext2D,
  polylines: OrthogonalPolyline[],
  strokeStyle: string,
  lineWidth: number
) {
  if (polylines.length === 0) return;
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  for (const poly of polylines) {
    if (poly.length < 2) continue;
    ctx.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) {
      ctx.lineTo(poly[i].x, poly[i].y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function isCompInSection(
  comp: BoardComponent,
  activeSection: BoardSectionMeta | null
): boolean {
  if (!activeSection) return true;
  if (
    comp.sectionSlug === activeSection.slug ||
    String(comp.sectionId) === String(activeSection.id)
  ) {
    return true;
  }
  const b = activeSection.bbox;
  const cx = comp.x + comp.w / 2;
  const cy = comp.y + comp.h / 2;
  return cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h;
}

function drawPcbScene(
  ctx: CanvasRenderingContext2D,
  stage: Konva.Stage,
  worldGroup: Konva.Group,
  state: {
    doc: BoardviewDocument;
    side: BoardSide;
    rotation: 0 | 90 | 180 | 270;
    layers: ViewerLayers;
    activeSection: BoardSectionMeta | null;
    showRestOfBoard: boolean;
    selectedComponentId: string | null;
    selectedPinId: string | null;
    selectedNets: string[];
    isolatedNet: string | null;
    customPinData: Record<string, PinCustomData>;
  },
  components: BoardComponent[],
  derivedTraces: Map<string, OrthogonalPolyline[]>,
  scale: number
) {
  const {
    doc,
    side,
    rotation,
    layers,
    activeSection,
    showRestOfBoard,
    selectedComponentId,
    selectedPinId,
    selectedNets,
    isolatedNet,
    customPinData,
  } = state;
  const flipX = side === 'bottom';

  const activeHighlightNets = isolatedNet ? [isolatedNet] : selectedNets;
  const activeNetSet = new Set(activeHighlightNets);
  const hasActiveHighlight = activeHighlightNets.length > 0 || Boolean(selectedComponentId);

  // Visible viewport culling bounds
  const inv = worldGroup.getAbsoluteTransform().copy().invert();
  const corners = [
    inv.point({ x: 0, y: 0 }),
    inv.point({ x: stage.width(), y: 0 }),
    inv.point({ x: 0, y: stage.height() }),
    inv.point({ x: stage.width(), y: stage.height() }),
  ];
  const minX = Math.min(...corners.map((p) => p.x)) - 60;
  const maxX = Math.max(...corners.map((p) => p.x)) + 60;
  const minY = Math.min(...corners.map((p) => p.y)) - 60;
  const maxY = Math.max(...corners.map((p) => p.y)) + 60;

  // 1. PCB Substrate Outline
  ctx.save();
  ctx.beginPath();
  if (doc.notchType === 'l-shape') {
    ctx.moveTo(90, 80);
    ctx.lineTo(1510, 80);
    ctx.lineTo(1510, 740);
    ctx.lineTo(1230, 740);
    ctx.lineTo(1230, 880);
    ctx.lineTo(90, 880);
    ctx.closePath();
  } else if (doc.notchType === 'dual-cut') {
    ctx.moveTo(90, 80);
    ctx.lineTo(1510, 80);
    ctx.lineTo(1510, 870);
    ctx.lineTo(1160, 870);
    ctx.lineTo(1160, 760);
    ctx.lineTo(440, 760);
    ctx.lineTo(440, 870);
    ctx.lineTo(90, 870);
    ctx.closePath();
  } else {
    ctx.roundRect(100, 85, 1400, 790, 32);
  }
  ctx.fillStyle = '#08101C';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#1E3A5F';
  ctx.stroke();

  // Inner copper ground frame
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.16)';
  ctx.stroke();

  // Screw holes
  const screwHoles = [
    [135, 125],
    [1465, 125],
    [135, 835],
    [1185, 835],
    [795, 120],
  ];
  for (const [hx, hy] of screwHoles) {
    ctx.beginPath();
    ctx.arc(hx, hy, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#B45309';
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#05070E';
    ctx.fill();
  }

  // 2. Derived Background Orthogonal Copper Traces (never random lines!)
  if (layers.netLines) {
    for (const [netName, polylines] of derivedTraces.entries()) {
      if (netName === 'GND' || activeNetSet.has(netName)) continue;
      drawOrthogonalPolylines(
        ctx,
        polylines,
        activeSection && !showRestOfBoard
          ? 'rgba(34, 211, 238, 0.08)'
          : 'rgba(34, 211, 238, 0.16)',
        1.3
      );
    }
  }

  // 3. Shield Cans & Active Section Region Highlight Box
  if (layers.outlines) {
    for (const sh of doc.shieldCans) {
      if (sh.side !== side) continue;
      if (sh.x + sh.w < minX || sh.x > maxX || sh.y + sh.h < minY || sh.y > maxY) {
        continue;
      }
      ctx.save();
      ctx.setLineDash([8, 5]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(sh.x, sh.y, sh.w, sh.h);
      ctx.restore();
    }
  }

  if (activeSection) {
    const b = activeSection.bbox;
    ctx.save();
    ctx.fillStyle = 'rgba(47, 107, 255, 0.04)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.setLineDash([10, 6]);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.48)';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.restore();

    if (layers.silkscreen) {
      drawReadableText(
        ctx,
        activeSection.nameAr,
        b.x + b.w / 2,
        b.y - 12,
        flipX,
        rotation,
        {
          font: '700 12px "Cairo", "Tajawal", sans-serif',
          color: '#22D3EE',
        }
      );
    }
  }

  // 4. Draw Components with LOD + Section Focus Dimming
  for (const comp of components) {
    if (
      comp.x + comp.w < minX ||
      comp.x > maxX ||
      comp.y + comp.h < minY ||
      comp.y > maxY
    ) {
      continue;
    }

    const inSection = isCompInSection(comp, activeSection);
    const shouldDimOutOfSection =
      Boolean(activeSection) && !showRestOfBoard && !inSection && !hasActiveHighlight;

    ctx.save();
    if (shouldDimOutOfSection) {
      ctx.globalAlpha = 0.22;
    }

    drawSingleComponent(
      ctx,
      comp,
      layers,
      customPinData,
      scale,
      flipX,
      rotation,
      inSection && Boolean(activeSection)
    );

    ctx.restore();
  }

  // 5. Highlight Overlay when Component / Pin / Net(s) Selected
  if (hasActiveHighlight) {
    // Dim background board slightly so selected component + green nets pop starkly
    ctx.fillStyle = 'rgba(5, 7, 14, 0.72)';
    ctx.fillRect(-400, -400, doc.width + 800, doc.height + 800);

    // Re-draw selected component un-dimmed underneath green traces
    const selComp = selectedComponentId
      ? components.find((c) => c.id === selectedComponentId)
      : undefined;

    if (selComp) {
      drawSingleComponent(
        ctx,
        selComp,
        layers,
        customPinData,
        scale,
        flipX,
        rotation,
        true
      );
    }

    // Also lightly render components that share an active net so pads make visual sense
    const connectedCompIds = new Set<string>();
    const matchedPins: Array<{
      pin: BoardPin;
      comp: BoardComponent;
      cx: number;
      cy: number;
    }> = [];

    for (const comp of components) {
      for (const pin of comp.pins) {
        if (activeNetSet.has(pin.net)) {
          connectedCompIds.add(comp.id);
          matchedPins.push({
            pin,
            comp,
            cx: comp.x + pin.rx + pin.rw / 2,
            cy: comp.y + pin.ry + pin.rh / 2,
          });
        }
      }
    }

    for (const comp of components) {
      if (comp.id === selectedComponentId || !connectedCompIds.has(comp.id)) {
        continue;
      }
      ctx.save();
      ctx.globalAlpha = 0.88;
      drawSingleComponent(
        ctx,
        comp,
        layers,
        customPinData,
        scale,
        flipX,
        rotation,
        true
      );
      ctx.restore();
    }

    // Draw derived orthogonal green traces for every active net
    if (layers.netLines) {
      for (const netName of activeNetSet) {
        const polylines = derivedTraces.get(netName);
        if (!polylines || polylines.length === 0) continue;
        drawOrthogonalPolylines(
          ctx,
          polylines,
          'rgba(34, 197, 94, 0.35)',
          Math.max(4.5, 4 / scale)
        );
        drawOrthogonalPolylines(
          ctx,
          polylines,
          '#22C55E',
          Math.max(1.8, 1.8 / scale)
        );
      }
    }

    // Draw bright green pin pads + designator.pin & measurement badges
    for (const item of matchedPins) {
      const { pin, comp, cx, cy } = item;
      const px = comp.x + pin.rx;
      const py = comp.y + pin.ry;
      const isActivePin = pin.id === selectedPinId;

      ctx.save();
      ctx.fillStyle = isActivePin ? '#86EFAC' : '#22C55E';
      ctx.strokeStyle = isActivePin ? '#FFFFFF' : '#DCFCE7';
      ctx.lineWidth = isActivePin ? 2.2 : 1.3;
      ctx.fillRect(px - 2, py - 2, pin.rw + 4, pin.rh + 4);
      ctx.strokeRect(px - 2, py - 2, pin.rw + 4, pin.rh + 4);

      if (scale >= 0.55) {
        const label =
          activeNetSet.size > 1 && comp.id === selectedComponentId
            ? `${pin.pinNumber}:${pin.net}`
            : `${comp.designator}.${pin.pinNumber}`;
        drawReadableText(ctx, label, cx, py - 8, flipX, rotation, {
          font: '700 8.5px "IBM Plex Mono", monospace',
          color: '#86EFAC',
        });
      }

      const custom = customPinData[pin.id];
      const mVal = custom?.diodeMeasured || pin.diodeValue || pin.refValue;
      if (layers.measurements && mVal && scale >= 0.72) {
        const isRed = pin.badgeTone === 'red' || Boolean(custom?.diodeMeasured);
        ctx.fillStyle = isRed ? '#DC2626' : '#CA8A04';
        ctx.fillRect(cx - 15, py + pin.rh + 3, 30, 9.5);
        drawReadableText(ctx, mVal, cx, py + pin.rh + 8, flipX, rotation, {
          font: '700 6.8px "IBM Plex Mono", monospace',
          color: '#FFFFFF',
        });
      }
      ctx.restore();
    }

    // Magenta outline on selected component
    if (selComp) {
      ctx.save();
      ctx.strokeStyle = '#EC4899';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#EC4899';
      ctx.shadowBlur = 14;
      ctx.strokeRect(selComp.x - 4, selComp.y - 4, selComp.w + 8, selComp.h + 8);

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#F472B6';
      const cs = 6;
      ctx.fillRect(selComp.x - 6, selComp.y - 6, cs, cs);
      ctx.fillRect(selComp.x + selComp.w, selComp.y - 6, cs, cs);
      ctx.fillRect(selComp.x - 6, selComp.y + selComp.h, cs, cs);
      ctx.fillRect(selComp.x + selComp.w, selComp.y + selComp.h, cs, cs);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawSingleComponent(
  ctx: CanvasRenderingContext2D,
  comp: BoardComponent,
  layers: ViewerLayers,
  customPinData: Record<string, PinCustomData>,
  scale: number,
  flipX: boolean,
  rotation: number,
  isInFocusedSection: boolean
) {
  drawComponentBody(ctx, comp, layers.outlines);

  const isChip = comp.kind === 'bga' || comp.kind === 'ic';
  const showPinDetails = scale >= (isInFocusedSection ? 0.85 : 1.12);

  // Draw pins / pads
  if (isChip) {
    for (const pin of comp.pins) {
      const px = comp.x + pin.rx;
      const py = comp.y + pin.ry;
      ctx.fillStyle = pin.net === 'GND' ? '#334155' : '#D97706';
      ctx.beginPath();
      ctx.arc(
        px + pin.rw / 2,
        py + pin.rh / 2,
        Math.min(pin.rw, pin.rh) * 0.44,
        0,
        Math.PI * 2
      );
      ctx.fill();
      if (showPinDetails) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.4)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }
  } else if (comp.kind !== 'testpoint') {
    for (const pin of comp.pins) {
      const px = comp.x + pin.rx;
      const py = comp.y + pin.ry;
      ctx.fillStyle = pin.net === 'GND' ? '#475569' : '#CBD5E1';
      ctx.fillRect(px, py, pin.rw, pin.rh);
    }
  }

  // LOD Silkscreen labels:
  // Key section parts ALWAYS labeled in section overview; other major parts above 0.45; passives above 0.72 (in section) or 1.0 (full board)
  const isMajor =
    isChip ||
    comp.kind === 'connector' ||
    comp.kind === 'inductor' ||
    comp.kind === 'testpoint' ||
    comp.kind === 'oscillator' ||
    comp.isKey;

  const shouldDrawDesignator =
    layers.silkscreen &&
    ((isInFocusedSection && (isMajor || scale >= 0.72)) ||
      (isMajor && scale >= 0.45) ||
      scale >= 1.0);

  if (shouldDrawDesignator) {
    const labelY = isChip ? comp.y + comp.h / 2 : comp.y - 7;
    drawReadableText(
      ctx,
      comp.designator,
      comp.x + comp.w / 2,
      labelY,
      flipX,
      rotation,
      {
        font: isMajor
          ? '700 11.5px "IBM Plex Mono", monospace'
          : '600 8px "IBM Plex Mono", monospace',
        color: isMajor ? '#F8FAFC' : '#CBD5E1',
      }
    );
  }

  // Pin Numbers, Net Names & Measurement Badges (LOD)
  if (showPinDetails && (isMajor || scale >= 1.35)) {
    for (const pin of comp.pins) {
      const custom = customPinData[pin.id];
      const px = comp.x + pin.rx;
      const py = comp.y + pin.ry;
      const cx = px + pin.rw / 2;
      const cy = py + pin.rh / 2;

      if (layers.pinNumbers && Math.min(pin.rw, pin.rh) >= 7) {
        drawReadableText(
          ctx,
          pin.pinNumber,
          cx,
          cy - (layers.netNames && scale >= 1.85 ? 2.5 : 0),
          flipX,
          rotation,
          {
            font: '700 5.5px "IBM Plex Mono", monospace',
            color: '#0F172A',
            maxWidth: pin.rw - 1,
          }
        );
      }

      if (
        layers.netNames &&
        scale >= (isInFocusedSection ? 1.45 : 1.95) &&
        Math.min(pin.rw, pin.rh) >= 9
      ) {
        drawReadableText(ctx, pin.net.slice(0, 8), cx, cy + 3, flipX, rotation, {
          font: '600 4.5px "IBM Plex Mono", monospace',
          color: '#052E16',
          maxWidth: pin.rw + 2,
        });
      }

      const badgeVal = custom?.diodeMeasured || pin.diodeValue || pin.refValue;
      if (
        layers.measurements &&
        badgeVal &&
        scale >= (isInFocusedSection ? 1.2 : 1.55) &&
        (pin.badgeTone || custom?.diodeMeasured)
      ) {
        const isRed = pin.badgeTone === 'red' || Boolean(custom?.diodeMeasured);
        const badgeW = 20;
        const badgeH = 7.5;
        ctx.fillStyle = isRed ? '#DC2626' : '#CA8A04';
        ctx.fillRect(cx - badgeW / 2, py + pin.rh + 1.5, badgeW, badgeH);
        drawReadableText(ctx, badgeVal, cx, py + pin.rh + 5.2, flipX, rotation, {
          font: '700 5.2px "IBM Plex Mono", monospace',
          color: '#FFFFFF',
        });
      }
    }
  }
}

function drawComponentBody(
  ctx: CanvasRenderingContext2D,
  comp: BoardComponent,
  showOutlines: boolean
) {
  ctx.save();
  if (comp.kind === 'bga' || comp.kind === 'ic') {
    ctx.fillStyle = '#141B2D';
    ctx.fillRect(comp.x, comp.y, comp.w, comp.h);
    if (showOutlines) {
      ctx.strokeStyle = '#3B82F6';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(comp.x, comp.y, comp.w, comp.h);
    }
    ctx.beginPath();
    ctx.arc(comp.x + 8, comp.y + 8, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#22D3EE';
    ctx.fill();
  } else if (comp.kind === 'inductor') {
    ctx.fillStyle = '#273043';
    ctx.fillRect(comp.x, comp.y, comp.w, comp.h);
    if (showOutlines) {
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(comp.x, comp.y, comp.w, comp.h);
    }
  } else if (comp.kind === 'capacitor') {
    ctx.fillStyle = '#855826';
    ctx.fillRect(comp.x, comp.y, comp.w, comp.h);
    if (showOutlines) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(comp.x, comp.y, comp.w, comp.h);
    }
  } else if (comp.kind === 'resistor') {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(comp.x, comp.y, comp.w, comp.h);
    if (showOutlines) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(comp.x, comp.y, comp.w, comp.h);
    }
  } else if (comp.kind === 'diode') {
    ctx.fillStyle = '#1F1B33';
    ctx.fillRect(comp.x, comp.y, comp.w, comp.h);
    if (showOutlines) {
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(comp.x, comp.y, comp.w, comp.h);
    }
    // Cathode polarity band
    ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
    ctx.fillRect(comp.x + comp.w - 6, comp.y + 2, 3, comp.h - 4);
  } else if (comp.kind === 'oscillator') {
    ctx.fillStyle = '#2A3342';
    ctx.fillRect(comp.x, comp.y, comp.w, comp.h);
    if (showOutlines) {
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(comp.x, comp.y, comp.w, comp.h);
    }
  } else if (comp.kind === 'connector') {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(comp.x, comp.y, comp.w, comp.h);
    if (showOutlines) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(comp.x, comp.y, comp.w, comp.h);
    }
  } else if (comp.kind === 'testpoint') {
    const cx = comp.x + comp.w / 2;
    const cy = comp.y + comp.h / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, comp.w / 2, 0, Math.PI * 2);
    ctx.fillStyle = '#CA8A04';
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

// ============================================================================
// Schematic Mode Renderer
// ============================================================================

function drawSchematicScene(
  ctx: CanvasRenderingContext2D,
  state: {
    doc: BoardviewDocument;
    selectedComponentId: string | null;
    selectedNets: string[];
    isolatedNet: string | null;
    layers: ViewerLayers;
  },
  _scale: number
) {
  const { doc, selectedComponentId, selectedNets, isolatedNet, layers } = state;
  const activeNetSet = new Set(isolatedNet ? [isolatedNet] : selectedNets);
  const hasNetFilter = activeNetSet.size > 0;

  ctx.save();
  ctx.strokeStyle = 'rgba(47, 107, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1700; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 1000);
    ctx.stroke();
  }
  for (let y = 0; y <= 1000; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1700, y);
    ctx.stroke();
  }

  const netEndpoints = new Map<string, Array<{ x: number; y: number }>>();
  for (const block of doc.schematicBlocks) {
    const leftPins = block.pins.filter((p) => p.side === 'left');
    const rightPins = block.pins.filter((p) => p.side === 'right');

    leftPins.forEach((p, idx) => {
      const py = block.y + 82 + idx * 44;
      const arr = netEndpoints.get(p.net) ?? [];
      arr.push({ x: block.x - 16, y: py });
      netEndpoints.set(p.net, arr);
    });
    rightPins.forEach((p, idx) => {
      const py = block.y + 82 + idx * 44;
      const arr = netEndpoints.get(p.net) ?? [];
      arr.push({ x: block.x + block.w + 16, y: py });
      netEndpoints.set(p.net, arr);
    });
  }

  if (layers.netLines) {
    for (const [net, pts] of netEndpoints.entries()) {
      if (pts.length < 2) continue;
      const isSelected = activeNetSet.has(net);
      const polylines = computeOrthogonalNetTraces(pts);
      drawOrthogonalPolylines(
        ctx,
        polylines,
        isSelected
          ? '#22C55E'
          : hasNetFilter
          ? 'rgba(148, 163, 184, 0.14)'
          : 'rgba(56, 189, 248, 0.35)',
        isSelected ? 3 : 1.5
      );
    }
  }

  for (const block of doc.schematicBlocks) {
    const compMatch = doc.components.find(
      (c) => c.designator === block.designator
    );
    const isCompSelected = Boolean(
      compMatch && compMatch.id === selectedComponentId
    );

    ctx.save();
    ctx.fillStyle = '#0D1526';
    ctx.strokeStyle = isCompSelected ? '#EC4899' : block.accent;
    ctx.lineWidth = isCompSelected ? 3 : 1.6;
    ctx.beginPath();
    ctx.roundRect(block.x, block.y, block.w, block.h, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(47, 107, 255, 0.14)';
    ctx.fillRect(block.x + 2, block.y + 2, block.w - 4, 52);

    ctx.fillStyle = '#22D3EE';
    ctx.font = '700 12px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(block.designator, block.x + 16, block.y + 22);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 14px "IBM Plex Mono", monospace';
    ctx.fillText(block.title, block.x + 16, block.y + 42);

    const leftPins = block.pins.filter((p) => p.side === 'left');
    const rightPins = block.pins.filter((p) => p.side === 'right');

    leftPins.forEach((p, idx) => {
      const py = block.y + 82 + idx * 44;
      const isNetActive = activeNetSet.has(p.net);
      ctx.strokeStyle = isNetActive ? '#22C55E' : '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(block.x - 16, py);
      ctx.lineTo(block.x, py);
      ctx.stroke();

      ctx.fillStyle = isNetActive ? '#22C55E' : '#1E293B';
      ctx.fillRect(block.x + 6, py - 11, 34, 22);
      ctx.fillStyle = isNetActive ? '#052E16' : '#CBD5E1';
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.pinNumber, block.x + 23, py + 4);

      ctx.fillStyle = isNetActive ? '#4ADE80' : '#E2E8F0';
      ctx.textAlign = 'left';
      ctx.fillText(p.net, block.x + 48, py + 4);
    });

    rightPins.forEach((p, idx) => {
      const py = block.y + 82 + idx * 44;
      const isNetActive = activeNetSet.has(p.net);
      ctx.strokeStyle = isNetActive ? '#22C55E' : '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(block.x + block.w, py);
      ctx.lineTo(block.x + block.w + 16, py);
      ctx.stroke();

      ctx.fillStyle = isNetActive ? '#22C55E' : '#1E293B';
      ctx.fillRect(block.x + block.w - 40, py - 11, 34, 22);
      ctx.fillStyle = isNetActive ? '#052E16' : '#CBD5E1';
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.pinNumber, block.x + block.w - 23, py + 4);

      ctx.fillStyle = isNetActive ? '#4ADE80' : '#E2E8F0';
      ctx.textAlign = 'right';
      ctx.fillText(p.net, block.x + block.w - 48, py + 4);
    });

    ctx.restore();
  }
  ctx.restore();
}
