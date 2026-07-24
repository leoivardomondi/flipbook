import {useEffect, useRef} from 'react';
import type {PDFDocumentProxy} from 'pdfjs-dist';

const EMPTY_CANVAS_SIZE = 2;

type PdfPageCanvasProps = {
  pdf: PDFDocumentProxy | null;
  pageNumber: number;
  scale: number;
  active: boolean;
};

type RenderTaskHandle = {
  cancel: () => void;
  promise: Promise<void>;
};

export default function PdfPageCanvas({pdf, pageNumber, scale, active}: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<RenderTaskHandle | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!active || !pdf) {
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
      canvas.width = EMPTY_CANVAS_SIZE;
      canvas.height = EMPTY_CANVAS_SIZE;
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let cancelled = false;

    const render = async () => {
      const page = await pdf.getPage(pageNumber);
      if (cancelled) return;

      const viewport = page.getViewport({scale});
      const outputScale = window.devicePixelRatio || 1;
      const context = canvas.getContext('2d', {alpha: false});

      if (!context) {
        page.cleanup();
        return;
      }

      canvas.width = Math.max(1, Math.floor(viewport.width * outputScale));
      canvas.height = Math.max(1, Math.floor(viewport.height * outputScale));
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;

      const renderContext = {
        canvasContext: context,
        viewport,
        transform: outputScale === 1 ? undefined : [outputScale, 0, 0, outputScale, 0, 0],
      };

      renderTaskRef.current = page.render(renderContext) as RenderTaskHandle;
      try {
        await renderTaskRef.current.promise;
      } catch {
        // Rendering can be cancelled during page changes.
      }

      page.cleanup();
    };

    render();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
    };
  }, [active, pageNumber, pdf, scale]);

  return <canvas ref={canvasRef} className="block" />;
}
