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
  X,
} from 'lucide-react';
import {
  buildPcbSvgString,
  exportPcbProject,
  type PcbExportFormat,
  type PcbExportLayer,
} from '../lib/pcbExport';

interface PcbExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  pcbElements: any[];
  defaultProjectName?: string;
  isEn?: boolean;
}

export function PcbExportModal({
  isOpen,
  onClose,
  pcbElements,
  defaultProjectName = 'AllvaTronics_PCB',
  isEn = false,
}: PcbExportModalProps) {
  const [projectName, setProjectName] = useState(defaultProjectName);
  const [format, setFormat] = useState<PcbExportFormat>('gerber_zip');
  const [layer, setLayer] = useState<PcbExportLayer>('both');
  const [includeSilkscreen, setIncludeSilkscreen] = useState(true);
  const [includeDrills, setIncludeDrills] = useState(true);
  const [includeOutline, setIncludeOutline] = useState(true);
  const [mirrorBottom, setMirrorBottom] = useState(false);
  const [pngScale, setPngScale] = useState<2 | 3 | 4>(3);
  const [exporting, setExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const previewUrl = useMemo(() => {
    if (!isOpen) return '';
    try {
      const { svg } = buildPcbSvgString(pcbElements, {
        layer,
        includeSilkscreen,
        includeDrills,
        includeOutline,
        mirrorBottom,
      });
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } catch {
      return '';
    }
  }, [isOpen, pcbElements, layer, includeSilkscreen, includeDrills, includeOutline, mirrorBottom]);

  const counts = useMemo(() => {
    const tracesTop = pcbElements.filter(
      (e) => e.type === 'trace' && String(e.layer || 'top').toLowerCase() !== 'bottom'
    ).length;
    const tracesBottom = pcbElements.filter(
      (e) => e.type === 'trace' && String(e.layer || '').toLowerCase() === 'bottom'
    ).length;
    const comps = pcbElements.filter((e) => e.type === 'pcb_component').length;
    const holes = pcbElements.filter((e) => e.type === 'pad' || e.type === 'via').length;
    return { tracesTop, tracesBottom, comps, holes };
  }, [pcbElements]);

  if (!isOpen) return null;

  const formats: Array<{
    id: PcbExportFormat;
    label: string;
    desc: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'gerber_zip',
      label: 'Gerber ZIP',
      desc: isEn ? 'RS-274X + Excellon DRL + BOM' : 'RS-274X + Furos DRL + BOM',
      icon: <FileArchive className="w-4 h-4 text-amber-400" />,
    },
    {
      id: 'svg',
      label: 'SVG Vector',
      desc: isEn ? 'Scalable copper & silkscreen' : 'Vetorial escalável de trilhas',
      icon: <FileCode2 className="w-4 h-4 text-emerald-400" />,
    },
    {
      id: 'png',
      label: 'PNG HD',
      desc: isEn ? 'High-res image for printing' : 'Imagem de alta resolução',
      icon: <ImageIcon className="w-4 h-4 text-sky-400" />,
    },
    {
      id: 'pdf',
      label: 'PDF Técnico',
      desc: isEn ? 'A4 printable sheet with legend' : 'Folha A4 pronta a imprimir',
      icon: <FileText className="w-4 h-4 text-rose-400" />,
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
        mirrorBottom,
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
        className="w-full max-w-3xl bg-[#13141c] border border-[#2a2c38] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#242632] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center shrink-0">
              <Download className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                {isEn ? 'Export PCB Board' : 'Exportar Placa PCB'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {isEn
                  ? `${counts.comps} components · ${counts.tracesTop} Top / ${counts.tracesBottom} Bottom traces · ${counts.holes} vias/pads`
                  : `${counts.comps} componentes · ${counts.tracesTop} trilhas topo / ${counts.tracesBottom} fundo · ${counts.holes} furos/pads`}
              </p>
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
          <div className="md:col-span-7 space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">
                {isEn ? 'File Name' : 'Nome do Ficheiro'}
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
                <div>
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300 mb-1.5">
                    <Layers className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{isEn ? 'Copper Layer(s)' : 'Camada(s) de Trilhas'}</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { id: 'top', label: isEn ? 'Top (F.Cu)' : 'Cima (Topo)' },
                      { id: 'bottom', label: isEn ? 'Bottom (B.Cu)' : 'Baixo (Fundo)' },
                      { id: 'both', label: isEn ? 'Both Layers' : 'Ambas' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLayer(opt.id)}
                        className={`py-2 px-2 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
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

                <div className="grid grid-cols-2 gap-2 pt-1">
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
                  <label className="flex items-center gap-2 text-xs text-slate-300 bg-[#0b0c12] border border-[#252734] rounded-lg px-3 py-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mirrorBottom}
                      onChange={(e) => setMirrorBottom(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>{isEn ? 'Mirror bottom' : 'Espelhar fundo'}</span>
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

          {/* Live Preview Column */}
          <div className="md:col-span-5 flex flex-col gap-2">
            <div className="text-[11px] font-semibold text-slate-300">
              {isEn ? 'Live Trace Preview' : 'Pré-visualização das Trilhas'}
            </div>
            <div className="flex-1 min-h-[210px] rounded-xl bg-[#090a0f] border border-[#252734] flex items-center justify-center p-3 overflow-hidden">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="PCB Export Preview"
                  className="max-w-full max-h-[260px] object-contain rounded"
                />
              ) : (
                <span className="text-xs text-slate-500">
                  {isEn ? 'No PCB elements to preview.' : 'Sem elementos PCB para pré-visualizar.'}
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-400 leading-relaxed">
              {isEn
                ? 'Only clean Top (F.Cu) and Bottom (B.Cu) copper traces are exported — no green ratsnest lines.'
                : 'Apenas trilhas limpas de topo e fundo são exportadas — sem linhas verdes auxiliares.'}
            </p>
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
