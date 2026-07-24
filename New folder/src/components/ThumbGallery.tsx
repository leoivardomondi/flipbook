import {useEffect, useMemo, useRef, useState} from 'react';
import type {PDFDocumentProxy} from 'pdfjs-dist';

const THUMB_SCALE = 0.2;

type ThumbGalleryProps = {
  open: boolean;
  pdf: PDFDocumentProxy | null;
  pageCount: number;
  onClose: () => void;
  onSelectPage: (pageIndex: number) => void;
};

export default function ThumbGallery({open, pdf, pageCount, onClose, onSelectPage}: ThumbGalleryProps) {
  const pages = useMemo(
    () => Array.from({length: pageCount}, (_, index) => index + 1),
    [pageCount]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80" data-swipe-ignore="true">
      <div className="relative h-[90vh] w-[90vw] max-w-5xl rounded-2xl border border-slate-700/60 bg-slate-900/90 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Jump to Page</h2>
          <button
            onClick={onClose}
            className="rounded-full border border-slate-700/70 px-3 py-1 text-sm text-slate-200 transition hover:border-slate-500 hover:text-white"
            data-swipe-ignore="true"
          >
            Close
          </button>
        </div>
        <div className="mt-4 h-[calc(90vh-120px)] overflow-y-auto pr-2">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {pages.map((pageNumber) => (
              <Thumbnail
                key={pageNumber}
                pageNumber={pageNumber}
                pdf={pdf}
                onSelect={() => onSelectPage(pageNumber)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

type ThumbnailProps = {
  pdf: PDFDocumentProxy | null;
  pageNumber: number;
  onSelect: () => void;
};

function Thumbnail({pdf, pageNumber, onSelect}: ThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      {rootMargin: '100px'}
    );

    observer.observe(canvas);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !pdf || !visible) return;

    let cancelled = false;

    const render = async () => {
      const page = await pdf.getPage(pageNumber);
      if (cancelled) return;

      const viewport = page.getViewport({scale: THUMB_SCALE});
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        page.cleanup();
        return;
      }

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      await page.render({canvasContext: ctx, viewport}).promise;
      page.cleanup();
    };

    render();

    return () => {
      cancelled = true;
    };
  }, [pageNumber, pdf, visible]);

  return (
    <button
      onClick={onSelect}
      className="group rounded-xl border border-slate-700/70 bg-slate-950/60 p-3 text-left transition hover:border-amber-300/70"
      data-swipe-ignore="true"
    >
      <div className="flex items-center justify-between">
        <span className="mono text-xs text-slate-400">Page {pageNumber}</span>
        <span className="text-xs text-amber-300 opacity-0 transition group-hover:opacity-100">Open</span>
      </div>
      <div className="mt-2 flex items-center justify-center rounded-lg bg-white/90 p-2">
        <canvas ref={canvasRef} className="block max-w-full" />
      </div>
    </button>
  );
}
