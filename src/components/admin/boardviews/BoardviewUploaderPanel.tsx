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
            <h2 className="text-lg font-extrabold text-[var(--ink)]">
              رافع ومحلل ملفات المخططات (Board Data Uploader)
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              يدعم صيغ JSON، OpenBoardView/Landrex (.asc / .bv)، وملفات الجداول (.csv / .cad / .fz) مع تحقق تلقائي ومعاينة حية.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {SAMPLE_BOARDVIEW_FILES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => runParse(sample.content, sample.fileName)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-bold text-[var(--link-and-active)] hover:border-[var(--brand)] transition-colors"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                <span>تجربة {sample.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
              نسخة البوردة المستهدفة
            </label>
            <select
              value={activeBoard?.id || ''}
              onChange={(e) => setSelectedBoardId(Number(e.target.value))}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.brandNameEn} · {b.modelName} — {b.boardVersion} ({b.isPublished ? 'منشور' : 'مسودة'})
                </option>
              ))}
            </select>
          </div>

          {activeBoard && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[var(--text-muted)]">الحالة الحالية للنسخة:</div>
                <div className="font-bold text-[var(--ink)] mt-0.5">
                  {activeBoard.sourceFormat.toUpperCase()} ·{' '}
                  {activeBoard.componentsCount > 0
                    ? `${activeBoard.componentsCount} مكوّن · ${activeBoard.netsCount} مسار`
                    : 'تخطيط افتراضي'}
                </div>
              </div>
              <span
                className={`rounded-lg border px-2.5 py-1 font-bold ${
                  activeBoard.isPublished && activeBoard.status !== 'draft'
                    ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]'
                    : 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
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
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
            dragging
              ? 'border-[var(--brand)] bg-[var(--surface-muted)]'
              : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)]'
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
          <UploadCloud className="mx-auto h-10 w-10 text-[var(--link-and-active)]" />
          <p className="mt-3 text-sm font-extrabold text-[var(--ink)]">
            اسحب ملف البوردفيو وأفلته هنا أو اضغط لاختيار ملف
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]" dir="ltr">
            Supported: .json · .asc · .bv · .cad · .fz · .csv · .txt
          </p>
          {fileName && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] px-3 py-1 text-xs font-mono text-[var(--info)]" dir="ltr">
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
                <CheckCircle2 className="h-6 w-6 text-[var(--success)]" />
              ) : (
                <AlertTriangle className="h-6 w-6 text-[var(--danger)]" />
              )}
              <div>
                <h3 className="text-base font-extrabold text-[var(--ink)]">
                  تقرير التحقق والتحليل (Validation Report)
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  الصيغة المكتشفة:{' '}
                  <span className="font-mono text-[var(--link-and-active)] uppercase font-bold">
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
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] px-4 py-2 text-xs font-extrabold text-[var(--info)] hover:border-[var(--brand)] transition-colors"
                >
                  <Eye className="h-4 w-4" />
                  <span>معاينة حية في العارض قبل النشر</span>
                </button>
              )}
              <button
                type="button"
                disabled={saving || !parseResult.report.isValid}
                onClick={() => handleUploadAction(false)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-2 text-xs font-bold text-[var(--warning)] disabled:opacity-40 transition-colors"
              >
                <Save className="h-4 w-4" />
                <span>حفظ كمسودة</span>
              </button>
              <button
                type="button"
                disabled={saving || !parseResult.report.isValid}
                onClick={() => handleUploadAction(true)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-5 py-2 text-xs font-extrabold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:opacity-40 transition-colors"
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
            <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 space-y-1">
              <div className="text-xs font-extrabold text-[var(--danger)]">أخطاء تمنع النشر:</div>
              {parseResult.report.errors.map((err, i) => (
                <div key={i} className="text-xs text-[var(--danger)]">
                  • {err}
                </div>
              ))}
            </div>
          )}

          {parseResult.report.warnings.length > 0 && (
            <div className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-4 space-y-1">
              <div className="text-xs font-extrabold text-[var(--warning)]">ملاحظات وتحذيرات الفحص:</div>
              {parseResult.report.warnings.map((w, i) => (
                <div key={i} className="text-xs text-[var(--warning)]">
                  • {w}
                </div>
              ))}
            </div>
          )}

          {parseResult.report.topNets.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-[var(--text-muted)]">أهم المسارات المكتشفة:</div>
              <div className="flex flex-wrap gap-2" dir="ltr">
                {parseResult.report.topNets.map((n) => (
                  <span
                    key={n.net}
                    className="rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-1 font-mono text-xs text-[var(--success)]"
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
        <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
            <div className="flex items-center gap-3">
              <Layers className="h-5 w-5 text-[var(--link-and-active)]" />
              <div>
                <div className="text-sm font-extrabold text-[var(--ink)]">
                  معاينة حية قبل النشر — {parseResult.document.modelName} ({parseResult.document.boardVersion})
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  اضغط على أي بن أو مكوّن لاختبار تتبع المسارات والتحقق من الإحداثيات
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1" dir="ltr">
                <button
                  type="button"
                  onClick={() => setPreviewMode('pcb')}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                    previewMode === 'pcb'
                      ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                      : 'text-[var(--text-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  PCB Map
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('schematic')}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                    previewMode === 'schematic'
                      ? 'bg-[var(--brand)] text-[var(--on-dark)] dark:text-[#07100E]'
                      : 'text-[var(--text-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  Schematic
                </button>
              </div>

              <button
                type="button"
                onClick={() => setPreviewSide((s) => (s === 'top' ? 'bottom' : 'top'))}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-bold text-[var(--link-and-active)] hover:border-[var(--brand)] transition-colors"
              >
                <FlipHorizontal2 className="h-4 w-4" />
                <span dir="ltr">{previewSide.toUpperCase()}</span>
              </button>
              <button
                type="button"
                onClick={() => previewCanvasRef.current?.zoomIn()}
                className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-2 text-[var(--ink)] hover:border-[var(--brand)] transition-colors"
                title="تكبير"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => previewCanvasRef.current?.zoomOut()}
                className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-2 text-[var(--ink)] hover:border-[var(--brand)] transition-colors"
                title="تصغير"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => previewCanvasRef.current?.fitToScreen()}
                className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-2 text-[var(--ink)] hover:border-[var(--brand)] transition-colors"
                title="ملاءمة للشاشة"
              >
                <Maximize2 className="h-4 w-4" />
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => handleUploadAction(true)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[var(--success)] px-4 py-1.5 text-xs font-extrabold text-[var(--on-dark)] dark:text-[#07100E] hover:opacity-90 disabled:opacity-50"
              >
                <Rocket className="h-4 w-4" />
                <span>نشر الآن</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-2 text-[var(--text-muted)] hover:text-[var(--ink)] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="relative flex-1 overflow-hidden bg-[#05070E]">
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
              <div className="absolute bottom-4 right-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs shadow-[var(--shadow)] space-y-1">
                {previewComp && (
                  <div className="font-mono font-bold text-[var(--ink)]" dir="ltr">
                    Component: {previewComp.designator} ({previewComp.value})
                  </div>
                )}
                {previewNet && (
                  <div className="font-mono font-bold text-[var(--success)]" dir="ltr">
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
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-center">
      <div className="font-mono text-lg font-extrabold text-[var(--ink)] tabular-nums">
        {value.toLocaleString('en-US')}
      </div>
      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{label}</div>
    </div>
  );
}
