import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, FileText, Layers } from 'lucide-react';
import { ReaderSettings, ReaderTheme } from '../../types';

// Configure pdf.js worker via Vite URL
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

interface PdfReaderViewProps {
  data: Uint8Array;
  settings: ReaderSettings;
  theme: ReaderTheme;
  initialPage: number;
  onPageChange: (page: number, totalPages: number) => void;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
}

export const PdfReaderView: React.FC<PdfReaderViewProps> = ({
  data,
  settings,
  theme,
  initialPage,
  onPageChange,
  onUpdateSettings,
}) => {
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pageNum, setPageNum] = useState(Math.max(1, initialPage));
  const [totalPages, setTotalPages] = useState(1);
  const [zoom, setZoom] = useState(1.25);
  const [reflowText, setReflowText] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    pdfjsLib
      .getDocument({ data: data.slice() })
      .promise.then((doc) => {
        if (cancelled) return;
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        onPageChange(Math.min(pageNum, doc.numPages), doc.numPages);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [data]);

  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    pdfDoc.getPage(pageNum).then(async (page: any) => {
      if (cancelled) return;
      if (settings.pdfReflow) {
        const textContent = await page.getTextContent();
        const lines: string[] = [];
        let current = '';
        for (const item of textContent.items as any[]) {
          current += item.str;
          if (item.hasEOL) {
            if (current.trim()) lines.push(current.trim());
            current = '';
          }
        }
        if (current.trim()) lines.push(current.trim());
        setReflowText(lines);
      } else {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const viewport = page.getViewport({ scale: zoom });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        await page.render({ canvasContext: ctx, viewport }).promise;
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum, zoom, settings.pdfReflow]);

  const go = (next: number) => {
    const clamped = Math.max(1, Math.min(totalPages, next));
    setPageNum(clamped);
    onPageChange(clamped, totalPages);
  };

  if (loading) {
    return <div className="h-full flex items-center justify-center text-sm opacity-60">Loading PDF...</div>;
  }

  return (
    <div className="h-full flex flex-col">
      {/* PDF Pro Toolbar */}
      <div
        className="px-6 py-2 flex items-center justify-between border-b text-xs shrink-0"
        style={{ borderColor: theme.border, backgroundColor: theme.surface }}
      >
        <div className="flex items-center gap-2">
          <button
            onClick={() => onUpdateSettings({ pdfReflow: !settings.pdfReflow })}
            className={`px-3 py-1 rounded-full font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              settings.pdfReflow ? 'bg-[#B14530] text-white' : 'border'
            }`}
            style={{ borderColor: theme.border }}
          >
            {settings.pdfReflow ? <FileText size={12} /> : <Layers size={12} />}
            {settings.pdfReflow ? 'PDF Reflow ON (Pro)' : 'Original PDF'}
          </button>
          {!settings.pdfReflow && (
            <>
              <button onClick={() => setZoom((z) => Math.max(0.6, z - 0.15))} className="p-1.5 rounded hover:bg-black/10 cursor-pointer">
                <ZoomOut size={14} />
              </button>
              <span className="tabular-nums">{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom((z) => Math.min(2.5, z + 0.15))} className="p-1.5 rounded hover:bg-black/10 cursor-pointer">
                <ZoomIn size={14} />
              </button>
              <span className="ml-3 opacity-70">Margin Crop:</span>
              <input
                type="range"
                min={0}
                max={20}
                value={settings.pdfMarginCrop}
                onChange={(e) => onUpdateSettings({ pdfMarginCrop: Number(e.target.value) })}
                className="w-20 accent-[#B14530]"
              />
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => go(pageNum - 1)} disabled={pageNum <= 1} className="p-1 rounded hover:bg-black/10 disabled:opacity-30 cursor-pointer">
            <ChevronLeft size={16} />
          </button>
          <span className="tabular-nums">
            {pageNum} / {totalPages}
          </span>
          <button onClick={() => go(pageNum + 1)} disabled={pageNum >= totalPages} className="p-1 rounded hover:bg-black/10 disabled:opacity-30 cursor-pointer">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* PDF Canvas or Reflow Text */}
      <div className="flex-1 overflow-auto flex justify-center p-6">
        {settings.pdfReflow ? (
          <div
            className="max-w-3xl w-full reeden-prose"
            style={{
              fontFamily: settings.fontFamily,
              fontSize: `${settings.fontSize}px`,
              lineHeight: settings.lineHeight,
              color: theme.text,
            }}
          >
            {reflowText.length > 0 ? (
              reflowText.map((line, i) => <p key={i}>{line}</p>)
            ) : (
              <p className="opacity-60">
                No selectable text detected on this PDF page (scanned image page — switch to Original PDF view).
              </p>
            )}
          </div>
        ) : (
          <div
            className="overflow-hidden rounded shadow-lg self-start"
            style={{
              clipPath: settings.pdfMarginCrop > 0 ? `inset(${settings.pdfMarginCrop}% ${settings.pdfMarginCrop}%)` : undefined,
              filter: theme.isDark ? 'invert(0.88) hue-rotate(180deg)' : undefined,
            }}
          >
            <canvas ref={canvasRef} />
          </div>
        )}
      </div>
    </div>
  );
};
