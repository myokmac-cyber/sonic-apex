import React from 'react';
import { Disc3, SlidersHorizontal, AudioWaveform, Settings2, Sparkles } from 'lucide-react';

interface MobileNavProps {
  activeSection: string;
}

const ITEMS = [
  { id: 'oynatici', label: 'Oynatıcı', Icon: Disc3 },
  { id: 'ekolayzer', label: 'EQ', Icon: SlidersHorizontal },
  { id: 'efektler', label: 'Efektler', Icon: AudioWaveform },
  { id: 'profiller', label: 'Profiller', Icon: Settings2 },
  { id: 'danisman', label: 'Danışman', Icon: Sparkles },
];

export const MobileNav: React.FC<MobileNavProps> = ({ activeSection }) => {
  return (
    <nav
      aria-label="Mobil alt gezinme"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-hairline bg-canvas/95 backdrop-blur-md md:hidden pb-safe"
    >
      <div className="grid h-[56px] grid-cols-5 items-center px-1">
        {ITEMS.map(({ id, label, Icon }) => {
          const active = activeSection === id;
          return (
            <a
              key={id}
              href={`#${id}`}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-medium tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                active ? 'text-accent' : 'text-slate-400 hover:text-slate-200'
              }`}
              aria-current={active ? 'location' : undefined}
            >
              <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
              <span className="whitespace-nowrap">{label}</span>
            </a>
          );
        })}
      </div>
    </nav>
  );
};
