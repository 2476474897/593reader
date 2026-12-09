import React, { useMemo, useState } from 'react';
import { Award, Clock, BookCheck, FileText, Share2, X } from 'lucide-react';
import { BookItem, Language, ReadingSession } from '../types';
import { t } from '../utils/i18n';

interface StatisticsViewProps {
  books: BookItem[];
  sessions: ReadingSession[];
  lang: Language;
}

export const StatisticsView: React.FC<StatisticsViewProps> = ({ books, sessions, lang }) => {
  const [showAnnualPoster, setShowAnnualPoster] = useState(false);

  const totalSeconds = useMemo(() => sessions.reduce((a, s) => a + s.durationSeconds, 0), [sessions]);
  const totalHours = (totalSeconds / 3600).toFixed(1);
  const totalPages = useMemo(() => sessions.reduce((a, s) => a + s.pagesTurned, 0), [sessions]);
  const finishedBooks = books.filter((b) => b.status === 'finished').length;

  // Build 16-week (112 days) heatmap
  const heatmapDays = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      map.set(s.date, (map.get(s.date) || 0) + s.durationSeconds);
    }
    const days: Array<{ date: string; minutes: number }> = [];
    const today = new Date();
    for (let i = 111; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({ date: key, minutes: Math.round((map.get(key) || 0) / 60) });
    }
    return days;
  }, [sessions]);

  // 24-hour distribution
  const hourlyDist = useMemo(() => {
    const arr = new Array(24).fill(0);
    for (const s of sessions) {
      arr[s.hour % 24] += Math.round(s.durationSeconds / 60);
    }
    const max = Math.max(1, ...arr);
    return arr.map((mins, hour) => ({ hour, mins, pct: Math.round((mins / max) * 100) }));
  }, [sessions]);

  // Book ranking
  const bookRanking = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      map.set(s.bookId, (map.get(s.bookId) || 0) + s.durationSeconds);
    }
    return books
      .map((b) => ({ book: b, mins: Math.round((map.get(b.id) || 0) / 60) }))
      .sort((a, b) => b.mins - a.mins)
      .slice(0, 5);
  }, [books, sessions]);

  return (
    <div className="h-full overflow-y-auto px-8 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--brand)]">
            {lang === 'zh' ? '阅读统计与成就' : 'PRO ANALYTICS'}
          </p>
          <h1 className="font-editorial text-2xl font-semibold">{t('statistics', lang)}</h1>
        </div>
        <button
          onClick={() => setShowAnnualPoster(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold bg-[var(--active-pill)] text-[var(--active-pill-fg)] cursor-pointer"
        >
          <Share2 size={13} />
          {lang === 'zh' ? '生成年度阅读报告' : 'Annual Reading Report'}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { icon: Clock, label: lang === 'zh' ? '累计阅读时长' : 'Total Hours', value: `${totalHours} h` },
          { icon: BookCheck, label: lang === 'zh' ? '已读完书籍' : 'Finished Books', value: `${finishedBooks}` },
          { icon: FileText, label: lang === 'zh' ? '累计翻页' : 'Pages Turned', value: `${totalPages}` },
          { icon: Award, label: lang === 'zh' ? '藏书总数' : 'Library Size', value: `${books.length}` },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)]">
              <div className="flex items-center gap-1.5 text-xs text-[var(--muted)] mb-2">
                <Icon size={14} className="text-[var(--brand)]" />
                {kpi.label}
              </div>
              <div className="font-editorial text-2xl font-bold">{kpi.value}</div>
            </div>
          );
        })}
      </div>

      {/* Reading Heatmap Calendar */}
      <div className="p-6 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-base font-semibold">
            {lang === 'zh' ? '阅读热力图（近 16 周）' : 'Reading Heatmap (Last 16 Weeks)'}
          </h2>
          <div className="flex items-center gap-1.5 text-[10px] text-[var(--muted)]">
            <span>{lang === 'zh' ? '少' : 'Less'}</span>
            <span className="w-3 h-3 rounded-xs bg-[var(--secondary)]" />
            <span className="w-3 h-3 rounded-xs bg-[#B14530]/35" />
            <span className="w-3 h-3 rounded-xs bg-[#B14530]/65" />
            <span className="w-3 h-3 rounded-xs bg-[#B14530]" />
            <span>{lang === 'zh' ? '多' : 'More'}</span>
          </div>
        </div>
        <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-x-auto py-1">
          {heatmapDays.map((d) => {
            const bg =
              d.minutes === 0
                ? 'bg-[var(--secondary)]'
                : d.minutes < 20
                ? 'bg-[#B14530]/35'
                : d.minutes < 45
                ? 'bg-[#B14530]/65'
                : 'bg-[#B14530]';
            return (
              <div
                key={d.date}
                title={`${d.date}: ${d.minutes} min`}
                className={`w-3.5 h-3.5 rounded-[3px] ${bg}`}
              />
            );
          })}
        </div>
      </div>

      {/* Time-of-day Distribution + Book Ranking */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-6 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4">
          <h2 className="font-editorial text-base font-semibold">
            {lang === 'zh' ? '阅读时段分布（24 小时）' : 'Time-of-Day Distribution'}
          </h2>
          <div className="h-36 flex items-end gap-1 pt-4">
            {hourlyDist.map((h) => (
              <div key={h.hour} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <div
                  title={`${h.hour}:00 — ${h.mins} min`}
                  className="w-full rounded-t bg-[var(--brand)]/80 hover:bg-[var(--brand)] transition-all"
                  style={{ height: `${Math.max(4, h.pct)}%` }}
                />
                {h.hour % 6 === 0 && <span className="text-[9px] text-[var(--muted)]">{h.hour}h</span>}
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
          <h2 className="font-editorial text-base font-semibold">
            {lang === 'zh' ? '阅读时长排行' : 'Top Read Books'}
          </h2>
          <div className="space-y-3">
            {bookRanking.map((item, idx) => (
              <div key={item.book.id} className="flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 h-5 rounded-full bg-[var(--secondary)] flex items-center justify-center font-bold text-[10px]">
                    {idx + 1}
                  </span>
                  <span className="truncate font-medium">{item.book.title}</span>
                </div>
                <span className="text-[var(--muted)] shrink-0 tabular-nums">{item.mins} min</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Reading Achievements & Badges */}
      <div className="p-6 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
        <h2 className="font-editorial text-base font-semibold">
          {lang === 'zh' ? '阅读成就徽章' : 'Reading Achievements'}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              title: lang === 'zh' ? '初阅书香' : 'First Chapter',
              desc: lang === 'zh' ? '累计阅读超过 1 小时' : 'Read over 1 hour',
              unlocked: totalSeconds >= 3600,
              tier: 'bronze',
            },
            {
              title: lang === 'zh' ? '手不释卷' : 'Bookworm',
              desc: lang === 'zh' ? '读完至少 1 本书' : 'Finish 1+ book',
              unlocked: finishedBooks >= 1,
              tier: 'silver',
            },
            {
              title: lang === 'zh' ? '百页千行' : 'Page Turner',
              desc: lang === 'zh' ? '累计翻页超过 100 页' : 'Turn 100+ pages',
              unlocked: totalPages >= 100,
              tier: 'gold',
            },
            {
              title: lang === 'zh' ? '藏书大家' : 'Curator',
              desc: lang === 'zh' ? '书库收藏 5 本以上' : 'Collect 5+ books',
              unlocked: books.length >= 5,
              tier: 'blackgold',
            },
          ].map((badge) => {
            const tierColors: Record<string, string> = {
              bronze: 'from-[#CD7F32] to-[#8C4A1C]',
              silver: 'from-[#CBD5E1] to-[#64748B]',
              gold: 'from-[#F5C76B] to-[#B7791F]',
              blackgold: 'from-[#27211B] to-[#D2AA6B]',
            };
            return (
              <div
                key={badge.title}
                className={`p-3.5 rounded-xl border flex items-center gap-3 ${
                  badge.unlocked ? 'border-[var(--brand)]/40 bg-[var(--bg)]/70' : 'border-[var(--border)] opacity-45 grayscale'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-full bg-gradient-to-br ${tierColors[badge.tier]} text-white flex items-center justify-center shrink-0 shadow-sm`}
                >
                  <Award size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{badge.title}</div>
                  <div className="text-[10px] text-[var(--muted)] truncate">{badge.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Annual Reading Report Poster Modal */}
      {showAnnualPoster && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#27211B] text-[#F3EDE0] p-8 shadow-2xl relative space-y-6 border border-[#D2AA6B]/30">
            <button
              onClick={() => setShowAnnualPoster(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <X size={15} />
            </button>
            <div className="text-xs uppercase tracking-[0.2em] text-[#D2AA6B]">REEDEN ANNUAL REPORT</div>
            <h3 className="font-editorial text-3xl font-bold leading-tight">
              {lang === 'zh' ? '2026 年度阅读报告' : '2026 Year in Reading'}
            </h3>
            <div className="grid grid-cols-2 gap-4 py-4 border-y border-white/15">
              <div>
                <div className="text-xs text-[#F3EDE0]/65">{lang === 'zh' ? '阅读时长' : 'Hours Read'}</div>
                <div className="font-editorial text-2xl font-bold text-[#D2AA6B]">{totalHours}h</div>
              </div>
              <div>
                <div className="text-xs text-[#F3EDE0]/65">{lang === 'zh' ? '读完书籍' : 'Finished'}</div>
                <div className="font-editorial text-2xl font-bold text-[#D2AA6B]">{finishedBooks}</div>
              </div>
              <div>
                <div className="text-xs text-[#F3EDE0]/65">{lang === 'zh' ? '翻页次数' : 'Pages Turned'}</div>
                <div className="font-editorial text-2xl font-bold">{totalPages}</div>
              </div>
              <div>
                <div className="text-xs text-[#F3EDE0]/65">{lang === 'zh' ? '藏书量' : 'Library'}</div>
                <div className="font-editorial text-2xl font-bold">{books.length}</div>
              </div>
            </div>
            <p className="text-xs text-[#F3EDE0]/75 italic font-editorial">
              “A room without books is like a body without a soul.”
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
