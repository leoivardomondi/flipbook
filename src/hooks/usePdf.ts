import { useState, useCallback } from 'react';
import * as pdfjs from 'pdfjs-dist';

// Import the worker directly from the package using Vite's ?url suffix
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';

// Set up the worker
pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

export interface PdfPage {
  dataUrl: string;
  width: number;
  height: number;
  text?: string;
  textBlocks?: PdfTextBlock[];
  ocr?: OcrTextBlock[];
  ocrSource?: string;
  ocrError?: string;
}

export interface PdfTextBlock {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fontName?: string;
  fontFamily?: string;
  fontSize?: number;
  source: 'pdf';
}

export interface OcrTextBlock {
  text: string;
  confidence: number | null;
  x: number;
  y: number;
  w: number;
  h: number;
  polygon?: { x: number; y: number }[];
  source?: string;
}

const PDF_RENDER_SCALE = 2;
const PDF_IMAGE_FORMAT = 'image/jpeg';
const PDF_IMAGE_QUALITY = 0.86;
const NVIDIA_OCR_BATCH_SIZE = 6;

let nvidiaOcrEnabledCache: boolean | null = null;

function clamp01(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(value, 0), 1);
}

function extractPdfTextBlocks(textContent: any, viewport: any): PdfTextBlock[] {
  return (textContent.items || [])
    .map((item: any) => {
      const text = typeof item?.str === 'string' ? item.str.trim() : '';
      if (!text) return null;
      const transform = pdfjs.Util.transform(viewport.transform, item.transform || [1, 0, 0, 1, 0, 0]);
      const fontHeight = Math.max(1, Math.hypot(transform[2], transform[3]) || Number(item.height) || 8);
      const style = item.fontName && textContent.styles ? textContent.styles[item.fontName] : null;
      const fontFamily = typeof style?.fontFamily === 'string' ? style.fontFamily : undefined;
      const width = Math.max(1, (Number(item.width) || text.length * fontHeight * 0.5) * viewport.scale);
      const x = transform[4];
      const y = transform[5] - fontHeight;
      return {
        text,
        x: clamp01(x / viewport.width),
        y: clamp01(y / viewport.height),
        w: clamp01(width / viewport.width),
        h: clamp01(fontHeight / viewport.height),
        fontName: item.fontName,
        fontFamily,
        fontSize: Math.round(fontHeight),
        source: 'pdf' as const
      };
    })
    .filter(Boolean);
}

async function isNvidiaOcrEnabled() {
  if (nvidiaOcrEnabledCache !== null) return nvidiaOcrEnabledCache;
  try {
    const res = await fetch('/api/ocr/nvidia/status');
    if (!res.ok) {
      nvidiaOcrEnabledCache = false;
      return false;
    }
    const data = await res.json();
    nvidiaOcrEnabledCache = Boolean(data.enabled);
    return nvidiaOcrEnabledCache;
  } catch {
    nvidiaOcrEnabledCache = false;
    return false;
  }
}

function mergePageText(existingText: string | undefined, ocrText: string | undefined) {
  const existing = (existingText || '').trim();
  const ocr = (ocrText || '').trim();
  if (!ocr) return existing;
  if (!existing) return ocr;
  return `${existing} ${ocr}`;
}

async function enrichPagesWithNvidiaOcr(
  pages: PdfPage[],
  onProgress?: (progress: number) => void
): Promise<PdfPage[]> {
  const enabled = await isNvidiaOcrEnabled();
  if (!enabled || pages.length === 0) return pages;

  const nextPages = pages.map((page) => ({ ...page }));
  const totalBatches = Math.ceil(pages.length / NVIDIA_OCR_BATCH_SIZE);

  for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
    const start = batchIndex * NVIDIA_OCR_BATCH_SIZE;
    const batch = nextPages.slice(start, start + NVIDIA_OCR_BATCH_SIZE);
    try {
      const res = await fetch('/api/ocr/nvidia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mergeLevel: 'word',
          pages: batch.map((page) => ({
            dataUrl: page.dataUrl,
            width: page.width,
            height: page.height
          }))
        })
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `NVIDIA OCR failed (${res.status})`);
      }

      const data = await res.json();
      const model = data.model || 'nvidia/nemotron-ocr-v1';
      for (const pageResult of data.pages || []) {
        const localIndex = Number(pageResult.index);
        const pageIndex = start + localIndex;
        if (!Number.isInteger(pageIndex) || !nextPages[pageIndex]) continue;
        const detections = Array.isArray(pageResult.detections) ? pageResult.detections : [];
        const ocrText = pageResult.text || detections.map((detection: OcrTextBlock) => detection.text).join(' ');
        nextPages[pageIndex] = {
          ...nextPages[pageIndex],
          text: mergePageText(nextPages[pageIndex].text, ocrText),
          ocr: detections,
          ocrSource: model
        };
      }
    } catch (err) {
      console.warn('NVIDIA OCR unavailable; continuing with PDF text extraction only.', err);
      nvidiaOcrEnabledCache = false;
      return nextPages.map((page) => ({
        ...page,
        ocrError: page.ocrError || 'NVIDIA OCR unavailable'
      }));
    } finally {
      if (onProgress) {
        const ocrProgress = Math.round(92 + ((batchIndex + 1) / totalBatches) * 8);
        onProgress(Math.min(100, ocrProgress));
      }
    }
  }

  return nextPages;
}

export function usePdf() {
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const loadPdf = useCallback(async (file: File) => {
    setLoading(true);
    setError(null);
    setProgress(0);
    setPages([]);

    try {
      console.log(`Loading PDF: ${file.name}, size: ${Math.round(file.size / 1024 / 1024)}MB`);
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
      const numPages = pdf.numPages;
      console.log(`PDF loaded: ${numPages} pages`);
      const loadedPages: PdfPage[] = [];

      for (let i = 1; i <= numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: PDF_RENDER_SCALE });
        
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', { alpha: true });
        if (!context) throw new Error('Could not create canvas context');

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        // Use high-quality image smoothing
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';

        await page.render({
          canvasContext: context,
          viewport: viewport,
          // @ts-ignore - Newer versions of pdfjs-dist might require canvas property
          canvas: canvas,
        }).promise;

        const textContent = await page.getTextContent();
        const textBlocks = extractPdfTextBlocks(textContent, viewport);
        const text = textContent.items
          .map((item: any) => ('str' in item ? item.str : ''))
          .join(' ');

        loadedPages.push({
          dataUrl: canvas.toDataURL(PDF_IMAGE_FORMAT, PDF_IMAGE_QUALITY),
          width: viewport.width,
          height: viewport.height,
          text,
          textBlocks,
        });

        setProgress(Math.round((i / numPages) * 90));
      }

      setProgress(92);
      const enrichedPages = await enrichPagesWithNvidiaOcr(loadedPages, setProgress);
      setPages(enrichedPages);
      setProgress(100);
    } catch (err) {
      console.error('Error loading PDF:', err);
      setError('Failed to load PDF. Please try another file.');
    } finally {
      setLoading(false);
    }
  }, []);

  const clearPages = useCallback(() => {
    setPages([]);
    setProgress(0);
    setError(null);
  }, []);

  return { loadPdf, clearPages, setPages, pages, loading, error, progress };
}
