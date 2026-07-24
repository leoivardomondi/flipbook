import {memo, type ReactNode} from 'react';

type ToolbarProps = {
  currentLabel: string;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onToggleGallery: () => void;
  onToggleSound: () => void;
  soundEnabled: boolean;
  onToggleFullscreen: () => void;
  isFullscreen: boolean;
  onExit: () => void;
};

function Toolbar({
  currentLabel,
  zoom,
  onZoomIn,
  onZoomOut,
  onFit,
  onToggleGallery,
  onToggleSound,
  soundEnabled,
  onToggleFullscreen,
  isFullscreen,
  onExit,
}: ToolbarProps) {
  return (
    <div className="toolbar-glass fixed left-1/2 top-6 z-40 flex w-[min(92vw,720px)] -translate-x-1/2 items-center justify-between rounded-full px-4 py-2">
      <div className="flex items-center gap-2">
        <button
          className="rounded-full border border-slate-700/70 px-3 py-1 text-sm text-slate-200 transition hover:border-amber-300/70 hover:text-white"
          onClick={onExit}
          data-swipe-ignore="true"
        >
          Library
        </button>
        <span className="mono text-xs text-slate-400">{currentLabel}</span>
      </div>
      <div className="flex items-center gap-2">
        <ToolbarButton label="Zoom out" onClick={onZoomOut}>
          <MinusIcon />
        </ToolbarButton>
        <span className="mono text-xs text-slate-300">{Math.round(zoom * 100)}%</span>
        <ToolbarButton label="Zoom in" onClick={onZoomIn}>
          <PlusIcon />
        </ToolbarButton>
        <ToolbarButton label="Fit to screen" onClick={onFit}>
          <FitIcon />
        </ToolbarButton>
        <ToolbarButton label="Gallery" onClick={onToggleGallery}>
          <GridIcon />
        </ToolbarButton>
        <ToolbarButton label="Fullscreen" onClick={onToggleFullscreen} active={isFullscreen}>
          <FullscreenIcon />
        </ToolbarButton>
        <ToolbarButton label="Sound" onClick={onToggleSound} active={soundEnabled}>
          <SoundIcon />
        </ToolbarButton>
      </div>
    </div>
  );
}

const ToolbarMemo = memo(Toolbar);
export default ToolbarMemo;

type ToolbarButtonProps = {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: ReactNode;
};

function ToolbarButton({label, onClick, active, children}: ToolbarButtonProps) {
  return (
    <button
      className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
        active
          ? 'border-amber-300/70 bg-amber-300/10 text-amber-200'
          : 'border-slate-700/70 text-slate-200 hover:border-amber-300/70 hover:text-white'
      }`}
      onClick={onClick}
      aria-label={label}
      data-swipe-ignore="true"
    >
      {children}
    </button>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M5 12h14" />
    </svg>
  );
}

function FitIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 9V4h5" />
      <path d="M15 4h5v5" />
      <path d="M20 15v5h-5" />
      <path d="M9 20H4v-5" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 4h6v6H4z" />
      <path d="M14 4h6v6h-6z" />
      <path d="M4 14h6v6H4z" />
      <path d="M14 14h6v6h-6z" />
    </svg>
  );
}

function FullscreenIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 9V4h5" />
      <path d="M20 9V4h-5" />
      <path d="M4 15v5h5" />
      <path d="M20 15v5h-5" />
    </svg>
  );
}

function SoundIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M11 5 6 9H3v6h3l5 4z" />
      <path d="M15 9a4 4 0 0 1 0 6" />
      <path d="M17.5 6a7 7 0 0 1 0 12" />
    </svg>
  );
}
