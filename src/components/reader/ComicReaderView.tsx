import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Columns2, Square, ArrowLeftRight } from 'lucide-react';
import { ComicPage, ReaderSettings, ReaderTheme } from '../../types';

interface ComicReaderViewProps {
  pages: ComicPage[];
  settings: ReaderSettings;
  theme: ReaderTheme;
  initialPage: number;
  onPageChange: (page: number, total: number) => void;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
}

export const ComicReaderView: React.FC<ComicReaderViewProps> = ({
  pages,
  settings,
  theme,
  initialPage,
  onPageChange,
  onUpdateSettings,
}) => {
  const [idx, setIdx] = useState(Math.max(0, Math.min(pages.length - 1, initialPage - 1)));

  const step = settings.comicSpread ? 2 : 1;
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, next));
    setIdx(clamped);
    onPageChange(clamped + 1, pages.length);
  };

  const pageA = pages[idx];
  const pageB = settings.comicSpread ? pages[idx + 1] : undefined;
  const ordered = settings.comicRtl && pageB ? [pageB, pageA] : [pageA, pageB].filter(Boolean);

  return (
    <div className="h-full flex flex-col">
      <div
        className="px-6 py-2 flex items-center justify-between border-b text-xs shrink-0"
        style={{ borderColor: theme.border, backgroundColor: theme.surface }}
      >
        <div className="flex items-center gap-2">
          <button
            onClick={() => onUpdateSettings({ comicSpread: !settings.comicSpread })}
            className="px-2.5 py-1 rounded border inline-flex items-center gap-1 cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            {settings.comicSpread ? <Columns2 size={13} /> : <Square size={13} />}
            {settings.comicSpread ? 'Two-Page Spread' : 'Single Page'}
          </button>
          <button
            onClick={() => onUpdateSettings({ comicRtl: !settings.comicRtl })}
            className="px-2.5 py-1 rounded border inline-flex items-center gap-1 cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            <ArrowLeftRight size={13} />
            {settings.comicRtl ? 'Manga RTL' : 'Comic LTR'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => go(idx - step)} disabled={idx <= 0} className="p-1 rounded hover:bg-black/10 disabled:opacity-30 cursor-pointer">
            <ChevronLeft size={16} />
          </button>
          <span className="tabular-nums">
            {idx + 1} / {pages.length}
          </span>
          <button onClick={() => go(idx + step)} disabled={idx + step >= pages.length} className="p-1 rounded hover:bg-black/10 disabled:opacity-30 cursor-pointer">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto flex items-center justify-center gap-2 p-4 bg-black/90">
        {ordered.map((pg) => (
          <img
            key={pg!.index}
            src={pg!.dataUrl}
            alt={pg!.name}
            className="max-h-full max-w-full object-contain rounded shadow-xl select-none"
          />
        ))}
      </div>
    </div>
  );
};
