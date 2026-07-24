import {AnimatePresence, motion} from 'framer-motion';
import {useCallback, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import HTMLFlipBook from 'react-pageflip';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import {getDocument, GlobalWorkerOptions} from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.js?url';
import PdfPageCanvas from './PdfPageCanvas';
import ThumbGallery from './ThumbGallery';
import Toolbar from './Toolbar';
import {useFullscreen} from '../hooks/useFullscreen';
import {useResizeObserver} from '../hooks/useResizeObserver';
import {useSwipe} from '../hooks/useSwipe';

GlobalWorkerOptions.workerSrc = workerSrc;

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3.0;

const DEFAULT_PADDING = 24;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const toPageLabel = (pageIndex: number, totalPages: number) => {
  if (pageIndex === 0) return 'Cover';
  if (pageIndex === totalPages - 1) return 'Back Cover';
  return `Page ${pageIndex} / ${totalPages - 2}`;
};

type FlipbookViewerProps = {
  file: Blob;
  title: string;
  onExit: () => void;
};

type PageFlipHandle = {
  pageFlip: () => {
    flipNext: () => void;
    flipPrev: () => void;
    turnToPage: (page: number) => void;
  } | null;
};

export default function FlipbookViewer({file, title, onExit}: FlipbookViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bookRef = useRef<PageFlipHandle | null>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageSize, setPageSize] = useState({width: 0, height: 0});
  const [currentPage, setCurrentPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [fitMode, setFitMode] = useState<'width' | 'page'>('width');
  const [hasCustomFit, setHasCustomFit] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [flipDuration, setFlipDuration] = useState(900);
  const [isReady, setIsReady] = useState(false);

  const size = useResizeObserver(containerRef);
  const isMobile = size.width > 0 && size.width < 900;
  const {isFullscreen, toggleFullscreen} = useFullscreen(containerRef);
  const audioContextRef = useRef<AudioContext | null>(null);
  const skipSoundRef = useRef(true);

  useEffect(() => {
    if (hasCustomFit) return;
    setFitMode(isMobile ? 'page' : 'width');
  }, [hasCustomFit, isMobile]);

  useEffect(() => {
    let cancelled = false;
    let currentDoc: PDFDocumentProxy | null = null;
    let task: ReturnType<typeof getDocument> | null = null;

    setLoading(true);
    setProgress(0);
    setIsReady(false);
    setPdf(null);
    setPageCount(0);
    setPageSize({width: 0, height: 0});
    skipSoundRef.current = true;

    const load = async () => {
      const buffer = await file.arrayBuffer();
      task?.destroy();
      task = getDocument({data: buffer});
      task.onProgress = (evt) => {
        if (evt.total) {
          setProgress(evt.loaded / evt.total);
        }
      };

      const doc = await task.promise;
      if (cancelled) {
        await doc.destroy();
        return;
      }

      const firstPage = await doc.getPage(1);
      const viewport = firstPage.getViewport({scale: 1});
      firstPage.cleanup();

      currentDoc = doc;
      setPdf(doc);
      setPageCount(doc.numPages);
      setPageSize({width: viewport.width, height: viewport.height});
      setCurrentPage(0);
      setLoading(false);
      setIsReady(true);
    };

    load();

    return () => {
      cancelled = true;
      task?.destroy();
      currentDoc?.destroy();
    };
  }, [file]);

  useEffect(() => {
    document.title = `${title} · Flipbook`;
    const description = `Read ${title} in an immersive flipbook reader.`;

    const setMeta = (key: string, value: string, isProperty = false) => {
      const selector = isProperty ? `meta[property="${key}"]` : `meta[name="${key}"]`;
      let element = document.querySelector(selector) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement('meta');
        if (isProperty) {
          element.setAttribute('property', key);
        } else {
          element.setAttribute('name', key);
        }
        document.head.appendChild(element);
      }
      element.setAttribute('content', value);
    };

    setMeta('description', description);
    setMeta('og:title', `${title} · Flipbook`, true);
    setMeta('og:description', description, true);
  }, [title]);

  const layout = useMemo(() => {
    if (!pageSize.width || !pageSize.height || !size.width || !size.height) {
      return {pageWidth: 1, pageHeight: 1, scale: 1};
    }

    const spread = isMobile ? 1 : 2;
    const availableWidth = Math.max(1, size.width - DEFAULT_PADDING * 2);
    const availableHeight = Math.max(1, size.height - DEFAULT_PADDING * 2);

    const widthScale = (availableWidth / spread) / pageSize.width;
    const heightScale = availableHeight / pageSize.height;

    let fitScale = widthScale;
    if (fitMode === 'page') {
      fitScale = Math.min(widthScale, heightScale);
    } else if (pageSize.height * widthScale > availableHeight) {
      fitScale = heightScale;
    }

    const finalScale = clamp(fitScale * zoom, MIN_ZOOM * fitScale, MAX_ZOOM * fitScale);
    return {
      pageWidth: pageSize.width * finalScale,
      pageHeight: pageSize.height * finalScale,
      scale: finalScale,
    };
  }, [fitMode, isMobile, pageSize.height, pageSize.width, size.height, size.width, zoom]);

  const totalPages = pageCount + 2;
  const currentLabel = toPageLabel(currentPage, totalPages);

  const activePdfPages = useMemo(() => {
    const currentPdfIndex = currentPage - 1;
    const visible = new Set<number>();
    if (currentPdfIndex >= 0 && currentPdfIndex < pageCount) {
      visible.add(currentPdfIndex);
    }
    if (currentPdfIndex - 1 >= 0) {
      visible.add(currentPdfIndex - 1);
    }
    if (currentPdfIndex + 1 < pageCount) {
      visible.add(currentPdfIndex + 1);
    }
    return visible;
  }, [currentPage, pageCount]);

  const updateFlipDuration = useCallback((velocity: number) => {
    const clamped = clamp(velocity, 0.2, 1.6);
    const duration = Math.round(1100 - clamped * 500);
    setFlipDuration(duration);
  }, []);

  const flipNext = useCallback(() => {
    bookRef.current?.pageFlip()?.flipNext();
  }, []);

  const flipPrev = useCallback(() => {
    bookRef.current?.pageFlip()?.flipPrev();
  }, []);

  const triggerFlip = useCallback(
    (direction: 'next' | 'prev', velocity: number) => {
      updateFlipDuration(velocity);
      requestAnimationFrame(() => {
        if (direction === 'next') {
          flipNext();
        } else {
          flipPrev();
        }
      });
    },
    [flipNext, flipPrev, updateFlipDuration]
  );

  useSwipe(containerRef, {
    minDistance: 60,
    onSwipeLeft: (velocity) => triggerFlip('next', velocity),
    onSwipeRight: (velocity) => triggerFlip('prev', velocity),
    onTap: (x, y) => {
      if (galleryOpen) return;
      const element = containerRef.current;
      if (!element) return;
      const target = document.elementFromPoint(x, y) as HTMLElement | null;
      if (target?.closest('[data-swipe-ignore="true"]')) return;

      const rect = element.getBoundingClientRect();
      const localX = x - rect.left;
      const leftZone = rect.width * 0.3;
      const rightZone = rect.width * 0.7;
      if (localX <= leftZone) {
        flipPrev();
      } else if (localX >= rightZone) {
        flipNext();
      }
    },
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.key === 'ArrowRight') {
        flipNext();
      }
      if (event.key === 'ArrowLeft') {
        flipPrev();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flipNext, flipPrev]);

  const playFlipSound = useCallback(() => {
    if (!soundEnabled) return;
    if (skipSoundRef.current) {
      skipSoundRef.current = false;
      return;
    }

    const AudioContextImpl = window.AudioContext || (window as typeof window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioContextImpl) return;

    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContextImpl();
    }

    const context = audioContextRef.current;
    const duration = 0.12;
    const buffer = context.createBuffer(1, context.sampleRate * duration, context.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < buffer.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / buffer.length);
    }

    const source = context.createBufferSource();
    source.buffer = buffer;

    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 900;

    const gain = context.createGain();
    gain.gain.setValueAtTime(0.001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);

    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
  }, [soundEnabled]);

  const handleFlip = useCallback(
    (event: {data: number}) => {
      setCurrentPage(event.data);
      playFlipSound();
    },
    [playFlipSound]
  );

  const handleSelectPage = useCallback((pageNumber: number) => {
    setGalleryOpen(false);
    const targetIndex = pageNumber;
    bookRef.current?.pageFlip()?.turnToPage(targetIndex);
  }, []);

  const handleFit = useCallback(() => {
    setHasCustomFit(true);
    setZoom(1);
    setFitMode(isMobile ? 'page' : 'width');
  }, [isMobile]);

  const zoomIn = useCallback(() => {
    setHasCustomFit(true);
    setZoom((prev) => clamp(prev + 0.1, MIN_ZOOM, MAX_ZOOM));
  }, []);

  const zoomOut = useCallback(() => {
    setHasCustomFit(true);
    setZoom((prev) => clamp(prev - 0.1, MIN_ZOOM, MAX_ZOOM));
  }, []);

  const pages = useMemo(() => {
    if (!pdf) return [] as ReactNode[];

    const items: ReactNode[] = [];

    items.push(
      <div key="cover-front" className="flipbook-page flipbook-cover page-shadow flex h-full w-full flex-col justify-between p-8">
        <div>
          <p className="mono text-xs uppercase tracking-[0.3em] text-amber-200/80">Flipbook</p>
          <h2 className="mt-4 text-2xl font-semibold text-white sm:text-3xl">{title}</h2>
          <p className="mt-3 text-sm text-slate-300">
            Immersive reading experience with responsive gestures and high-fidelity rendering.
          </p>
        </div>
        <div className="text-sm text-slate-400">Tap or swipe to open</div>
      </div>
    );

    for (let index = 0; index < pageCount; index += 1) {
      const pdfIndex = index;
      const active = activePdfPages.has(pdfIndex);
      items.push(
        <div key={`page-${index + 1}`} className="flipbook-page flex h-full w-full flex-col justify-between bg-white">
          <div className="flex h-full w-full items-center justify-center">
            <PdfPageCanvas pdf={pdf} pageNumber={index + 1} scale={layout.scale} active={active} />
          </div>
          <div className="mono flex justify-between px-4 pb-3 text-xs text-slate-500">
            <span>{title}</span>
            <span>
              {index + 1} / {pageCount}
            </span>
          </div>
        </div>
      );
    }

    items.push(
      <div key="cover-back" className="flipbook-page flipbook-cover page-shadow flex h-full w-full flex-col justify-between p-8">
        <div>
          <p className="mono text-xs uppercase tracking-[0.3em] text-amber-200/80">The End</p>
          <h2 className="mt-4 text-2xl font-semibold text-white sm:text-3xl">Thanks for reading</h2>
          <p className="mt-3 text-sm text-slate-300">Jump back anytime using the gallery or keyboard controls.</p>
        </div>
        <div className="text-sm text-slate-400">Back cover</div>
      </div>
    );

    return items;
  }, [activePdfPages, layout.scale, pageCount, pdf, title]);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden" style={{touchAction: 'pan-y pinch-zoom'}}>
      <Toolbar
        currentLabel={currentLabel}
        zoom={zoom}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onFit={handleFit}
        onToggleGallery={() => setGalleryOpen(true)}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        soundEnabled={soundEnabled}
        onToggleFullscreen={toggleFullscreen}
        isFullscreen={isFullscreen}
        onExit={onExit}
      />

      <div className="pointer-events-none absolute left-0 top-0 z-30 flex h-full w-full items-center justify-between px-4">
        <button
          onClick={flipPrev}
          className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border border-slate-700/70 bg-slate-950/60 text-slate-200 transition hover:border-amber-300/80"
          aria-label="Previous page"
          data-swipe-ignore="true"
        >
          <ArrowIcon direction="left" />
        </button>
        <button
          onClick={flipNext}
          className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border border-slate-700/70 bg-slate-950/60 text-slate-200 transition hover:border-amber-300/80"
          aria-label="Next page"
          data-swipe-ignore="true"
        >
          <ArrowIcon direction="right" />
        </button>
      </div>

      <div className="absolute bottom-0 left-0 right-0 top-0 flex items-center justify-center">
        <AnimatePresence mode="wait">
          {loading && (
            <motion.div
              key="loader"
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              className="flex w-[min(90vw,420px)] flex-col items-center gap-4 rounded-2xl border border-slate-700/70 bg-slate-900/80 px-6 py-6 text-center"
              aria-live="polite"
            >
              <p className="text-sm text-slate-200">Rendering your flipbook</p>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-amber-300 transition-all"
                  style={{width: `${Math.round(progress * 100)}%`}}
                />
              </div>
              <p className="mono text-xs text-slate-400">{Math.round(progress * 100)}%</p>
            </motion.div>
          )}
        </AnimatePresence>

        {pdf && !loading && (
          <motion.div
            key="book"
            initial={{opacity: 0, scale: 0.96}}
            animate={{opacity: 1, scale: 1}}
            transition={{duration: 0.6, ease: [0.22, 1, 0.36, 1]}}
            className="relative"
          >
            <HTMLFlipBook
              width={Math.max(1, Math.floor(layout.pageWidth))}
              height={Math.max(1, Math.floor(layout.pageHeight))}
              size="stretch"
              minWidth={240}
              maxWidth={2000}
              minHeight={320}
              maxHeight={2200}
              drawShadow
              showCover
              flippingTime={flipDuration}
              maxShadowOpacity={0.5}
              mobileScrollSupport={false}
              useMouseEvents
              usePortrait={isMobile}
              swipeDistance={60}
              onFlip={handleFlip}
              ref={bookRef}
              className="transform-gpu"
            >
              {pages}
            </HTMLFlipBook>

            <div className="pointer-events-none absolute inset-0">
              <div className="absolute inset-0 rounded-lg border border-white/10" />
            </div>
          </motion.div>
        )}
      </div>

      <ThumbGallery
        open={galleryOpen}
        pdf={pdf}
        pageCount={pageCount}
        onClose={() => setGalleryOpen(false)}
        onSelectPage={handleSelectPage}
      />

      {!isReady && <div className="absolute inset-0 bg-slate-950/80" aria-hidden="true" />}
    </div>
  );
}

type ArrowIconProps = {direction: 'left' | 'right'};

function ArrowIcon({direction}: ArrowIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-5 w-5 ${direction === 'left' ? '' : 'rotate-180'}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="m15 6-6 6 6 6" />
    </svg>
  );
}
