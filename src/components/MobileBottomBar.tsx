import React from 'react';
import { Home, Library, BarChart3, User } from 'lucide-react';
import { Language } from '../types';
import { t } from '../utils/i18n';
import { NavDestination } from './Sidebar';

interface MobileBottomBarProps {
  nav: NavDestination;
  lang: Language;
  onSelectNav: (nav: NavDestination) => void;
}

export const MobileBottomBar: React.FC<MobileBottomBarProps> = ({
  nav,
  lang,
  onSelectNav,
}) => {
  const isShelf = nav.type === 'library' || nav.type === 'tag' || nav.type === 'category';

  const items = [
    {
      id: 'home',
      label: t('home', lang),
      icon: Home,
      active: nav.type === 'home',
      onClick: () => onSelectNav({ type: 'home' }),
    },
    {
      id: 'shelf',
      label: t('bookshelf', lang),
      icon: Library,
      active: isShelf,
      onClick: () => onSelectNav({ type: 'library', filter: 'all' }),
    },
    {
      id: 'stats',
      label: t('statistics', lang),
      icon: BarChart3,
      active: nav.type === 'statistics',
      onClick: () => onSelectNav({ type: 'statistics' }),
    },
    {
      id: 'me',
      label: lang === 'zh' ? '我的' : 'Me',
      icon: User,
      active: nav.type === 'me',
      onClick: () => onSelectNav({ type: 'me' }),
    },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md flex items-center justify-around pt-2 px-2 select-none"
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            onClick={item.onClick}
            className={`flex flex-col items-center gap-0.5 px-4 py-1 rounded-xl transition-colors cursor-pointer ${
              item.active ? 'text-[var(--fg)] font-semibold' : 'text-[var(--muted)]'
            }`}
          >
            <Icon size={20} strokeWidth={item.active ? 2.4 : 1.8} />
            <span className="text-[11px] leading-tight">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
