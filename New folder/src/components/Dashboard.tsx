import {useMemo, useState, type ChangeEvent} from 'react';
import type {FlipbookMeta} from '../lib/storage';
import {formatBytes} from '../lib/storage';

type DashboardProps = {
  catalog: FlipbookMeta[];
  onUpload: (file: File) => void;
  onOpen: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
};

export default function Dashboard({catalog, onUpload, onOpen, onRename, onDelete}: DashboardProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const hasItems = catalog.length > 0;

  const grouped = useMemo(() => catalog, [catalog]);

  const handleUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    onUpload(file);
    event.target.value = '';
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="relative flex flex-1 flex-col items-center justify-center px-6 py-14">
        <div className="absolute inset-0 opacity-60">
          <div className="absolute left-1/2 top-12 h-56 w-56 -translate-x-1/2 rounded-full bg-amber-400/20 blur-[120px]" />
          <div className="absolute right-16 top-24 h-40 w-40 rounded-full bg-slate-400/20 blur-[110px]" />
        </div>
        <div className="relative z-10 w-full max-w-5xl">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div>
              <p className="mono text-xs uppercase tracking-[0.3em] text-amber-200/70">Flipbook Studio</p>
              <h1 className="mt-2 text-3xl font-semibold text-white sm:text-4xl">
                Curate premium PDF experiences
              </h1>
              <p className="mt-3 max-w-xl text-sm text-slate-300">
                Upload a PDF to transform it into a tactile, high-performance flipbook with realistic page physics and
                responsive controls.
              </p>
            </div>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-500/70 bg-slate-900/60 px-8 py-6 text-center text-sm text-slate-200 transition hover:border-amber-300/80">
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={handleUpload}
                data-swipe-ignore="true"
              />
              <span className="text-base font-medium">Upload PDF</span>
              <span className="text-xs text-slate-400">Drag and drop or browse</span>
            </label>
          </div>

          <div className="mt-10 rounded-2xl border border-slate-700/60 bg-slate-900/70 p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Your Library</h2>
              <span className="mono text-xs text-slate-400">{catalog.length} items</span>
            </div>

            {!hasItems ? (
              <div className="mt-6 rounded-xl border border-slate-700/60 bg-slate-950/40 p-8 text-center text-sm text-slate-400">
                Upload a PDF to get started. Your files are stored locally in your browser for fast access.
              </div>
            ) : (
              <div className="mt-6 grid gap-4">
                {grouped.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-700/60 bg-slate-950/40 px-4 py-3"
                  >
                    <div>
                      {editingId === item.id ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            value={draftTitle}
                            onChange={(event) => setDraftTitle(event.target.value)}
                            className="rounded-lg border border-slate-600/60 bg-slate-900/70 px-3 py-1 text-sm text-white"
                            data-swipe-ignore="true"
                          />
                          <button
                            onClick={() => {
                              const trimmed = draftTitle.trim();
                              if (trimmed.length > 0) {
                                onRename(item.id, trimmed);
                              }
                              setEditingId(null);
                              setDraftTitle('');
                            }}
                            className="rounded-lg border border-amber-300/70 px-3 py-1 text-xs text-amber-100"
                            data-swipe-ignore="true"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => {
                              setEditingId(null);
                              setDraftTitle('');
                            }}
                            className="rounded-lg border border-slate-700/70 px-3 py-1 text-xs text-slate-300"
                            data-swipe-ignore="true"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div>
                          <p className="text-base font-medium text-white">{item.title}</p>
                          <p className="mono text-xs text-slate-400">
                            {formatBytes(item.size)} · Updated {new Date(item.updatedAt).toLocaleDateString()}
                          </p>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => onOpen(item.id)}
                        className="rounded-full border border-amber-300/80 px-4 py-1 text-sm text-amber-100 transition hover:border-amber-200 hover:text-white"
                        data-swipe-ignore="true"
                      >
                        Open
                      </button>
                      <button
                        onClick={() => {
                          setEditingId(item.id);
                          setDraftTitle(item.title);
                        }}
                        className="rounded-full border border-slate-700/70 px-3 py-1 text-xs text-slate-300 transition hover:border-slate-500"
                        data-swipe-ignore="true"
                      >
                        Rename
                      </button>
                      <button
                        onClick={() => onDelete(item.id)}
                        className="rounded-full border border-slate-700/70 px-3 py-1 text-xs text-slate-300 transition hover:border-rose-400/70 hover:text-rose-200"
                        data-swipe-ignore="true"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <footer className="border-t border-slate-800/70 px-6 py-4 text-xs text-slate-400">
        Built for static hosting, shared hosting, and CDN deployments. No server required.
      </footer>
    </div>
  );
}
