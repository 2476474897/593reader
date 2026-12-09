import React from 'react';
import { BookOpen, Flame, Target, Upload, Clock, Sparkles } from 'lucide-react';
import { BookItem, Language, ReadingSession } from '../types';
import { generateBookCoverSvg } from '../utils/coverGenerator';
import { t } from '../utils/i18n';

interface HomeViewProps {
  books: BookItem[];
  sessions: ReadingSession[];
  dailyGoalMinutes: number;
  yearlyGoalBooks: number;
  lang: Language;
  onOpenBook: (book: BookItem) => void;
  onImportBooks: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  books,
  sessions,
  dailyGoalMinutes,
  yearlyGoalBooks,
  lang,
  onOpenBook,
  onImportBooks,
}) => {
  const publicBooks = books.filter((b) => !b.isPrivate);
  const readingBooks = publicBooks
    .filter((b) => b.status === 'reading' || b.lastReadAt)
    .sort((a, b) => (b.lastReadAt || 0) - (a.lastReadAt || 0))
    .slice(0, 4);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayMinutes = Math.round(
    sessions.filter((s) => s.date === todayStr).reduce((acc, s) => acc + s.durationSeconds, 0) / 60
  );
  const finishedCount = publicBooks.filter((b) => b.status === 'finished').length;
  const dailyPct = Math.min(100, Math.round((todayMinutes / Math.max(1, dailyGoalMinutes)) * 100));
  const yearlyPct = Math.min(100, Math.round((finishedCount / Math.max(1, yearlyGoalBooks)) * 100));

  const uniqueDays = new Set(sessions.map((s) => s.date)).size;

  return (
    <div className="h-full overflow-y-auto px-8 py-6 space-y-8">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--brand)] mb-1">
            {lang === 'zh' ? '阅读概览' : 'REEDEN'}
          </p>
          <h1 className="font-editorial text-3xl font-semibold tracking-tight">
            {lang === 'zh' ? '今日阅读' : 'Reading Today'}
          </h1>
        </div>
        <button
          onClick={onImportBooks}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold bg-[var(--active-pill)] text-[var(--active-pill-fg)] hover:opacity-90 transition cursor-pointer"
        >
          <Upload size={14} />
          {t('importBooks', lang)}
        </button>
      </div>

      {/* Reading Goals & Streak Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[var(--muted)] mb-1">
              <Clock size={13} />
              {t('dailyGoal', lang)}
            </div>
            <div className="font-editorial text-2xl font-bold">
              {todayMinutes} <span className="text-sm font-normal text-[var(--muted)]">/ {dailyGoalMinutes} min</span>
            </div>
            <div className="mt-2.5 w-40 h-1.5 rounded-full bg-[var(--secondary)] overflow-hidden">
              <div className="h-full bg-[var(--brand)] rounded-full transition-all" style={{ width: `${dailyPct}%` }} />
            </div>
          </div>
          <div className="w-12 h-12 rounded-full bg-[var(--brand)]/12 text-[var(--brand)] flex items-center justify-center font-bold text-sm">
            {dailyPct}%
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[var(--muted)] mb-1">
              <Target size={13} />
              {t('yearlyGoal', lang)}
            </div>
            <div className="font-editorial text-2xl font-bold">
              {finishedCount}{' '}
              <span className="text-sm font-normal text-[var(--muted)]">
                / {yearlyGoalBooks} {lang === 'zh' ? '本' : 'books'}
              </span>
            </div>
            <div className="mt-2.5 w-40 h-1.5 rounded-full bg-[var(--secondary)] overflow-hidden">
              <div className="h-full bg-[#4E8A5E] rounded-full transition-all" style={{ width: `${yearlyPct}%` }} />
            </div>
          </div>
          <div className="w-12 h-12 rounded-full bg-[#4E8A5E]/15 text-[#4E8A5E] flex items-center justify-center font-bold text-sm">
            {yearlyPct}%
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[var(--muted)] mb-1">
              <Flame size={13} />
              {lang === 'zh' ? '累计阅读天数' : 'Active Reading Days'}
            </div>
            <div className="font-editorial text-2xl font-bold">
              {uniqueDays} <span className="text-sm font-normal text-[var(--muted)]">{lang === 'zh' ? '天' : 'days'}</span>
            </div>
            <div className="mt-1.5 text-[11px] text-[var(--brand)] flex items-center gap-1">
              <Sparkles size={11} />
              {lang === 'zh' ? '保持阅读好习惯' : 'Keep your reading streak alive'}
            </div>
          </div>
          <div className="w-12 h-12 rounded-full bg-amber-500/15 text-amber-600 flex items-center justify-center">
            <Flame size={22} />
          </div>
        </div>
      </div>

      {/* Continue Reading */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-editorial text-lg font-semibold">{t('continueReading', lang)}</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {readingBooks.map((book) => {
            const cover = book.coverDataUrl || generateBookCoverSvg(book.title, book.author, book.coverSeed, book.coverStyle);
            return (
              <div
                key={book.id}
                onClick={() => onOpenBook(book)}
                className="group p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)]/50 transition-all flex gap-4 cursor-pointer shadow-xs hover:shadow-md"
              >
                <img
                  src={cover}
                  alt={book.title}
                  className="w-20 h-28 object-cover rounded-lg shadow-sm shrink-0 group-hover:scale-[1.03] transition-transform"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                  <div>
                    <span className="inline-block text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-[var(--secondary)] text-[var(--muted)] mb-1.5">
                      {book.format}
                    </span>
                    <h3 className="font-editorial text-base font-semibold truncate">{book.title}</h3>
                    <p className="text-xs text-[var(--muted)] truncate mt-0.5">{book.author}</p>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--muted)] mb-1">
                      <span>{book.progress > 0 ? `${book.progress}%` : t('notRead', lang)}</span>
                      <span className="inline-flex items-center gap-1 text-[var(--brand)] font-medium">
                        <BookOpen size={11} />
                        {lang === 'zh' ? '继续' : 'Resume'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[var(--secondary)] overflow-hidden">
                      <div className="h-full bg-[var(--brand)] rounded-full" style={{ width: `${book.progress}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recently Added */}
      <section>
        <h2 className="font-editorial text-lg font-semibold mb-4">{t('recentBooks', lang)}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-5">
          {publicBooks.slice(0, 6).map((book) => {
            const cover = book.coverDataUrl || generateBookCoverSvg(book.title, book.author, book.coverSeed, book.coverStyle);
            return (
              <div key={book.id} onClick={() => onOpenBook(book)} className="group cursor-pointer">
                <div className="aspect-[240/340] rounded-lg overflow-hidden shadow-sm border border-[var(--border)]/60 group-hover:shadow-md group-hover:-translate-y-0.5 transition-all">
                  <img src={cover} alt={book.title} className="w-full h-full object-cover" />
                </div>
                <div className="mt-2 text-xs font-medium truncate">{book.title}</div>
                <div className="text-[11px] text-[var(--muted)]">
                  {book.progress > 0 ? `${book.progress}%` : t('notRead', lang)}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
