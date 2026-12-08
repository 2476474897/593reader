import React from 'react';
import { Home, Library, Globe, BarChart3, Settings } from 'lucide-react';
import { Language } from '../types';
import { t } from '../utils/i18n';
import { NavDestination } from './Sidebar';

interface MobileBottomBarProps {
  nav: NavDestination;
  lang: Language;
  onSelectNav: (nav: NavDestination) => void;
  onOpenSettings: () => void;
}

export const MobileBottomBar: React.FC<MobileBottomBarProps> = ({
  nav,
  lang,
  onSelectNav,
  onOpenSettings,
}) => {
  const isShelf = nav.type === 'library' || nav.type === 'tag' || nav.type === 'category';

  const items = [
    { id: 'home', label: t('home', lang), icon: Home, active: nav.type === 'home', onClick: () => onSelectNav({ type: 'home' }) },
    {
      id: 'shelf',
      label: t('bookshelf', lang),
      icon: Library,
      active: isShelf,
      onClick: () => onSelectNav({ type: 'library', filter: 'all' }),
    },
    {
      id: 'online',
      label: lang === 'zh' ? '在线书库' : 'Online',
      icon: Globe,
      active: nav.type === 'online',
      onClick: () => onSelectNav({ type: 'online' }),
    },
    {
      id: 'stats',
      label: t('statistics', lang),
      icon: BarChart3,
      active: nav.type === 'statistics',
      onClick: () => onSelectNav({ type: 'statistics' }),
    },
    { id: 'settings', label: t('settings', lang), icon: Settings, active: false, onClick: onOpenSettings },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-md flex items-center justify-around pt-2 px-2 select-none"
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            onClick={item.onClick}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-colors cursor-pointer ${
              item.active ? 'text-[var(--brand)] font-semibold' : 'text-[var(--muted)]'
            }`}
          >
            <Icon size={20} strokeWidth={item.active ? 2.3 : 1.8} />
            <span className="text-[10px] leading-tight">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
