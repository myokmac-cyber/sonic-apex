import React, { useRef, useState } from 'react';
import {
  FilePlus2,
  FolderPlus,
  Search,
  Trash2,
  ArrowUp,
  ArrowDown,
  X,
  Radio,
  Music2,
} from 'lucide-react';
import type { TrackItem } from '../types/audio';
import { formatBytes, formatTime } from '../utils/audioMath';

interface PlaylistPanelProps {
  tracks: TrackItem[];
  currentIndex: number;
  isPlaying: boolean;
  onAddFiles: (files: FileList | File[]) => void;
  onSelectTrack: (index: number) => void;
  onRemoveTrack: (index: number) => void;
  onMoveTrack: (fromIndex: number, toIndex: number) => void;
  onClearAll: () => void;
  onStartDemo: () => void;
}

export const PlaylistPanel: React.FC<PlaylistPanelProps> = ({
  tracks,
  currentIndex,
  isPlaying,
  onAddFiles,
  onSelectTrack,
  onRemoveTrack,
  onMoveTrack,
  onClearAll,
  onStartDemo,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const query = search.trim().toLocaleLowerCase('tr-TR');
  const filtered = tracks
    .map((track, originalIndex) => ({ track, originalIndex }))
    .filter(({ track }) =>
      query
        ? `${track.name} ${track.folder} ${track.ext}`
            .toLocaleLowerCase('tr-TR')
            .includes(query)
        : true
    );

  return (
    <section
      id="liste"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files.length) {
          onAddFiles(e.dataTransfer.files);
        }
      }}
      className={`flex-1 rounded-2xl border bg-surface p-4 sm:p-6 flex flex-col gap-4 transition-colors ${
        isDragging ? 'border-accent bg-accent/5' : 'border-hairline'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-slate-100">
            Müzik Listesi
          </h2>
          <p className="text-xs text-slate-400 tabular-nums">
            {tracks.length} parça · Sürükle bırak destekli
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files?.length) onAddFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={folderInputRef}
            type="file"
            accept="audio/*"
            multiple
            hidden
            {...({ webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
            onChange={(e) => {
              if (e.target.files?.length) onAddFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-hairline-strong bg-surface-elevated px-3 text-xs font-medium text-slate-100 hover:border-accent/60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <FilePlus2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Müzik Ekle</span>
          </button>

          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            aria-label="Klasör ekle"
            title="Klasör ekle"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-hairline bg-surface-elevated px-3 text-xs font-medium text-slate-300 hover:text-slate-100 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Klasör</span>
          </button>

          {tracks.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              aria-label="Listeyi temizle"
              title="Listeyi temizle"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-hairline text-slate-400 hover:border-red-500/40 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          aria-hidden="true"
        />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Şarkı, klasör veya biçim ara..."
          aria-label="Listede ara"
          className="min-h-[44px] w-full rounded-xl border border-hairline bg-surface-elevated pl-9 pr-9 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Aramayı temizle"
            className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Track List */}
      <div className="flex-1 min-h-[200px] max-h-[340px] overflow-y-auto -mx-1 px-1 space-y-1">
        {filtered.length === 0 ? (
          <div className="flex h-full min-h-[190px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-hairline-strong px-4 py-6 text-center">
            <Music2 className="h-7 w-7 text-slate-500" aria-hidden="true" />
            <p className="text-xs text-slate-400 max-w-[260px]">
              {tracks.length > 0
                ? 'Aramanızla eşleşen parça bulunamadı.'
                : 'MP3, FLAC, WAV, OGG, M4A veya AAC dosyalarınızı buraya sürükleyin ya da ekleyin.'}
            </p>
            {tracks.length === 0 && (
              <button
                type="button"
                onClick={onStartDemo}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-hairline-strong bg-surface-elevated px-3.5 py-2 text-xs font-medium text-slate-100 hover:border-amber-warm/60 hover:text-amber-300"
              >
                <Radio className="h-3.5 w-3.5 text-amber-warm" aria-hidden="true" />
                <span>Stüdyo Demosuyla Test Et</span>
              </button>
            )}
          </div>
        ) : (
          filtered.map(({ track, originalIndex }) => {
            const active = originalIndex === currentIndex;
            const metaParts = [track.ext.toUpperCase()];
            if (track.sizeBytes) metaParts.push(formatBytes(track.sizeBytes));
            if (track.duration) metaParts.push(formatTime(track.duration));
            metaParts.push(track.folder);

            return (
              <div
                key={track.id}
                className={`group flex items-center gap-2 rounded-xl border px-2 py-1.5 transition-colors ${
                  active
                    ? 'border-accent/50 bg-accent/10'
                    : 'border-transparent hover:bg-surface-elevated'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTrack(originalIndex)}
                  className="flex min-h-[44px] flex-1 min-w-0 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg"
                >
                  <span
                    className={`w-6 text-center font-mono text-xs tabular-nums ${
                      active ? 'text-accent font-semibold' : 'text-slate-500'
                    }`}
                  >
                    {active && isPlaying ? '♪' : originalIndex + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate text-sm font-medium ${
                        active ? 'text-cyan-200' : 'text-slate-100'
                      }`}
                    >
                      {track.name}
                    </div>
                    <div className="truncate text-[11px] text-slate-400 tabular-nums">
                      {metaParts.join(' · ')}
                    </div>
                  </div>
                </button>

                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    disabled={originalIndex === 0}
                    onClick={() => onMoveTrack(originalIndex, originalIndex - 1)}
                    aria-label={`${track.name} parçasını yukarı taşı`}
                    className="hidden sm:flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-canvas hover:text-slate-200 disabled:opacity-25"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={originalIndex === tracks.length - 1}
                    onClick={() => onMoveTrack(originalIndex, originalIndex + 1)}
                    aria-label={`${track.name} parçasını aşağı taşı`}
                    className="hidden sm:flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-canvas hover:text-slate-200 disabled:opacity-25"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveTrack(originalIndex)}
                    aria-label={`${track.name} parçasını kaldır`}
                    className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-red-500/10 hover:text-red-300"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
