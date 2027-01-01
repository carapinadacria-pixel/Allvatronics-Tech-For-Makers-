import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileArchive,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Ruler,
  Sun,
  Moon,
  X,
} from 'lucide-react';
import {
  buildPcbSvgString,
  exportPcbProject,
  getPcbBoardMetrics,
  type PcbExportFormat,
  type PcbExportLayer,
  type PcbExportTheme,
} from '../lib/pcbExport';

interface PcbExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  pcbElements: any[];
  defaultProjectName?: string;
  isEn?: boolean;
  onAutoFitBoard?: () => void;
}

export function PcbExportModal({
  isOpen,
  onClose,
  pcbElements,
  defaultProjectName = 'AllvaTronics_PCB',
  isEn = false,
  onAutoFitBoard,
}: PcbExportModalProps) {
  const [projectName, setProjectName] = useState(defaultProjectName);
  const [format, setFormat] = useState<PcbExportFormat>('pdf');
  const [layer, setLayer] = useState<PcbExportLayer>('both');
  const [includeSilkscreen, setIncludeSilkscreen] = useState(true);
  const [includeDrills, setIncludeDrills] = useState(true);
  const [includeOutline, setIncludeOutline] = useState(true);
  const [includeDimensions, setIncludeDimensions] = useState(true);
  const [mirrorBottom, setMirrorBottom] = useState(false);
  const [theme, setTheme] = useState<PcbExportTheme>('dark');
  const [pngScale, setPngScale] = useState<2 | 3 | 4>(3);
  const [exporting, setExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const metrics = useMemo(() => {
    if (!isOpen) return null;
    try {
      return getPcbBoardMetrics(pcbElements);
    } catch {
      return null;
    }
  }, [isOpen, pcbElements]);

  const previewUrl = useMemo(() => {
    if (!isOpen) return '';
    try {
      const { svg } = buildPcbSvgString(pcbElements, {
        projectName: projectName.trim() || defaultProjectName,
        layer,
        includeSilkscreen,
        includeDrills,
        includeOutline,
        includeDimensions,
        mirrorBottom,
        theme,
        showFrame: true,
      });
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } catch {
      return '';
    }
  }, [
    isOpen,
    pcbElements,
    projectName,
    defaultProjectName,
    layer,
    includeSilkscreen,
    includeDrills,
    includeOutline,
    includeDimensions,
    mirrorBottom,
    theme,
  ]);

  if (!isOpen) return null;

  const formats: Array<{
    id: PcbExportFormat;
    label: string;
    desc: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'pdf',
      label: isEn ? 'Technical PDF' : 'PDF Técnico',
      desc: isEn ? 'A4 sheet with mm dims, drills & BOM' : 'Folha A4 com cotas, furos e BOM',
      icon: <FileText className="w-4 h-4 text-rose-400" />,
    },
    {
      id: 'gerber_zip',
      label: 'Gerber ZIP',
      desc: isEn ? 'RS-274X + Excellon DRL + BOM' : 'RS-274X + Furos DRL + BOM',
      icon: <FileArchive className="w-4 h-4 text-amber-400" />,
    },
    {
      id: 'svg',
      label: 'SVG Vector',
      desc: isEn ? 'CAD vector with title block & ruler' : 'Vetorial CAD com cotas e régua',
      icon: <FileCode2 className="w-4 h-4 text-emerald-400" />,
    },
    {
      id: 'png',
      label: 'PNG HD',
      desc: isEn ? 'High-res framed drawing' : 'Imagem HD com ficha técnica',
      icon: <ImageIcon className="w-4 h-4 text-sky-400" />,
    },
    {
      id: 'bom_csv',
      label: 'BOM CSV',
      desc: isEn ? 'Bill of Materials spreadsheet' : 'Lista de materiais (Excel)',
      icon: <FileSpreadsheet className="w-4 h-4 text-teal-400" />,
    },
  ];

  const handleDownload = async () => {
    setExporting(true);
    setStatusMsg(null);
    try {
      const result = await exportPcbProject(pcbElements, {
        projectName: projectName.trim() || 'AllvaTronics_PCB',
        format,
        layer,
        includeSilkscreen,
        includeDrills,
        includeOutline,
        includeDimensions,
        mirrorBottom,
        theme,
        pngScale,
      });
      setStatusMsg({
        type: 'ok',
        text: isEn
          ? `Downloaded ${result.filename} (${result.summary})`
          : `Transferido ${result.filename} (${result.summary})`,
      });
    } catch (err: any) {
      setStatusMsg({
        type: 'err',
        text:
          err?.message ||
          (isEn ? 'Failed to export PCB.' : 'Não foi possível exportar a placa PCB.'),
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#13141c] border border-[#2a2c38] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#242632] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center shrink-0">
              <Download className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                {isEn ? 'Professional PCB Export' : 'Exportação Profissional de PCB'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate font-mono">
                {metrics
                  ? `${metrics.widthMm.toFixed(1)}×${metrics.heightMm.toFixed(1)} mm (${metrics.areaCm2.toFixed(1)} cm²) · ${metrics.compCount} cmp · ${metrics.topTraces}/${metrics.bottomTraces} tr · ${metrics.padCount} pads`
                  : ''}
              </p>
              {metrics && metrics.boardDiffersFromRecommended && (
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="text-[10px] font-mono text-amber-300">
                    {isEn
                      ? `Recommended: ${metrics.recommendedWidthMm.toFixed(1)}×${metrics.recommendedHeightMm.toFixed(1)} mm (${metrics.recommendedAreaCm2.toFixed(1)} cm²)`
                      : `Recomendado: ${metrics.recommendedWidthMm.toFixed(1)}×${metrics.recommendedHeightMm.toFixed(1)} mm (${metrics.recommendedAreaCm2.toFixed(1)} cm²)`}
                  </span>
                  {onAutoFitBoard && (
                    <button
                      type="button"
                      onClick={onAutoFitBoard}
                      className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-200 hover:bg-amber-500/30 text-[10px] font-bold cursor-pointer"
                    >
                      {isEn ? 'Auto-Fit Board' : 'Ajustar Placa'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#222430] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Controls Column */}
          <div className="md:col-span-6 space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">
                {isEn ? 'Project / File Name' : 'Nome do Projeto / Ficheiro'}
              </label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="AllvaTronics_PCB"
                className="w-full bg-[#0b0c12] border border-[#2d2f3c] focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">
                {isEn ? 'Export Format' : 'Formato de Exportação'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {formats.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormat(f.id)}
                    className={`p-2.5 rounded-xl border text-left transition flex items-start gap-2.5 cursor-pointer ${
                      format === f.id
                        ? 'bg-emerald-500/12 border-emerald-500/60 text-white'
                        : 'bg-[#0b0c12] border-[#252734] text-slate-300 hover:border-[#3b3e52]'
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">{f.icon}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold leading-tight">{f.label}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{f.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {format !== 'bom_csv' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300 mb-1.5">
                      <Layers className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{isEn ? 'Layer(s)' : 'Camada(s)'}</span>
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([
                        { id: 'top', label: 'Top' },
                        { id: 'bottom', label: 'Bot' },
                        { id: 'both', label: isEn ? 'Both' : 'Ambas' },
                      ] as const).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setLayer(opt.id)}
                          className={`py-1.5 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                            layer === opt.id
                              ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                              : 'bg-[#0b0c12] border-[#252734] text-slate-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300 mb-1.5">
                      <Ruler className="w-3.5 h-3.5 text-sky-400" />
                      <span>{isEn ? 'Sheet Theme' : 'Tema da Folha'}</span>
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTheme('dark')}
                        className={`py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                          theme === 'dark'
                            ? 'bg-slate-700/60 border-sky-400 text-white'
                            : 'bg-[#0b0c12] border-[#252734] text-slate-400 hover:text-white'
                        }`}
                      >
                        <Moon className="w-3 h-3" />
                        <span>CAD</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheme('light')}
                        className={`py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                          theme === 'light'
                            ? 'bg-white text-slate-900 border-emerald-500'
                            : 'bg-[#0b0c12] border-[#252734] text-slate-400 hover:text-white'
                        }`}
                      >
                        <Sun className="w-3 h-3" />
                        <span>{isEn ? 'Print' : 'Claro'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <label className="flex items-center gap-2 text-xs text-slate-300 bg-[#0b0c12] border border-[#252734] rounded-lg px-3 py-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeDimensions}
                      onChange={(e) => setIncludeDimensions(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>{isEn ? 'Measurements (mm)' : 'Cotas / Medidas (mm)'}</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-300 bg-[#0b0c12] border border-[#252734] rounded-lg px-3 py-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeSilkscreen}
                      onChange={(e) => setIncludeSilkscreen(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>{isEn ? 'Silkscreen' : 'Serigrafia'}</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-300 bg-[#0b0c12] border border-[#252734] rounded-lg px-3 py-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeDrills}
                      onChange={(e) => setIncludeDrills(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>{isEn ? 'Drill holes' : 'Furos / Pads'}</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-300 bg-[#0b0c12] border border-[#252734] rounded-lg px-3 py-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeOutline}
                      onChange={(e) => setIncludeOutline(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>{isEn ? 'Board outline' : 'Contorno placa'}</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-300 bg-[#0b0c12] border border-[#252734] rounded-lg px-3 py-2 cursor-pointer col-span-2">
                    <input
                      type="checkbox"
                      checked={mirrorBottom}
                      onChange={(e) => setMirrorBottom(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>{isEn ? 'Mirror bottom layer (for toner transfer)' : 'Espelhar camada de fundo (ideal para transferência térmica)'}</span>
                  </label>
                </div>

                {format === 'png' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">
                      {isEn ? 'PNG Resolution Scale' : 'Resolução da Imagem PNG'}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {([2, 3, 4] as const).map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => setPngScale(sc)}
                          className={`py-1.5 rounded-lg border text-xs font-mono font-semibold cursor-pointer ${
                            pngScale === sc
                              ? 'bg-sky-500/20 border-sky-500 text-sky-300'
                              : 'bg-[#0b0c12] border-[#252734] text-slate-400 hover:text-white'
                          }`}
                        >
                          {sc}x HD
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Live Technical Preview Column */}
          <div className="md:col-span-6 flex flex-col gap-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
              <span>{isEn ? 'Live Technical Sheet Preview' : 'Pré-visualização da Folha Técnica'}</span>
              {metrics && (
                <span className="font-mono text-emerald-400 text-[10px]">
                  {metrics.widthMm.toFixed(1)} × {metrics.heightMm.toFixed(1)} mm
                </span>
              )}
            </div>
            <div
              className={`flex-1 min-h-[260px] rounded-xl border border-[#252734] flex items-center justify-center p-2.5 overflow-hidden ${
                theme === 'light' ? 'bg-slate-200' : 'bg-[#070a10]'
              }`}
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="PCB Export Preview"
                  className="max-w-full max-h-[340px] object-contain rounded shadow"
                />
              ) : (
                <span className="text-xs text-slate-500">
                  {isEn ? 'No PCB elements to preview.' : 'Sem elementos PCB para pré-visualizar.'}
                </span>
              )}
            </div>
            {metrics && metrics.drillSchedule.length > 0 && (
              <div className="rounded-lg bg-[#0b0c12] border border-[#252734] px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-mono text-slate-300">
                <span className="text-emerald-400 font-bold">{isEn ? 'DRILLS:' : 'FUROS:'}</span>
                {metrics.drillSchedule.map((d) => (
                  <span key={d.tool}>
                    {d.tool} Ø{d.drillMm}mm ({d.count}×)
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#242632] bg-[#101118] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs min-w-0 flex-1">
            {statusMsg && (
              <div
                className={`flex items-center gap-1.5 ${
                  statusMsg.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {statusMsg.type === 'ok' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{statusMsg.text}</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#2d2f3c] text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              {isEn ? 'Close' : 'Fechar'}
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleDownload}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              {exporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isEn ? 'Download' : 'Baixar'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
