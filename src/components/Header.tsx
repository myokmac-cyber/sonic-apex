import React from 'react';
import { Download } from 'lucide-react';

interface HeaderProps {
  onOpenInstall: () => void;
  isInstalled: boolean;
}

const NAV_LINKS = [
  { href: '#oynatici', label: 'Oynatıcı' },
  { href: '#ekolayzer', label: 'Ekolayzer' },
  { href: '#efektler', label: 'Efektler' },
  { href: '#profiller', label: 'Profiller' },
  { href: '#danisman', label: 'Danışman' },
];

export const Header: React.FC<HeaderProps> = ({ onOpenInstall, isInstalled }) => {
  return (
    <header className="sticky top-0 z-30 h-[52px] md:h-[60px] border-b border-hairline bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-4 md:px-6">
        <a
          href="#oynatici"
          className="font-display text-lg font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
        >
          Sonic Apex
        </a>

        <nav
          aria-label="Ana gezinme"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-slate-100 hover:underline underline-offset-4 decoration-accent/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenInstall}
            className="inline-flex min-h-[38px] md:min-h-[40px] items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-canvas whitespace-nowrap shrink-0 transition hover:bg-cyan-300 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-warm focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isInstalled ? 'APK Rehberi' : 'Uygulamayı Kur'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
