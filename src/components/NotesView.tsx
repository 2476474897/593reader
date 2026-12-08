import React, { useMemo, useState } from 'react';
import { Download, Shuffle, Trash2, Search, BookA, StickyNote } from 'lucide-react';
import { AnnotationItem, Language, VocabItem } from '../types';
import { HIGHLIGHT_COLORS } from '../data/themes';
import { t } from '../utils/i18n';

interface NotesViewProps {
  annotations: AnnotationItem[];
  vocabulary: VocabItem[];
  lang: Language;
  onDeleteAnnotation: (id: string) => void;
  onDeleteVocab: (id: string) => void;
}

export const NotesView: React.FC<NotesViewProps> = ({
  annotations,
  vocabulary,
  lang,
  onDeleteAnnotation,
  onDeleteVocab,
}) => {
  const [tab, setTab] = useState<'notes' | 'vocab'>('notes');
  const [query, setQuery] = useState('');
  const [roamNote, setRoamNote] = useState<AnnotationItem | null>(null);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return annotations.filter(
      (a) =>
        !q ||
        a.text.toLowerCase().includes(q) ||
        a.note.toLowerCase().includes(q) ||
        a.bookTitle.toLowerCase().includes(q)
    );
  }, [annotations, query]);

  const exportMarkdown = async () => {
    const md = annotations
      .map(
        (a) =>
          `### ${a.bookTitle} — ${a.chapterTitle}\n> ${a.text}\n\n${a.note ? `**Note:** ${a.note}\n\n` : ''}*${new Date(
            a.createdAt
          ).toLocaleDateString()}*\n`
      )
      .join('\n---\n\n');
    if (window.reedenAPI) {
      await window.reedenAPI.saveExportFile('reeden-notes.md', md);
    } else {
      const blob = new Blob([md], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'reeden-notes.md';
      a.click();
    }
  };

  const startRoaming = () => {
    if (annotations.length === 0) return;
    const random = annotations[Math.floor(Math.random() * annotations.length)];
    setRoamNote(random);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <header className="px-7 pt-5 pb-3.5 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <h1 className="font-editorial text-2xl font-semibold">{t('notes', lang)}</h1>
          <div className="flex rounded-lg bg-[var(--surface)] border border-[var(--border)] p-0.5 text-xs">
            <button
              onClick={() => setTab('notes')}
              className={`px-3 py-1 rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
                tab === 'notes' ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)]' : 'text-[var(--muted)]'
              }`}
            >
              <StickyNote size={12} /> {lang === 'zh' ? '划线与笔记' : 'Highlights'} ({annotations.length})
            </button>
            <button
              onClick={() => setTab('vocab')}
              className={`px-3 py-1 rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
                tab === 'vocab' ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)]' : 'text-[var(--muted)]'
              }`}
            >
              <BookA size={12} /> {lang === 'zh' ? '生词本' : 'Vocabulary'} ({vocabulary.length})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'zh' ? '搜索笔记...' : 'Search notes...'}
              className="pl-8 pr-3 py-1.5 text-xs rounded-full bg-[var(--surface)] border border-[var(--border)] outline-none"
            />
          </div>
          <button
            onClick={startRoaming}
            className="px-3 py-1.5 rounded-lg text-xs bg-[var(--surface)] border border-[var(--border)] hover:bg-[var(--secondary)] cursor-pointer inline-flex items-center gap-1.5"
          >
            <Shuffle size={12} /> {t('noteRoaming', lang)}
          </button>
          <button
            onClick={exportMarkdown}
            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--active-pill)] text-[var(--active-pill-fg)] cursor-pointer inline-flex items-center gap-1.5"
          >
            <Download size={12} /> {t('exportNotes', lang)}
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-7 py-6 space-y-4">
        {roamNote && (
          <div className="p-6 rounded-2xl bg-[var(--surface)] border-2 border-[var(--brand)]/40 shadow-sm space-y-3">
            <div className="flex items-center justify-between text-xs text-[var(--brand)] font-semibold">
              <span>{t('noteRoaming', lang)}</span>
              <div className="flex items-center gap-2">
                <button onClick={startRoaming} className="underline cursor-pointer">
                  {lang === 'zh' ? '下一条' : 'Next'}
                </button>
                <button onClick={() => setRoamNote(null)} className="text-[var(--muted)] cursor-pointer">
                  ✕
                </button>
              </div>
            </div>
            <blockquote className="font-editorial text-lg leading-relaxed">“{roamNote.text}”</blockquote>
            {roamNote.note && <p className="text-sm text-[var(--muted)]">{roamNote.note}</p>}
            <div className="text-xs text-[var(--muted)]">
              — {roamNote.bookTitle} · {roamNote.chapterTitle}
            </div>
          </div>
        )}

        {tab === 'notes' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredNotes.map((a) => {
              const col = HIGHLIGHT_COLORS[a.color] || HIGHLIGHT_COLORS.terracotta;
              return (
                <div
                  key={a.id}
                  className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--brand)]">{a.bookTitle}</span>
                      <button
                        onClick={() => onDeleteAnnotation(a.id)}
                        className="p-1 rounded text-[var(--muted)] hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <blockquote
                      className="font-editorial text-sm leading-relaxed pl-3 border-l-2"
                      style={{ borderColor: col.underline }}
                    >
                      {a.text}
                    </blockquote>
                    {a.note && <p className="text-xs text-[var(--fg)]/80 bg-[var(--bg)]/60 p-2.5 rounded-lg">{a.note}</p>}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--muted)] pt-1">
                    <span>{a.chapterTitle}</span>
                    <span>{new Date(a.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {vocabulary.map((v) => (
              <div
                key={v.id}
                className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] flex items-start justify-between gap-3"
              >
                <div>
                  <div className="font-editorial text-base font-bold text-[var(--brand)]">{v.word}</div>
                  <div className="text-xs mt-1 leading-relaxed">{v.definition}</div>
                  {v.context && <div className="text-[11px] text-[var(--muted)] mt-1.5 italic">“{v.context}”</div>}
                </div>
                <button
                  onClick={() => onDeleteVocab(v.id)}
                  className="p-1 text-[var(--muted)] hover:text-red-500 cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
