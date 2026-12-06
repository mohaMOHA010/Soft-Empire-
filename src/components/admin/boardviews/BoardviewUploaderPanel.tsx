import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileCode2,
  FlipHorizontal2,
  Layers,
  Maximize2,
  Rocket,
  Save,
  UploadCloud,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BoardviewCanvas,
  type BoardviewCanvasHandle,
} from '../../boardviews/BoardviewCanvas';
import {
  SAMPLE_BOARDVIEW_FILES,
  parseBoardviewContent,
  type BoardviewParseResult,
} from '../../../lib/boardviewParser';
import { apiRequest } from '../../../lib/api';
import { useToast } from '../../../context/ToastContext';
import type {
  BoardComponent,
  BoardPin,
  BoardSide,
  ViewerLayers,
  ViewerMode,
} from '../../../types/boardview';
import type { AdminBvBoard, AdminBvModel } from './types';

const PREVIEW_LAYERS: ViewerLayers = {
  silkscreen: true,
  outlines: true,
  pinNumbers: true,
  netNames: true,
  measurements: true,
  netLines: true,
};

export function BoardviewUploaderPanel({
  models,
  boards,
  initialBoardId,
  getToken,
  onSaved,
}: {
  models: AdminBvModel[];
  boards: AdminBvBoard[];
  initialBoardId?: number | null;
  getToken: () => Promise<string | null>;
  onSaved: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<BoardviewCanvasHandle | null>(null);

  const [selectedBoardId, setSelectedBoardId] = useState<number>(
    initialBoardId || boards[0]?.id || 0
  );
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState<string>('');
  const [parseResult, setParseResult] = useState<BoardviewParseResult | null>(
    null
  );
  const [saving, setSaving] = useState(false);

  // Live Preview Modal state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewSide, setPreviewSide] = useState<BoardSide>('top');
  const [previewMode, setPreviewMode] = useState<ViewerMode>('pcb');
  const [previewComp, setPreviewComp] = useState<BoardComponent | null>(null);
  const [previewPin, setPreviewPin] = useState<BoardPin | null>(null);
  const [previewNet, setPreviewNet] = useState<string | null>(null);

  const activeBoard = useMemo(
    () => boards.find((b) => b.id === selectedBoardId) ?? boards[0] ?? null,
    [boards, selectedBoardId]
  );

  const activeModel = useMemo(
    () =>
      activeBoard
        ? models.find((m) => m.id === activeBoard.modelId) ?? null
        : null,
    [activeBoard, models]
  );

  const runParse = (rawText: string, name: string) => {
    setFileName(name);
    const result = parseBoardviewContent(rawText, name, {
      boardId: String(activeBoard?.id || 'preview'),
      brandName: activeModel?.brandNameEn || activeBoard?.brandNameEn || 'Brand',
      brandSlug: activeModel?.brandSlug || activeBoard?.brandSlug || 'samsung',
      modelName: activeModel?.name || activeBoard?.modelName || 'Model',
      modelSlug: activeModel?.slug || activeBoard?.modelSlug || 'model',
      boardVersion: activeBoard?.boardVersion || 'Main Board Rev 1.0',
    });
    setParseResult(result);
    setPreviewComp(null);
    setPreviewPin(null);
    setPreviewNet(null);
  };

  const handleFilePicked = (file: File) => {
    if (file.size > 4.5 * 1024 * 1024) {
      showToast('الحد الأقصى لحجم ملف المخطط هو 4.5 ميجابايت', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        runParse(reader.result, file.name);
      }
    };
    reader.readAsText(file);
  };

  const handleUploadAction = async (publish: boolean) => {
    if (!activeBoard) {
      showToast('يرجى اختيار نسخة المخطط المستهدفة أولاً', 'error');
      return;
    }
    if (!parseResult?.document || !parseResult.report.isValid) {
      showToast('يرجى رفع ملف مخطط صالح يجتاز تقرير التحقق أولاً', 'error');
      return;
    }

    setSaving(true);
    try {
      const token = await getToken();
      await apiRequest(`/api/admin/boardviews/boards/${activeBoard.id}/upload-data`, {
        method: 'POST',
        token,
        body: {
          document: parseResult.document,
          sourceFormat: parseResult.report.detectedFormat,
          netsCount: parseResult.report.netsCount,
          publish,
        },
      });
      showToast(
        publish
          ? 'تم حفظ بيانات المخطط ونشره مباشرة للعارض'
          : 'تم حفظ بيانات المخطط كمسودة للمراجعة',
        'success'
      );
      setPreviewOpen(false);
      await onSaved();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر رفع وحفظ بيانات المخطط',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Step 1: Select Target Board */}
      <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white">
              رافع ومحلل ملفات المخططات (Board Data Uploader)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              يدعم صيغ JSON، OpenBoardView/Landrex (.asc / .bv)، وملفات الجداول (.csv / .cad / .fz) مع تحقق تلقائي ومعاينة حية.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {SAMPLE_BOARDVIEW_FILES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => runParse(sample.content, sample.fileName)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                <span>تجربة {sample.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              نسخة البوردة المستهدفة
            </label>
            <select
              value={activeBoard?.id || ''}
              onChange={(e) => setSelectedBoardId(Number(e.target.value))}
              className="w-full rounded-xl border border-sky-400/20 bg-[#0A0E1A]/90 px-4 py-2.5 text-sm text-white"
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.brandNameEn} · {b.modelName} — {b.boardVersion} ({b.isPublished ? 'منشور' : 'مسودة'})
                </option>
              ))}
            </select>
          </div>

          {activeBoard && (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-slate-400">الحالة الحالية للنسخة:</div>
                <div className="font-bold text-white mt-0.5">
                  {activeBoard.sourceFormat.toUpperCase()} ·{' '}
                  {activeBoard.componentsCount > 0
                    ? `${activeBoard.componentsCount} مكوّن · ${activeBoard.netsCount} مسار`
                    : 'تخطيط افتراضي'}
                </div>
              </div>
              <span
                className={`rounded-lg px-2.5 py-1 font-bold ${
                  activeBoard.isPublished && activeBoard.status !== 'draft'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {activeBoard.isPublished && activeBoard.status !== 'draft'
                  ? 'منشور'
                  : 'مسودة'}
              </span>
            </div>
          )}
        </div>

        {/* Step 2: Drag & Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleFilePicked(file);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
            dragging
              ? 'border-[#22D3EE] bg-[#22D3EE]/10'
              : 'border-sky-400/25 bg-[#050814]/70 hover:border-[#2F6BFF]/60'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.asc,.bv,.cad,.fz,.csv,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFilePicked(file);
            }}
          />
          <UploadCloud className="mx-auto h-10 w-10 text-[#22D3EE]" />
          <p className="mt-3 text-sm font-extrabold text-white">
            اسحب ملف البوردفيو وأفلته هنا أو اضغط لاختيار ملف
          </p>
          <p className="mt-1 text-xs text-slate-400" dir="ltr">
            Supported: .json · .asc · .bv · .cad · .fz · .csv · .txt
          </p>
          {fileName && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#2F6BFF]/40 bg-[#2F6BFF]/15 px-3 py-1 text-xs font-mono text-cyan-200" dir="ltr">
              {fileName}
            </div>
          )}
        </div>
      </div>

      {/* Step 3: Validation Report & Preview / Publish Actions */}
      {parseResult && (
        <div className="glass-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {parseResult.report.isValid ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-6 w-6 text-rose-400" />
              )}
              <div>
                <h3 className="text-base font-extrabold text-white">
                  تقرير التحقق والتحليل (Validation Report)
                </h3>
                <p className="text-xs text-slate-400">
                  الصيغة المكتشفة:{' '}
                  <span className="font-mono text-cyan-300 uppercase">
                    {parseResult.report.detectedFormat}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {parseResult.document && (
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[#22D3EE]/50 bg-[#22D3EE]/15 px-4 py-2 text-xs font-extrabold text-[#22D3EE] hover:bg-[#22D3EE]/25"
                >
                  <Eye className="h-4 w-4" />
                  <span>معاينة حية في العارض قبل النشر</span>
                </button>
              )}
              <button
                type="button"
                disabled={saving || !parseResult.report.isValid}
                onClick={() => handleUploadAction(false)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-300 disabled:opacity-40"
              >
                <Save className="h-4 w-4" />
                <span>حفظ كمسودة</span>
              </button>
              <button
                type="button"
                disabled={saving || !parseResult.report.isValid}
                onClick={() => handleUploadAction(true)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#2F6BFF] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#2459DF] disabled:opacity-40"
              >
                <Rocket className="h-4 w-4" />
                <span>اعتماد ونشر المخطط</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <ReportStat label="المكونات" value={parseResult.report.componentsCount} />
            <ReportStat label="الأرجل (Pins)" value={parseResult.report.pinsCount} />
            <ReportStat label="المسارات (Nets)" value={parseResult.report.netsCount} />
            <ReportStat label="الوجه العلوي" value={parseResult.report.topComponentsCount} />
            <ReportStat label="الوجه السفلي" value={parseResult.report.bottomComponentsCount} />
          </div>

          {parseResult.report.errors.length > 0 && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-4 space-y-1">
              <div className="text-xs font-extrabold text-rose-300">أخطاء تمنع النشر:</div>
              {parseResult.report.errors.map((err, i) => (
                <div key={i} className="text-xs text-rose-200">
                  • {err}
                </div>
              ))}
            </div>
          )}

          {parseResult.report.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 space-y-1">
              <div className="text-xs font-extrabold text-amber-300">ملاحظات وتحذيرات الفحص:</div>
              {parseResult.report.warnings.map((w, i) => (
                <div key={i} className="text-xs text-amber-200">
                  • {w}
                </div>
              ))}
            </div>
          )}

          {parseResult.report.topNets.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300">أهم المسارات المكتشفة:</div>
              <div className="flex flex-wrap gap-2" dir="ltr">
                {parseResult.report.topNets.map((n) => (
                  <span
                    key={n.net}
                    className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs text-emerald-300"
                  >
                    {n.net} ({n.pinsCount})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Live Preview Modal using the real BoardviewCanvas */}
      {previewOpen && parseResult?.document && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#05070E]/95 backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0A0E1A] px-4 py-3">
            <div className="flex items-center gap-3">
              <Layers className="h-5 w-5 text-[#22D3EE]" />
              <div>
                <div className="text-sm font-extrabold text-white">
                  معاينة حية قبل النشر — {parseResult.document.modelName} ({parseResult.document.boardVersion})
                </div>
                <div className="text-[11px] text-slate-400">
                  اضغط على أي بن أو مكوّن لاختبار تتبع المسارات والتحقق من الإحداثيات
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-white/10 bg-[#05070E] p-1" dir="ltr">
                <button
                  type="button"
                  onClick={() => setPreviewMode('pcb')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    previewMode === 'pcb' ? 'bg-[#2F6BFF] text-white' : 'text-slate-400'
                  }`}
                >
                  PCB Map
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('schematic')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    previewMode === 'schematic' ? 'bg-[#2F6BFF] text-white' : 'text-slate-400'
                  }`}
                >
                  Schematic
                </button>
              </div>

              <button
                type="button"
                onClick={() => setPreviewSide((s) => (s === 'top' ? 'bottom' : 'top'))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-bold text-cyan-300"
              >
                <FlipHorizontal2 className="h-4 w-4" />
                <span dir="ltr">{previewSide.toUpperCase()}</span>
              </button>
              <button
                type="button"
                onClick={() => previewCanvasRef.current?.zoomIn()}
                className="rounded-xl border border-white/10 bg-white/[0.05] p-2 text-slate-200"
                title="تكبير"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => previewCanvasRef.current?.zoomOut()}
                className="rounded-xl border border-white/10 bg-white/[0.05] p-2 text-slate-200"
                title="تصغير"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => previewCanvasRef.current?.fitToScreen()}
                className="rounded-xl border border-white/10 bg-white/[0.05] p-2 text-slate-200"
                title="ملاءمة للشاشة"
              >
                <Maximize2 className="h-4 w-4" />
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => handleUploadAction(true)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-500"
              >
                <Rocket className="h-4 w-4" />
                <span>نشر الآن</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="cursor-pointer rounded-xl border border-white/15 bg-white/[0.05] p-2 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="relative flex-1 overflow-hidden">
            <BoardviewCanvas
              ref={previewCanvasRef}
              doc={parseResult.document}
              side={previewSide}
              mode={previewMode}
              tool="select"
              rotation={0}
              layers={PREVIEW_LAYERS}
              selectedComponentId={previewComp?.id ?? null}
              selectedPinId={previewPin?.id ?? null}
              selectedNet={previewNet}
              customPinData={{}}
              onSelectComponent={(c) => {
                setPreviewComp(c);
                setPreviewPin(null);
                setPreviewNet(null);
              }}
              onSelectPin={(p, c) => {
                setPreviewComp(c);
                setPreviewPin(p);
                setPreviewNet(p.net);
              }}
              onSelectNet={(n) => setPreviewNet(n)}
              onClearSelection={() => {
                setPreviewComp(null);
                setPreviewPin(null);
                setPreviewNet(null);
              }}
            />

            {(previewComp || previewNet) && (
              <div className="absolute bottom-4 right-4 rounded-2xl border border-white/15 bg-[#090D1A]/90 px-4 py-3 text-xs backdrop-blur-xl space-y-1">
                {previewComp && (
                  <div className="font-mono font-bold text-pink-300" dir="ltr">
                    Component: {previewComp.designator} ({previewComp.value})
                  </div>
                )}
                {previewNet && (
                  <div className="font-mono font-bold text-emerald-300" dir="ltr">
                    Net Highlighted: {previewNet}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ReportStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 text-center">
      <div className="font-mono text-lg font-extrabold text-white tabular-nums">
        {value.toLocaleString('en-US')}
      </div>
      <div className="text-[11px] text-slate-400 mt-0.5">{label}</div>
    </div>
  );
}
