/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import HTMLFlipBook from 'react-pageflip';
import { usePdf } from './hooks/usePdf';
import { Upload, ChevronLeft, ChevronRight, Maximize2, Minimize2, ZoomIn, ZoomOut, FileText, X, LogOut, Plus, Link as LinkIcon, Trash2, ArrowLeft, Loader2, Users, Shield, BarChart, UserCircle, Instagram, MessageCircle, Mail, Search, Share2, Download, SlidersHorizontal, Volume2, VolumeX, Eye, EyeOff, CheckCircle2, AlertTriangle, Info, Bell, KeyRound, UserPlus, Type as TypeIcon, Settings2, MousePointer2, LayoutDashboard, Database, RefreshCw, Plug, Code2, Wrench, Undo2, Redo2, Sparkles, ArrowRightLeft, History, RotateCcw, Send } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './utils/cn';
import * as QRCode from 'qrcode';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
);

type ErrorBoundaryProps = {
  children: React.ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
  error: Error | null;
};

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare props: ErrorBoundaryProps;
  declare state: ErrorBoundaryState;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-transparent flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-red-100 rounded-3xl p-8 shadow-2xl text-center">
            <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <X className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Something went wrong</h2>
            <p className="text-slate-500 text-sm mb-6">
              {this.state.error?.message || "An unexpected error occurred."}
            </p>
            <button 
              onClick={() => window.location.reload()}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-slate-900/20"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const Page = React.forwardRef<HTMLDivElement, { children: React.ReactNode; number: number }>((props, ref) => {
  return (
    <div className="page bg-white shadow-xl overflow-hidden" ref={ref}>
      <div className="page-content h-full w-full relative">
        {props.children}
        <div className="absolute bottom-4 right-4 text-[10px] font-mono text-slate-400 select-none">
          {props.number}
        </div>
      </div>
    </div>
  );
});

Page.displayName = 'Page';

const ViewerLoadingShell = ({ onBack }: { onBack?: () => void }) => (
  <div className="min-h-screen bg-slate-50 text-slate-900">
    <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-4 sm:px-6">
      <div className="flex h-12 items-center justify-between">
        <div className="h-8 w-32 animate-pulse rounded-md bg-slate-200" />
        {onBack ? (
          <button onClick={onBack} className="text-xs font-semibold text-blue-600 hover:underline">
            Back to Dashboard
          </button>
        ) : (
          <div className="h-8 w-20 animate-pulse rounded-md bg-slate-200" />
        )}
      </div>
      <div className="flex flex-1 items-center justify-center py-6">
        <div className="w-full max-w-[88vw] sm:max-w-md md:max-w-lg">
          <div className="relative mx-auto aspect-[3/4] overflow-hidden rounded-lg bg-white shadow-2xl ring-1 ring-slate-200">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-100 to-transparent opacity-80 animate-[shimmer_1.15s_linear_infinite]" />
            <div className="absolute left-8 right-8 top-10 h-5 rounded bg-slate-100" />
            <div className="absolute left-8 right-16 top-24 h-3 rounded bg-slate-100" />
            <div className="absolute left-8 right-10 top-34 h-3 rounded bg-slate-100" />
            <div className="absolute inset-x-8 bottom-10 h-28 rounded bg-slate-100" />
          </div>
        </div>
      </div>
    </div>
  </div>
);

const BrandLogo = ({
  fallback = 'file',
  iconClassName = 'w-5 h-5'
}: {
  fallback?: 'file' | 'shield';
  iconClassName?: string;
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return fallback === 'shield' ? (
      <Shield className={cn(iconClassName, "text-slate-700")} />
    ) : (
      <FileText className={cn(iconClassName, "text-slate-700")} />
    );
  }

  return (
    <img
      src="/logo.png"
      alt="Logo"
      className="w-full h-full object-contain"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
};

const Footer = () => (
  <footer className="bg-white/80 backdrop-blur-xl border-t border-slate-200/70 py-12 px-6 mt-auto">
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8 mb-8">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden flex items-center justify-center">
              <BrandLogo />
            </div>
            <span className="text-lg font-bold tracking-tighter text-slate-900 uppercase">Seamless Qr Code</span>
          </div>
          <p className="text-sm text-slate-500">Copyright © 2026 Seamless Qr Code Generator.</p>
          <a 
            href="https://saasbrowser.com" 
            target="_blank" 
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#FF6321] text-white rounded-lg text-sm font-bold shadow-lg shadow-orange-600/20 hover:scale-105 transition-transform"
          >
            <Shield className="w-4 h-4" />
            <span>Listed on SaaS Browser</span>
          </a>
        </div>
        
        <div className="flex flex-col md:flex-row gap-8 md:gap-12">
          <div className="flex flex-wrap gap-6 text-sm font-medium text-slate-600">
            <a href="#" className="hover:text-blue-600 transition-colors">Blog</a>
            <a href="#" className="hover:text-blue-600 transition-colors">Affiliate</a>
            <a href="#" className="hover:text-blue-600 transition-colors">Contact</a>
            <a href="#" className="hover:text-blue-600 transition-colors">Terms and Conditions</a>
            <a href="#" className="flex items-center gap-2 hover:text-blue-600 transition-colors">
              <Shield className="w-4 h-4" />
              Listed on SaaS Browser
            </a>
          </div>
          
          <div className="flex items-center gap-4 text-slate-400">
            <a href="#" className="hover:text-slate-900 transition-colors"><Instagram className="w-5 h-5" /></a>
            <a href="#" className="hover:text-slate-900 transition-colors"><MessageCircle className="w-5 h-5" /></a>
            <a href="#" className="hover:text-slate-900 transition-colors"><Mail className="w-5 h-5" /></a>
          </div>
        </div>
      </div>
      
      <div className="pt-8 border-t border-slate-100">
        <p className="text-sm text-slate-400 font-medium">Software by FlowCode</p>
      </div>
    </div>
  </footer>
);

type View = 'setup' | 'auth' | 'dashboard' | 'creator' | 'viewer' | 'admin';
type FlipMode = 'flip' | 'slide' | 'scroll';
type ViewMode = 'auto' | 'single' | 'double';
type ThemeMode = 'light' | 'slate' | 'midnight' | 'paper';
type ToolbarPosition = 'top' | 'bottom';

type FlipbookSettings = {
  theme: ThemeMode;
  showControls: boolean;
  showToolbar: boolean;
  showLiveViewers: boolean;
  showModeSelect: boolean;
  showSearch: boolean;
  showShare: boolean;
  showSound: boolean;
  showZoom: boolean;
  showFullscreen: boolean;
  showNavigation: boolean;
  showPageSlider: boolean;
  showSideArrows: boolean;
  showMobileBottomNav: boolean;
  showLogo: boolean;
  watermarkText: string;
  flipMode: FlipMode;
  viewMode: ViewMode;
  toolbarPosition: ToolbarPosition;
  defaultZoom: number;
  backgroundImage: string;
  flippingTime: number;
  soundEnabled: boolean;
};

type OverlayType = 'link' | 'audio' | 'video';
type ToastType = 'success' | 'error' | 'info';
type ConfirmTone = 'default' | 'danger';
type UserRole = 'user' | 'admin' | 'superadmin';
type CreatorWorkspace = 'normal' | 'text';
type AdminSection = 'dashboard' | 'users' | 'flipbooks' | 'analytics' | 'settings' | 'integrations' | 'notifications' | 'resources';

type OverlayItem = {
  id: string;
  pageIndex: number;
  type: OverlayType;
  url: string;
  title?: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

type OverlayDraft = {
  pageIndex: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
};

type MenuTextEdit = {
  id: string;
  pageIndex: number;
  originalText: string;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  align: 'left' | 'center' | 'right';
  color: string;
  backgroundColor: string;
  fontWeight: number;
  fontFamily: string;
  fontSize?: number;
  detectedFontFamily?: string;
  detectedFontSize?: number;
  sourcePageWidth?: number;
  sourcePageHeight?: number;
  type: 'name' | 'price' | 'other';
  source?: string;
  matchConfidence?: number;
  matchReason?: string;
  matchMethod?: 'ocr-ai' | 'manual';
};

type TextCandidate = {
  id: string;
  pageIndex: number;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  confidence?: number | null;
  fontFamily?: string;
  fontName?: string;
  fontSize?: number;
  pageWidth?: number;
  pageHeight?: number;
  source?: string;
};

const MAX_TEXT_EDIT_HISTORY = 100;
const cloneMenuTextEdits = (edits: MenuTextEdit[]) => edits.map((edit) => ({ ...edit }));
const haveMenuTextEditsChanged = (a: MenuTextEdit[], b: MenuTextEdit[]) =>
  JSON.stringify(a) !== JSON.stringify(b);

type FontCatalogItem = {
  family: string;
  category?: string;
  source: 'system' | 'google' | 'uploaded';
};

type MenuTextFontOption = {
  value: string;
  label: string;
  css: string;
  source: 'system' | 'google' | 'uploaded';
  category?: string;
};

type AiTextFontMatch = {
  fontFamily: string;
  fontSize?: number;
  fontWeight: number;
  align: MenuTextEdit['align'];
  type: MenuTextEdit['type'];
  confidence: number;
  reason: string;
};

type TextEditResizeHandle = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

type TextEditResizeSession = {
  editId: string;
  handle: TextEditResizeHandle;
  startClientX: number;
  startClientY: number;
  pageWidth: number;
  pageHeight: number;
  startEdit: MenuTextEdit;
  startEdits: MenuTextEdit[];
};

type ToastItem = {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
};

type ConfirmState = {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  tone?: ConfirmTone;
  onConfirm: () => void | Promise<void>;
};

type AppUser = {
  id: number;
  email: string;
  name?: string;
  role?: UserRole;
  impersonated?: boolean;
  impersonatedByAdminId?: number | null;
  authSource?: string;
  ssoVerified?: boolean;
  localDev?: boolean;
  planId?: string | null;
  planName?: string | null;
  flipbooksLimit?: number | null;
  maxFlipbooks?: number | null;
  editPdfDirectly?: boolean;
  suspendedAt?: string | null;
};

const ADMIN_PRESENCE_WINDOW_SECONDS = 30 * 60;
const USER_ROLES: UserRole[] = ['user', 'admin', 'superadmin'];
const LOCAL_DEV_EMAIL = 'local-dev@flipbook.test';
const PDF_UPLOAD_LIMIT_BYTES = 50 * 1024 * 1024;
const BACKGROUND_UPLOAD_LIMIT_BYTES = 5 * 1024 * 1024;
const ILOVEPDF_COMPRESS_URL = 'https://www.ilovepdf.com/compress_pdf';
const LEGACY_DEFAULT_VIEWER_ZOOM = 1.3;
const DEFAULT_VIEWER_ZOOM = 1;
const DOUBLE_TAP_VIEWER_ZOOM = 2.1;
const PAGE_PRELOAD_RADIUS = 4;
const PAGE_DECODE_RADIUS = 3;
const DOUBLE_TAP_MAX_DELAY_MS = 280;
const DOUBLE_TAP_MAX_DISTANCE_PX = 34;
const SWIPE_NAVIGATION_THRESHOLD_PX = 50;
const SYSTEM_FONT_STACK = 'Arial, Helvetica, "Roboto", sans-serif';
const TEXT_EDIT_MIN_WIDTH = 0.015;
const TEXT_EDIT_MIN_HEIGHT = 0.008;
type ViewportSize = { width: number; height: number };
const EMPTY_VIEWPORT_SIZE: ViewportSize = { width: 0, height: 0 };
const DEFAULT_MENU_TEXT_FONT = 'Arial';
const MENU_TEXT_FONT_OPTIONS: MenuTextFontOption[] = [
  { value: 'Arial', label: 'Arial', css: 'Arial, Helvetica, sans-serif', source: 'system', category: 'sans-serif' },
  { value: 'Helvetica', label: 'Helvetica', css: 'Helvetica, Arial, sans-serif', source: 'system', category: 'sans-serif' },
  { value: 'Verdana', label: 'Verdana', css: 'Verdana, Geneva, sans-serif', source: 'system', category: 'sans-serif' },
  { value: 'Times New Roman', label: 'Times New Roman', css: '"Times New Roman", Times, serif', source: 'system', category: 'serif' },
  { value: 'Georgia', label: 'Georgia', css: 'Georgia, "Times New Roman", serif', source: 'system', category: 'serif' },
  { value: 'Courier New', label: 'Courier New', css: '"Courier New", Courier, monospace', source: 'system', category: 'monospace' },
  { value: 'Impact', label: 'Impact', css: 'Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif', source: 'system', category: 'display' }
];
const AI_FONT_PREFERENCES: Record<string, string[]> = {
  display: ['Bebas Neue', 'Oswald', 'Impact', 'Montserrat', 'Roboto Condensed', 'Arial'],
  serif: ['Georgia', 'Times New Roman', 'Playfair Display', 'Merriweather', 'Libre Baskerville'],
  monospace: ['Courier New', 'Roboto Mono', 'Source Code Pro'],
  'sans-serif': ['Helvetica', 'Arial', 'Inter', 'Roboto', 'Open Sans', 'Lato', 'Poppins', 'Montserrat']
};
const isAdminRole = (role?: string) => role === 'admin' || role === 'superadmin';
const formatRole = (role?: string) => role === 'superadmin' ? 'Superadmin' : role === 'admin' ? 'Admin' : 'User';
const getUserFlipbookLimit = (account?: AppUser | null) => {
  const rawLimit = account?.flipbooksLimit ?? account?.maxFlipbooks ?? null;
  if (rawLimit === null || rawLimit === undefined || String(rawLimit).trim() === '') return null;
  const parsed = Number(rawLimit);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.floor(parsed);
};
const canUserEditPdfDirectly = (account?: AppUser | null) =>
  Boolean(account?.impersonated) ||
  isAdminRole(account?.role) ||
  account?.editPdfDirectly === true ||
  Number(account?.editPdfDirectly) === 1;
const isLocalDevelopmentHost = () => {
  if (typeof window === 'undefined') return false;
  return ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
};
const normalizeLocalDevelopmentUser = (storedUser: AppUser): AppUser => {
  if (!isLocalDevelopmentHost()) return storedUser;
  if (storedUser.email?.toLowerCase() !== LOCAL_DEV_EMAIL) return storedUser;
  return {
    ...storedUser,
    role: 'superadmin',
    authSource: storedUser.authSource || 'local_dev',
    localDev: true,
    editPdfDirectly: storedUser.editPdfDirectly ?? true
  };
};
const formatDashboardDate = (value?: string | Date | null) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(date);
};
const adminChartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: {
    mode: 'index' as const,
    intersect: false
  },
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: 'rgba(15, 23, 42, 0.92)',
      titleColor: '#fff',
      bodyColor: '#e2e8f0',
      padding: 12,
      cornerRadius: 10,
      displayColors: false
    }
  },
  scales: {
    x: {
      grid: { display: false },
      border: { display: false },
      ticks: {
        color: '#64748b',
        maxRotation: 0,
        autoSkip: true,
        maxTicksLimit: 8,
        font: { family: SYSTEM_FONT_STACK, size: 11, weight: 500 as const }
      }
    },
    y: {
      beginAtZero: true,
      border: { display: false },
      grid: { color: 'rgba(148, 163, 184, 0.18)' },
      ticks: {
        color: '#64748b',
        precision: 0,
        font: { family: SYSTEM_FONT_STACK, size: 11, weight: 500 as const }
      }
    }
  }
};
const adminHorizontalChartOptions = {
  ...adminChartOptions,
  indexAxis: 'y' as const,
  scales: {
    x: adminChartOptions.scales.y,
    y: {
      ...adminChartOptions.scales.x,
      ticks: {
        ...adminChartOptions.scales.x.ticks,
        autoSkip: false
      }
    }
  }
};

const defaultSettings: FlipbookSettings = {
  theme: 'light',
  showControls: true,
  showToolbar: true,
  showLiveViewers: true,
  showModeSelect: false,
  showSearch: false,
  showShare: false,
  showSound: false,
  showZoom: true,
  showFullscreen: false,
  showNavigation: true,
  showPageSlider: false,
  showSideArrows: true,
  showMobileBottomNav: true,
  showLogo: true,
  watermarkText: '',
  flipMode: 'flip',
  viewMode: 'auto',
  toolbarPosition: 'top',
  defaultZoom: DEFAULT_VIEWER_ZOOM,
  backgroundImage: '',
  flippingTime: 1800,
  soundEnabled: true
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const normalizeFlipbookSettings = (settings?: Partial<FlipbookSettings> | null): FlipbookSettings => {
  const merged: FlipbookSettings = { ...defaultSettings, ...(settings || {}) };
  const configuredZoom = Number(settings?.defaultZoom);
  const hasConfiguredZoom =
    !!settings && Object.prototype.hasOwnProperty.call(settings, 'defaultZoom') && Number.isFinite(configuredZoom);

  merged.defaultZoom =
    !hasConfiguredZoom || Math.abs(configuredZoom - LEGACY_DEFAULT_VIEWER_ZOOM) < 0.001
      ? DEFAULT_VIEWER_ZOOM
      : clamp(configuredZoom, 0.5, 3);

  return merged;
};
const PRICE_PATTERN = /^(?:[$£€]|ksh|kes)?\s?\d{1,4}(?:[,.]\d{2,3})?$/i;

const getMenuTextFontOption = (fontFamily?: string) => {
  const normalized = (fontFamily || '').trim().toLowerCase();
  return MENU_TEXT_FONT_OPTIONS.find((option) =>
    option.value.toLowerCase() === normalized ||
    option.label.toLowerCase() === normalized ||
    option.css.toLowerCase() === normalized
  );
};

const normalizeMenuTextFontFamily = (fontFamily?: string) =>
  getMenuTextFontOption(fontFamily)?.value || (fontFamily || '').trim() || DEFAULT_MENU_TEXT_FONT;

const getMenuTextCssFontFamily = (fontFamily?: string) =>
  getMenuTextFontOption(fontFamily)?.css || `"${String(fontFamily || DEFAULT_MENU_TEXT_FONT).replace(/"/g, '')}", ${SYSTEM_FONT_STACK}`;

const loadedGoogleFontFamilies = new Set<string>();

const loadGoogleFontFamilies = (families: string[]) => {
  if (typeof document === 'undefined') return;
  const nextFamilies = families
    .map((family) => normalizeMenuTextFontFamily(family))
    .filter((family) => family && !getMenuTextFontOption(family) && !loadedGoogleFontFamilies.has(family));
  if (nextFamilies.length === 0) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${nextFamilies
    .map((family) => `family=${encodeURIComponent(family).replace(/%20/g, '+')}:wght@300;400;500;600;700;800;900`)
    .join('&')}&display=swap`;
  document.head.appendChild(link);
  nextFamilies.forEach((family) => loadedGoogleFontFamilies.add(family));
};

const loadAdobeFontsProject = (projectId?: string) => {
  if (typeof document === 'undefined') return;
  const cleanId = (projectId || '').trim();
  if (!/^[a-z0-9]+$/i.test(cleanId)) return;
  const id = `adobe-fonts-${cleanId}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://use.typekit.net/${cleanId}.css`;
  document.head.appendChild(link);
};

const inferMenuTextFontFamily = (detectedFontFamily?: string) => {
  const value = (detectedFontFamily || '').toLowerCase();
  if (value.includes('courier') || value.includes('mono')) return 'Courier New';
  if (value.includes('times')) return 'Times New Roman';
  if (value.includes('georgia')) return 'Georgia';
  if (value.includes('verdana')) return 'Verdana';
  if (value.includes('impact')) return 'Impact';
  if (value.includes('helvetica')) return 'Helvetica';
  return DEFAULT_MENU_TEXT_FONT;
};

const isGenericDetectedFont = (fontFamily?: string, fontName?: string) => {
  const family = (fontFamily || '').trim().toLowerCase();
  const name = (fontName || '').trim().toLowerCase();
  const genericFamily = !family ||
    family === 'serif' ||
    family === 'sans-serif' ||
    family === 'sans serif' ||
    family === 'monospace';
  return genericFamily || /^g_d\d+_f\d+$/.test(name);
};

const getDetectedFontCategory = (fontFamily?: string, fontName?: string, text = '', fontSize?: number) => {
  const value = `${fontFamily || ''} ${fontName || ''}`.toLowerCase();
  const cleanText = text.replace(/[^a-z0-9]/gi, '');
  const allCaps = cleanText.length >= 3 && cleanText === cleanText.toUpperCase();
  if (value.includes('mono') || value.includes('courier')) return 'monospace';
  if (value.includes('sans')) return Number(fontSize) >= 42 || (allCaps && cleanText.length <= 24) ? 'display' : 'sans-serif';
  if (value.includes('serif') || value.includes('times') || value.includes('georgia')) return 'serif';
  if (value.includes('impact') || value.includes('display') || Number(fontSize) >= 42) return 'display';
  return allCaps && cleanText.length <= 24 ? 'display' : 'sans-serif';
};

const findFontOption = (fonts: MenuTextFontOption[], family?: string) => {
  const normalized = (family || '').trim().toLowerCase();
  if (!normalized) return null;
  return fonts.find((font) =>
    font.value.toLowerCase() === normalized ||
    font.label.toLowerCase() === normalized
  ) || null;
};

const pickAiFontFamily = (candidate: TextCandidate, fonts: MenuTextFontOption[]) => {
  const detectedFamily = candidate.fontFamily || candidate.fontName;
  if (!isGenericDetectedFont(candidate.fontFamily, candidate.fontName)) {
    const exact = findFontOption(fonts, detectedFamily);
    if (exact) return exact.value;
    return normalizeMenuTextFontFamily(detectedFamily);
  }

  const category = getDetectedFontCategory(candidate.fontFamily, candidate.fontName, candidate.text, candidate.fontSize);
  const preferred = AI_FONT_PREFERENCES[category] || AI_FONT_PREFERENCES['sans-serif'];
  for (const family of preferred) {
    const match = findFontOption(fonts, family);
    if (match) return match.value;
  }

  const categoryMatch = fonts.find((font) => font.category?.toLowerCase() === category);
  return categoryMatch?.value || inferMenuTextFontFamily(detectedFamily);
};

const estimateTextFitUnits = (text: string, fontFamily: string, fontWeight: number) => {
  const family = fontFamily.toLowerCase();
  const base = family.includes('mono')
    ? 0.62
    : family.includes('times') || family.includes('georgia') || family.includes('serif')
    ? 0.5
    : family.includes('impact') || family.includes('condensed') || family.includes('oswald')
    ? 0.43
    : 0.52;
  const weightBoost = fontWeight >= 700 ? 1.05 : 1;
  return Array.from(text || '').reduce((sum, char) => {
    if (char === ' ') return sum + base * 0.45;
    if (/[1ilI.,'`]/.test(char)) return sum + base * 0.55;
    if (/[MW@#%]/.test(char)) return sum + base * 1.35;
    return sum + base;
  }, 0) * weightBoost;
};

const inferAiTextFontMatch = (
  candidate: TextCandidate,
  replacementText: string,
  fonts: MenuTextFontOption[]
): AiTextFontMatch => {
  const isPrice = PRICE_PATTERN.test(candidate.text);
  const detectedFontSize = Number(candidate.fontSize) > 0
    ? Number(candidate.fontSize)
    : candidate.pageHeight
    ? Math.round(candidate.h * candidate.pageHeight * 0.72)
    : undefined;
  const fontFamily = pickAiFontFamily(candidate, fonts);
  const category = getDetectedFontCategory(candidate.fontFamily, candidate.fontName, candidate.text, detectedFontSize);
  const cleanText = candidate.text.replace(/[^a-z0-9]/gi, '');
  const allCaps = cleanText.length >= 3 && cleanText === cleanText.toUpperCase();
  const fontWeight = isPrice || allCaps || category === 'display' ? 700 : 500;
  const originalUnits = estimateTextFitUnits(candidate.text, fontFamily, fontWeight);
  const replacementUnits = estimateTextFitUnits(replacementText || candidate.text, fontFamily, fontWeight);
  const replacementRatio = replacementUnits > originalUnits
    ? clamp(originalUnits / replacementUnits, 0.72, 1)
    : 1;
  const fitFontSize = detectedFontSize
    ? clamp(Math.round(detectedFontSize * replacementRatio), 4, 220)
    : undefined;
  const confidence = clamp(
    0.48 +
      (candidate.fontSize ? 0.18 : 0) +
      (candidate.fontFamily ? 0.12 : 0) +
      (candidate.fontName ? 0.08 : 0) +
      (isGenericDetectedFont(candidate.fontFamily, candidate.fontName) ? -0.08 : 0),
    0.35,
    0.94
  );

  return {
    fontFamily,
    fontSize: fitFontSize,
    fontWeight,
    align: isPrice ? 'right' : 'left',
    type: isPrice ? 'price' : 'name',
    confidence,
    reason: `${Math.round(confidence * 100)}% match from OCR ${category}, ${detectedFontSize ? `${Math.round(detectedFontSize)} px` : 'auto size'}${replacementRatio < 0.995 ? ', fitted to replacement length' : ''}`
  };
};

const formatDetectedFont = (edit: MenuTextEdit) =>
  edit.detectedFontFamily || edit.source || 'Not provided';

const formatDetectedFontSize = (fontSize?: number) =>
  Number.isFinite(Number(fontSize)) && Number(fontSize) > 0
    ? `${Math.round(Number(fontSize))} px`
    : 'Not detected';

const measureFitFontSize = (text: string, width: number, height: number) => {
  if (!width || !height) return 12;
  const cleanText = text || '';
  const byHeight = height * 0.72;
  const byWidth = (width * 0.92) / Math.max(1, cleanText.length * 0.52);
  return clamp(Math.floor(Math.min(byHeight, byWidth)), 6, 72);
};

const resolveTextEditFontSize = (edit: MenuTextEdit, width: number, height: number) => {
  const explicitFontSize = Number(edit.fontSize);
  if (Number.isFinite(explicitFontSize) && explicitFontSize > 0) {
    const sourcePageHeight = Number(edit.sourcePageHeight);
    if (sourcePageHeight > 0 && edit.h > 0 && height > 0) {
      const displayedPageHeight = height / edit.h;
      return clamp(Math.round(explicitFontSize * displayedPageHeight / sourcePageHeight), 6, 144);
    }
    return clamp(Math.round(explicitFontSize), 6, 144);
  }
  return measureFitFontSize(edit.text, width, height);
};

const FittedTextEdit: React.FC<{
  edit: MenuTextEdit;
  active?: boolean;
  onSelect?: () => void;
  onResizeStart?: (edit: MenuTextEdit, handle: TextEditResizeHandle, event: React.PointerEvent<HTMLElement>) => void;
}> = ({
  edit,
  active = false,
  onSelect,
  onResizeStart,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [fontSize, setFontSize] = useState(12);
  const resizeHandles: { handle: TextEditResizeHandle; className: string; cursor: string }[] = [
    { handle: 'nw', className: '-left-2 -top-2', cursor: 'nwse-resize' },
    { handle: 'n', className: 'left-1/2 -top-2 -translate-x-1/2', cursor: 'ns-resize' },
    { handle: 'ne', className: '-right-2 -top-2', cursor: 'nesw-resize' },
    { handle: 'e', className: '-right-2 top-1/2 -translate-y-1/2', cursor: 'ew-resize' },
    { handle: 'se', className: '-right-2 -bottom-2', cursor: 'nwse-resize' },
    { handle: 's', className: 'left-1/2 -bottom-2 -translate-x-1/2', cursor: 'ns-resize' },
    { handle: 'sw', className: '-left-2 -bottom-2', cursor: 'nesw-resize' },
    { handle: 'w', className: '-left-2 top-1/2 -translate-y-1/2', cursor: 'ew-resize' }
  ];

  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    const update = () => {
      const rect = target.getBoundingClientRect();
      setFontSize(resolveTextEditFontSize(edit, rect.width, rect.height));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(target);
    return () => observer.disconnect();
  }, [edit.text, edit.fontFamily, edit.fontSize, edit.sourcePageHeight, edit.w, edit.h]);

  return (
    <div
      ref={ref}
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onClick={(e) => {
        if (!onSelect) return;
        e.stopPropagation();
        onSelect();
      }}
      onPointerDown={(e) => {
        if (onSelect) e.stopPropagation();
      }}
      onKeyDown={(e) => {
        if (!onSelect) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        "absolute rounded-[2px]",
        active && "ring-2 ring-emerald-500 ring-offset-1 ring-offset-white"
      )}
      data-text-edit-box={edit.id}
      style={{
        left: `${edit.x * 100}%`,
        top: `${edit.y * 100}%`,
        width: `${edit.w * 100}%`,
        height: `${edit.h * 100}%`,
        backgroundColor: edit.backgroundColor || '#ffffff',
        color: edit.color || '#111827',
        cursor: onSelect ? 'pointer' : 'default',
        pointerEvents: onSelect ? 'auto' : 'none'
      }}
      title={edit.originalText ? `${edit.originalText} -> ${edit.text}` : edit.text}
    >
      <div className="absolute inset-0 overflow-hidden rounded-[2px]">
        <span
          className="absolute inset-x-[4%] top-1/2 -translate-y-1/2 block truncate leading-none"
          style={{
            fontSize,
            fontWeight: edit.fontWeight || 500,
            textAlign: edit.align || 'left',
            fontFamily: getMenuTextCssFontFamily(edit.fontFamily)
          }}
        >
          {edit.text}
        </span>
      </div>
      {active && onResizeStart && resizeHandles.map(({ handle, className, cursor }) => (
        <span
          key={handle}
          data-text-resize-handle={handle}
          aria-hidden="true"
          onPointerDown={(e) => onResizeStart(edit, handle, e)}
          className={cn(
            "absolute z-20 h-4 w-4 rounded-full border-2 border-white bg-emerald-500 shadow-md shadow-emerald-950/20",
            className
          )}
          style={{ cursor, touchAction: 'none' }}
        />
      ))}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}

function AppContent() {
  const [view, setView] = useState<View>(() => {
    if (typeof window !== 'undefined') {
      if (window.location.pathname.startsWith('/v/')) {
        return 'viewer';
      }
      const storedUser = window.localStorage.getItem('flipbook_user');
      if (storedUser) {
        return 'dashboard';
      }
    }
    return 'auth';
  });
  const [isConfigured, setIsConfigured] = useState<boolean | null>(null);
  const [setupData, setSetupData] = useState({ 
    host: 'localhost', 
    user: '', 
    password: '', 
    database: '',
    storagePath: '',
    ssoEnabled: false,
    ssoSwitchLinksEnabled: false,
    ssoWebsites: [],
    ssoWebsiteId: 'flipbook',
    biolinksUrl: '',
    biolinksApiKey: '',
    appApiKey: Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
  });
  const [setupLoading, setSetupLoading] = useState(false);
  const [setupError, setSetupError] = useState('');
  
  const [user, setUser] = useState<AppUser | null>(() => {
    if (typeof window === 'undefined') return null;
    const stored = window.localStorage.getItem('flipbook_user');
    if (!stored) return null;
    try {
      return normalizeLocalDevelopmentUser(JSON.parse(stored));
    } catch {
      return null;
    }
  });
  const [originalAdmin, setOriginalAdmin] = useState<AppUser | null>(() => {
    if (typeof window === 'undefined') return null;
    const stored = window.sessionStorage.getItem('flipbook_original_admin');
    if (!stored) return null;
    try {
      return JSON.parse(stored);
    } catch {
      return null;
    }
  });
  const [adminApiKey, setAdminApiKey] = useState<string | null>(null);
  const [adminStats, setAdminStats] = useState<{ totalUsers: number; totalFlipbooks: number; totalViews: number; totalPagesViewed: number; totalReplacements: number; totalTextEditSessions?: number } | null>(null);
  const [adminPresence, setAdminPresence] = useState<{ total: number; counts: Record<string, number>; windowSeconds?: number } | null>(null);
  const [allFlipbooks, setAllFlipbooks] = useState<any[]>([]);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [analyticsData, setAnalyticsData] = useState<{
    userGrowth: { date: string; count: number }[];
    flipbookViews: { date: string; views: number }[];
    replacements: { date: string; replacements: number }[];
    topFlipbooks: { name: string; views: number; replacements: number }[];
    textEditSessions?: { date: string; sessions: number }[];
    textEditPageStats?: { flipbookId: string; flipbookName: string; pageIndex: number; pageNumber: number; userId: number | null; userEmail: string; sessions: number; savedEdits: number; lastSavedAt: string }[];
  } | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notificationCount, setNotificationCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationFilter, setNotificationFilter] = useState<'all' | 'unread'>('all');
  const notificationDropdownRef = useRef<HTMLDivElement>(null);
  const [editingUserEmail, setEditingUserEmail] = useState<{ id: number; email: string } | null>(null);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [editingUserPlan, setEditingUserPlan] = useState<{ id: number; email: string; planName: string; currentLimit: number | null } | null>(null);
  const [planLimitInput, setPlanLimitInput] = useState('');
  const [planNameInput, setPlanNameInput] = useState('');
  const [applyToAllOnPlan, setApplyToAllOnPlan] = useState(false);
  const [savingUserPlan, setSavingUserPlan] = useState(false);
  const scrollPanStartRef = useRef<{ pointerX: number; pointerY: number; scrollLeft: number; scrollTop: number } | null>(null);
  const [adminConfig, setAdminConfig] = useState({
    ssoEnabled: false,
    ssoSwitchLinksEnabled: false,
    ssoWebsiteId: 'flipbook',
    biolinksUrl: '',
    biolinksApiKey: '',
    appApiKey: '',
    googleFontsEnabled: false,
    googleFontsApiKey: '',
    googleFontsApiKeySet: false,
    googleFontsApiKeyMasked: '',
    clearGoogleFontsApiKey: false,
    adobeFontsProjectId: '',
    nvidiaOcrEnabled: false,
    nvidiaOcrEndpoint: 'https://ai.api.nvidia.com/v1/cv/nvidia/nemotron-ocr-v1',
    nvidiaOcrModel: 'nvidia/nemotron-ocr-v1',
    nvidiaOcrApiKey: '',
    nvidiaOcrApiKeySet: false,
    nvidiaOcrApiKeyMasked: '',
    clearNvidiaOcrApiKey: false,
    maxVersionsPerFlipbook: 10,
    smtpEnabled: false,
    replacementEmailEnabled: true,
    smtpHost: '',
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: '',
    smtpPass: '',
    smtpPassSet: false,
    smtpPassMasked: '',
    clearSmtpPass: false,
    smtpFromName: 'Seamless Flipbook',
    smtpFromEmail: '',
    printSavingsCurrency: 'KES',
    printCopiesPerUpdate: 50,
    printCostPerCopy: 150
  });
  const [testEmailTarget, setTestEmailTarget] = useState('');
  const [testEmailLoading, setTestEmailLoading] = useState(false);
  const [versionHistoryTarget, setVersionHistoryTarget] = useState<any | null>(null);
  const [versionHistoryLoading, setVersionHistoryLoading] = useState(false);
  const [versionHistoryData, setVersionHistoryData] = useState<{
    flipbook?: { id: string; name: string; pageCount: number; replacementCount: number; updatedAt: string; thumbnailUrl: string };
    savingsSummary?: { accountTotalReplacements: number; estimatedCopiesAvoided: number; estimatedCostSaved: number; currency: string; copiesPerUpdate: number; costPerCopy: number };
    versions: Array<{
      id: number;
      versionNumber: number;
      name: string;
      pageCount: number;
      changeNote: string;
      createdAt: string;
      createdByEmail?: string | null;
      createdByName?: string | null;
      thumbnailUrl: string;
    }>;
  } | null>(null);
  const [restoringVersionId, setRestoringVersionId] = useState<number | null>(null);
  const [deletingVersionId, setDeletingVersionId] = useState<number | null>(null);
  const [adminSection, setAdminSection] = useState<AdminSection>('dashboard');
  const [fontCatalog, setFontCatalog] = useState<FontCatalogItem[]>([]);
  const [fontCatalogSource, setFontCatalogSource] = useState<'fallback' | 'google'>('fallback');
  const [fontCatalogLoading, setFontCatalogLoading] = useState(false);
  const [fontCatalogWarning, setFontCatalogWarning] = useState('');
  const [fontSearch, setFontSearch] = useState('');
  const [ssoTestStatus, setSsoTestStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [ssoTestMessage, setSsoTestMessage] = useState('');
  const [adminFlipbookSearch, setAdminFlipbookSearch] = useState('');
  const [adminFlipbookFilterBy, setAdminFlipbookFilterBy] = useState<'all' | 'name' | 'owner' | 'link'>('all');
  const [adminFlipbookOwnerFilter, setAdminFlipbookOwnerFilter] = useState('all');
  const [dashboardFlipbookSearch, setDashboardFlipbookSearch] = useState('');
  const [dashboardFlipbookFilterBy, setDashboardFlipbookFilterBy] = useState<'all' | 'name' | 'owner' | 'link'>('all');
  const [adminUserSearch, setAdminUserSearch] = useState('');
  const [ssoRedirectLoading, setSsoRedirectLoading] = useState(false);
  const [ssoRedirectError, setSsoRedirectError] = useState('');
  const ssoRedirectAttemptedRef = useRef(false);
  const [adminCreateOpen, setAdminCreateOpen] = useState(false);
  const [adminCreateLoading, setAdminCreateLoading] = useState(false);
  const [adminCreateForm, setAdminCreateForm] = useState<{ email: string; name: string; password: string; role: UserRole }>({
    email: '',
    name: '',
    password: '',
    role: 'user'
  });
  const [adminPasswordUser, setAdminPasswordUser] = useState<any | null>(null);
  const [adminPasswordValue, setAdminPasswordValue] = useState('');
  const [adminPasswordLoading, setAdminPasswordLoading] = useState(false);
  const [flipbooks, setFlipbooks] = useState<any[]>([]);
  const [currentFlipbook, setCurrentFlipbook] = useState<any>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [flipbookName, setFlipbookName] = useState('');
  const [creatorMode, setCreatorMode] = useState<'create' | 'edit'>('create');
  const [editingFlipbookId, setEditingFlipbookId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveProgressMessage, setSaveProgressMessage] = useState('');
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const [creatorSettings, setCreatorSettings] = useState<FlipbookSettings>(defaultSettings);
  const [creatorOverlays, setCreatorOverlays] = useState<OverlayItem[]>([]);
  const [overlayMode, setOverlayMode] = useState<'idle' | 'draw'>('idle');
  const [overlayType, setOverlayType] = useState<OverlayType>('link');
  const [overlayUrl, setOverlayUrl] = useState('');
  const [overlayTitle, setOverlayTitle] = useState('');
  const [overlayDraft, setOverlayDraft] = useState<OverlayDraft | null>(null);
  const [creatorTextEdits, setCreatorTextEdits] = useState<MenuTextEdit[]>([]);
  const [textEditUndoStack, setTextEditUndoStack] = useState<MenuTextEdit[][]>([]);
  const [textEditRedoStack, setTextEditRedoStack] = useState<MenuTextEdit[][]>([]);
  const [textEditMode, setTextEditMode] = useState(false);
  const [selectedTextEditId, setSelectedTextEditId] = useState<string | null>(null);
  const [creatorWorkspace, setCreatorWorkspace] = useState<CreatorWorkspace>('normal');

  const [viewerSettings, setViewerSettings] = useState<FlipbookSettings>(defaultSettings);
  const [pageInput, setPageInput] = useState('1');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [shareLink, setShareLink] = useState('');
  const [shareQr, setShareQr] = useState('');
  const [shareLoading, setShareLoading] = useState(false);

  const [statsOpen, setStatsOpen] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsData, setStatsData] = useState<{ viewCount: number; avgViewTimeMs: number; avgPagesViewed: number; completionRate: number } | null>(null);
  const [statsTarget, setStatsTarget] = useState<any>(null);
  const [liveViewers, setLiveViewers] = useState<number | null>(null);
  
  const { loadPdf, clearPages, setPages, pages, loading, error, progress } = usePdf();
  const [currentPage, setCurrentPage] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoom, setZoom] = useState(DEFAULT_VIEWER_ZOOM);
  const [creatorZoom, setCreatorZoom] = useState(1);
  const [viewerPan, setViewerPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isViewerPanning, setIsViewerPanning] = useState(false);
  const isViewerPanningRef = useRef(false);
  const viewerPanRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const panStartRef = useRef<{ pointerX: number; pointerY: number; panX: number; panY: number } | null>(null);
  const touchPanStartRef = useRef<{ pointerX: number; pointerY: number; panX: number; panY: number } | null>(null);
  const hasPannedRef = useRef(false);
  const viewerContentRef = useRef<HTMLDivElement>(null);
  const [transferTarget, setTransferTarget] = useState<any | null>(null);
  const [transferEmail, setTransferEmail] = useState('');
  const [transferLoading, setTransferLoading] = useState(false);
  const [viewerViewport, setViewerViewport] = useState<ViewportSize>(EMPTY_VIEWPORT_SIZE);
  const [creatorViewport, setCreatorViewport] = useState<ViewportSize>(EMPTY_VIEWPORT_SIZE);
  const flipBookRef = useRef<any>(null);
  const textEditsRef = useRef<MenuTextEdit[]>([]);
  const textEditResizeRef = useRef<TextEditResizeSession | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const creatorCanvasRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceFileInputRef = useRef<HTMLInputElement>(null);
  const backgroundInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const scrollPageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const scrollVisibilityRef = useRef<Map<number, number>>(new Map());
  const analyticsRef = useRef<{ sessionStart: number; pagesViewed: Set<number>; lastPage: number; lastSentAt: number; lastSentPages: number; viewCounted: boolean } | null>(null);
  const analyticsSentRef = useRef(false);
  const viewerSessionIdRef = useRef<string | null>(null);

  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const flipSoundTimerRef = useRef<number | null>(null);
  const [isPinching, setIsPinching] = useState(false);
  const isPinchingRef = useRef(false);
  const pinchStartRef = useRef<{ distance: number; zoom: number } | null>(null);
  const pinchReleaseTimerRef = useRef<number | null>(null);
  const [touchStartDist, setTouchStartDist] = useState<number | null>(null);
  const [touchStartZoom, setTouchStartZoom] = useState(1);
  const touchSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const suppressTouchEndRef = useRef(false);
  const canUndoTextEdit = textEditUndoStack.length > 0;
  const canRedoTextEdit = textEditRedoStack.length > 0;
  const replaceCreatorTextEdits = (edits: MenuTextEdit[]) => {
    const snapshot = cloneMenuTextEdits(edits);
    textEditsRef.current = snapshot;
    setCreatorTextEdits(snapshot);
  };
  const clearTextEditHistory = () => {
    setTextEditUndoStack([]);
    setTextEditRedoStack([]);
  };
  const resetCreatorTextEdits = () => {
    replaceCreatorTextEdits([]);
    clearTextEditHistory();
    setSelectedTextEditId(null);
  };
  const commitTextEditChange = (updater: (previous: MenuTextEdit[]) => MenuTextEdit[]) => {
    const previous = textEditsRef.current;
    const next = cloneMenuTextEdits(updater(cloneMenuTextEdits(previous)));
    if (!haveMenuTextEditsChanged(previous, next)) return false;
    setTextEditUndoStack((stack) => [
      ...stack.slice(-(MAX_TEXT_EDIT_HISTORY - 1)),
      cloneMenuTextEdits(previous)
    ]);
    setTextEditRedoStack([]);
    replaceCreatorTextEdits(next);
    return true;
  };
  const undoTextEditChange = () => {
    if (!canUndoTextEdit) return;
    const previous = textEditUndoStack[textEditUndoStack.length - 1];
    const current = cloneMenuTextEdits(textEditsRef.current);
    setTextEditUndoStack((stack) => stack.slice(0, -1));
    setTextEditRedoStack((stack) => [
      ...stack.slice(-(MAX_TEXT_EDIT_HISTORY - 1)),
      current
    ]);
    replaceCreatorTextEdits(previous);
    setSelectedTextEditId((selectedId) =>
      previous.some((edit) => edit.id === selectedId) ? selectedId : previous[0]?.id || null
    );
  };
  const redoTextEditChange = () => {
    if (!canRedoTextEdit) return;
    const next = textEditRedoStack[textEditRedoStack.length - 1];
    const current = cloneMenuTextEdits(textEditsRef.current);
    setTextEditRedoStack((stack) => stack.slice(0, -1));
    setTextEditUndoStack((stack) => [
      ...stack.slice(-(MAX_TEXT_EDIT_HISTORY - 1)),
      current
    ]);
    replaceCreatorTextEdits(next);
    setSelectedTextEditId((selectedId) =>
      next.some((edit) => edit.id === selectedId) ? selectedId : next[0]?.id || null
    );
  };
  const viewerPageCount = currentFlipbook?.pages?.length || 0;
  const [decodedViewerPages, setDecodedViewerPages] = useState<Set<string>>(new Set());
  const shouldLoadViewerPage = (index: number) =>
    Math.abs(index - currentPage) <= PAGE_PRELOAD_RADIUS ||
    index <= 1 ||
    index >= Math.max(0, viewerPageCount - 2);
  const getPreloadPageUrl = (page: any) => {
    if (!page?.dataUrl || typeof window === 'undefined') return page?.dataUrl || '';
    const targetWidth = Math.ceil(Math.min(1920, window.innerWidth * window.devicePixelRatio * 1.25));
    return page.dataUrl.includes('?')
      ? page.dataUrl.replace(/([?&])w=\d+/, `$1w=${targetWidth}`)
      : `${page.dataUrl}?w=${targetWidth}`;
  };
  const markViewerPageDecoded = (url: string) => {
    if (!url) return;
    setDecodedViewerPages((existing) => {
      if (existing.has(url)) return existing;
      const next = new Set(existing);
      next.add(url);
      return next;
    });
  };
  useEffect(() => {
    textEditsRef.current = creatorTextEdits;
  }, [creatorTextEdits]);
  useEffect(() => {
    if (!currentFlipbook?.pages?.length || view !== 'viewer') return;
    const targets = Array.from(
      { length: PAGE_DECODE_RADIUS * 2 + 1 },
      (_, offset) => currentPage - PAGE_DECODE_RADIUS + offset
    )
      .filter((index) => index >= 0 && index < currentFlipbook.pages.length);
    let cancelled = false;
    const preloads = targets.map((index) => {
      const img = new Image();
      img.decoding = 'async';
      const url = getPreloadPageUrl(currentFlipbook.pages[index]);
      img.src = url;
      const markDecoded = () => {
        if (cancelled) return;
        markViewerPageDecoded(url);
      };
      if (typeof img.decode === 'function') {
        img.decode().then(markDecoded).catch(markDecoded);
      } else {
        img.onload = markDecoded;
        img.onerror = markDecoded;
      }
      return img;
    });
    return () => {
      cancelled = true;
      preloads.forEach((img) => {
        img.onload = null;
        img.onerror = null;
        img.src = '';
      });
    };
  }, [currentFlipbook?.id, currentFlipbook?.pages, currentPage, view]);
  useEffect(() => {
    setDecodedViewerPages(new Set());
  }, [currentFlipbook?.id]);
  const resolvePortraitMode = (mode: ViewMode) => {
    if (mode === 'single') return true;
    if (mode === 'double') return false;
    if (typeof window === 'undefined') return true;
    const viewportWidth = window.innerWidth || 0;
    const viewportHeight = window.innerHeight || 0;
    const isPortraitViewport = viewportHeight >= viewportWidth;
    return isMobile || (isPortraitViewport && viewportWidth < 1100);
  };
  const creatorUsePortrait = resolvePortraitMode(creatorSettings.viewMode);
  const viewerUsePortrait = resolvePortraitMode(viewerSettings.viewMode);
  const getViewerDefaultZoom = () => clamp(Number(viewerSettings.defaultZoom) || DEFAULT_VIEWER_ZOOM, 0.5, 3);
  const PAGE_DRAG_ZOOM_THRESHOLD = 1.10;
  const isPageDragAllowedForZoom = (targetZoom: number) => {
    const defaultZoom = clamp(Number(viewerSettings.defaultZoom) || DEFAULT_VIEWER_ZOOM, 0.5, 3);
    const threshold = Math.max(PAGE_DRAG_ZOOM_THRESHOLD, defaultZoom * 1.10);
    return targetZoom > threshold + 0.001;
  };
  useEffect(() => {
    viewerPanRef.current = viewerPan;
  }, [viewerPan]);
  const clampPanForZoom = useCallback((pan: { x: number; y: number }, targetZoom: number) => {
    if (!isPageDragAllowedForZoom(targetZoom)) {
      return { x: 0, y: 0 };
    }
    const container = scrollContainerRef.current;
    const containerW = container ? container.clientWidth : window.innerWidth;
    const containerH = container ? container.clientHeight : window.innerHeight;

    let contentW = 0;
    let contentH = 0;
    if (viewerContentRef.current) {
      contentW = viewerContentRef.current.offsetWidth;
      contentH = viewerContentRef.current.offsetHeight;
    }
    if (!contentW || !contentH) {
      contentW = containerW * 0.85;
      contentH = containerH * 0.85;
    }

    const scaledW = contentW * targetZoom;
    const scaledH = contentH * targetZoom;
    const margin = 80;

    const maxPanX = scaledW > containerW ? (scaledW - containerW) / 2 + margin : 40;
    const maxPanY = scaledH > containerH ? (scaledH - containerH) / 2 + margin : 40;

    return {
      x: clamp(pan.x, -maxPanX, maxPanX),
      y: clamp(pan.y, -maxPanY, maxPanY)
    };
  }, [viewerSettings.defaultZoom]);
  const getPageRatio = (page: any) => {
    const width = Number(page?.width) || 600;
    const height = Number(page?.height) || 850;
    return clamp(width / height, 0.45, 2.2);
  };
  const getBookDimensions = (page: any) => {
    const ratio = getPageRatio(page);
    const height = 850;
    return {
      width: Math.round(height * ratio),
      height
    };
  };
  const getResponsivePageDimensions = (
    page: any,
    usePortrait: boolean,
    viewport: ViewportSize,
    options?: {
      horizontalMargin?: number;
      verticalMargin?: number;
      minPageWidth?: number;
      maxPageWidth?: number;
      minPageHeight?: number;
      maxPageHeight?: number;
    }
  ) => {
    const fallback = getBookDimensions(page);
    const ratio = getPageRatio(page);
    const pageCount = usePortrait ? 1 : 2;
    const rawWidth = Number(viewport.width) || fallback.width * pageCount;
    const rawHeight = Number(viewport.height) || fallback.height;
    const horizontalMargin = options?.horizontalMargin ?? 24;
    const verticalMargin = options?.verticalMargin ?? 24;
    const availableWidth = Math.max(240, rawWidth - horizontalMargin);
    const availableHeight = Math.max(280, rawHeight - verticalMargin);
    const maxPageWidth = options?.maxPageWidth ?? 1400;
    const maxPageHeight = options?.maxPageHeight ?? 1800;
    const minPageWidth = options?.minPageWidth ?? 240;
    const minPageHeight = options?.minPageHeight ?? 320;

    let pageHeight = Math.min(availableHeight, availableWidth / (ratio * pageCount));
    pageHeight = clamp(pageHeight, minPageHeight, maxPageHeight);
    let pageWidth = pageHeight * ratio;

    if (pageWidth * pageCount > availableWidth) {
      pageWidth = availableWidth / pageCount;
      pageHeight = pageWidth / ratio;
    }

    pageWidth = clamp(pageWidth, minPageWidth, maxPageWidth);
    pageHeight = clamp(pageHeight, minPageHeight, maxPageHeight);

    return {
      pageWidth: Math.round(pageWidth),
      pageHeight: Math.round(pageHeight),
      spreadWidth: Math.round(pageWidth * pageCount),
      spreadHeight: Math.round(pageHeight)
    };
  };
  const isSuperAdmin = user?.role === 'superadmin';
  const isLocalHost =
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);

  const getFlipbookShareLink = (flipbookId: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/v/${flipbookId}`;
  };

  const extractFlipbookIdFromLink = (rawValue: string): string | null => {
    const trimmed = rawValue.trim();
    if (!trimmed) return null;

    const normalizeCandidate = (value: string) => value.trim().replace(/^\/+|\/+$/g, '');

    try {
      const withProtocol = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
        ? trimmed
        : trimmed.includes('.') && trimmed.includes('/v/')
        ? `https://${trimmed}`
        : null;
      if (withProtocol) {
        const parsed = new URL(withProtocol);
        const segments = parsed.pathname.split('/').filter(Boolean);
        if (segments.length === 2 && segments[0].toLowerCase() === 'v') {
          return decodeURIComponent(segments[1]);
        }
        return null;
      }
    } catch {
      // Fall through to path matching
    }

    const withoutQueryOrHash = trimmed.split(/[?#]/)[0];
    const normalizedPath = normalizeCandidate(withoutQueryOrHash);
    const pathSegments = normalizedPath.split('/').filter(Boolean);
    if (pathSegments.length === 2 && pathSegments[0].toLowerCase() === 'v') {
      try {
        return decodeURIComponent(pathSegments[1]);
      } catch {
        return pathSegments[1];
      }
    }

    return null;
  };

  const matchesFlipbookExactLink = (flipbook: any, rawQuery: string): boolean => {
    const trimmed = rawQuery.trim();
    if (!trimmed || !flipbook?.id) return false;
    const flipbookId = String(flipbook.id).trim().toLowerCase();
    const normalizedQuery = trimmed.replace(/\/+$/, '').toLowerCase();

    const fullLink = getFlipbookShareLink(flipbook.id).replace(/\/+$/, '').toLowerCase();
    if (normalizedQuery === fullLink) return true;

    if (normalizedQuery === `/v/${flipbookId}` || normalizedQuery === `v/${flipbookId}`) return true;

    const extractedId = extractFlipbookIdFromLink(trimmed);
    if (extractedId && extractedId.toLowerCase() === flipbookId) return true;

    if (normalizedQuery === flipbookId) return true;

    return false;
  };

  const adminFlipbookOwners = useMemo(() => {
    const ownersMap = new Map<string, { id: string; name: string; email: string; label: string }>();
    allFlipbooks.forEach((fb) => {
      const ownerKey = String(fb.owner_id ?? fb.owner_email ?? '').trim();
      if (!ownerKey || ownersMap.has(ownerKey)) return;
      const ownerName = (fb.owner_name || '').trim();
      const ownerEmail = (fb.owner_email || '').trim();
      const label = ownerName && ownerEmail
        ? `${ownerName} (${ownerEmail})`
        : ownerName || ownerEmail || `User #${ownerKey}`;
      ownersMap.set(ownerKey, {
        id: ownerKey,
        name: ownerName,
        email: ownerEmail,
        label
      });
    });
    return Array.from(ownersMap.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [allFlipbooks]);

  const filteredAdminFlipbooks = useMemo(() => {
    const rawQuery = adminFlipbookSearch.trim();
    const query = rawQuery.toLowerCase();

    return allFlipbooks.filter((flipbook) => {
      if (adminFlipbookOwnerFilter !== 'all') {
        const ownerKey = String(flipbook.owner_id ?? flipbook.owner_email ?? '').trim();
        if (ownerKey !== adminFlipbookOwnerFilter) return false;
      }

      if (!query) return true;

      const nameMatches = (flipbook.name || '').toLowerCase().includes(query);
      const ownerNameMatches = (flipbook.owner_name || '').toLowerCase().includes(query);
      const ownerEmailMatches = (flipbook.owner_email || '').toLowerCase().includes(query);
      const exactLinkMatches = matchesFlipbookExactLink(flipbook, rawQuery);

      if (adminFlipbookFilterBy === 'name') return nameMatches;
      if (adminFlipbookFilterBy === 'owner') return ownerNameMatches || ownerEmailMatches;
      if (adminFlipbookFilterBy === 'link') return exactLinkMatches;

      return nameMatches || ownerNameMatches || ownerEmailMatches || exactLinkMatches;
    });
  }, [adminFlipbookSearch, adminFlipbookFilterBy, adminFlipbookOwnerFilter, allFlipbooks]);

  const filteredDashboardFlipbooks = useMemo(() => {
    const rawQuery = dashboardFlipbookSearch.trim();
    const query = rawQuery.toLowerCase();
    if (!query) return flipbooks;

    return flipbooks.filter((flipbook) => {
      const nameMatches = (flipbook.name || '').toLowerCase().includes(query);
      const ownerName = (flipbook.owner_name || user?.name || '').toLowerCase();
      const ownerEmail = (flipbook.owner_email || user?.email || '').toLowerCase();
      const ownerMatches = ownerName.includes(query) || ownerEmail.includes(query);
      const exactLinkMatches = matchesFlipbookExactLink(flipbook, rawQuery);

      if (dashboardFlipbookFilterBy === 'name') return nameMatches;
      if (dashboardFlipbookFilterBy === 'owner') return ownerMatches;
      if (dashboardFlipbookFilterBy === 'link') return exactLinkMatches;

      return nameMatches || ownerMatches || exactLinkMatches;
    });
  }, [dashboardFlipbookSearch, dashboardFlipbookFilterBy, flipbooks, user?.name, user?.email]);

  const filteredAdminUsers = useMemo(() => {
    const query = adminUserSearch.trim().toLowerCase();
    if (!query) return adminUsers;
    return adminUsers.filter((adminUser) =>
      (adminUser.name || '').toLowerCase().includes(query) ||
      (adminUser.email || '').toLowerCase().includes(query) ||
      (adminUser.role || '').toLowerCase().includes(query) ||
      (adminUser.suspended_at ? 'suspended' : 'active').includes(query)
    );
  }, [adminUserSearch, adminUsers]);
  const availableMenuFonts = useMemo<MenuTextFontOption[]>(() => {
    const map = new Map<string, MenuTextFontOption>();
    MENU_TEXT_FONT_OPTIONS.forEach((option) => map.set(option.value.toLowerCase(), option));
    fontCatalog.forEach((font) => {
      const family = normalizeMenuTextFontFamily(font.family);
      const key = family.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          value: family,
          label: family,
          css: getMenuTextCssFontFamily(family),
          source: font.source,
          category: font.category
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => {
      if (a.source === 'system' && b.source !== 'system') return -1;
      if (a.source !== 'system' && b.source === 'system') return 1;
      return a.label.localeCompare(b.label);
    });
  }, [fontCatalog]);
  const filteredMenuFonts = useMemo(() => {
    const query = fontSearch.trim().toLowerCase();
    const selectedValue = selectedTextEditId
      ? creatorTextEdits.find((edit) => edit.id === selectedTextEditId)?.fontFamily
      : null;
    const results = query
      ? availableMenuFonts.filter((font) =>
          font.label.toLowerCase().includes(query) ||
          font.category?.toLowerCase().includes(query) ||
          font.source.toLowerCase().includes(query)
        )
      : availableMenuFonts;
    const limited = results.slice(0, 160);
    if (selectedValue && !limited.some((font) => font.value === selectedValue)) {
      limited.unshift({
        value: selectedValue,
        label: selectedValue,
        css: getMenuTextCssFontFamily(selectedValue),
        source: 'google'
      });
    }
    return limited;
  }, [availableMenuFonts, creatorTextEdits, fontSearch, selectedTextEditId]);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  const pushToast = (toast: Omit<ToastItem, 'id'>) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, ...toast }].slice(-5));
    setTimeout(() => dismissToast(id), 4500);
  };

  const notify = (type: ToastType, message: string, title?: string) => {
    pushToast({ type, message, title });
  };

  const promptPdfCompression = (file: File) => {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    openConfirm({
      title: 'PDF too large',
      message: `${file.name} is ${sizeMb} MB. The maximum supported PDF size is 50 MB. Compress it first, then upload it here again.`,
      confirmText: 'Open iLovePDF',
      cancelText: 'Cancel',
      onConfirm: () => {
        window.open(ILOVEPDF_COMPRESS_URL, '_blank', 'noopener,noreferrer');
      }
    });
  };

  const validatePdfFile = (file: File | null | undefined) => {
    if (!file) return false;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      notify('error', 'Only PDF files are supported.');
      return false;
    }
    if (file.size > PDF_UPLOAD_LIMIT_BYTES) {
      promptPdfCompression(file);
      return false;
    }
    return true;
  };

  const handleBackgroundUpload = (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('error', 'Please upload a background image file.');
      return;
    }
    if (file.size > BACKGROUND_UPLOAD_LIMIT_BYTES) {
      notify('error', 'Background image must be 5 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        notify('error', 'Could not read that background image.');
        return;
      }
      setCreatorSettings((prev) => ({ ...prev, backgroundImage: result }));
      notify('success', 'Background photo added.');
    };
    reader.onerror = () => notify('error', 'Could not read that background image.');
    reader.readAsDataURL(file);
  };

  const getViewerSessionId = () => {
    if (viewerSessionIdRef.current) return viewerSessionIdRef.current;
    try {
      const key = 'flipbook_viewer_session_id';
      let id = window.sessionStorage.getItem(key);
      if (!id) {
        id = (typeof crypto !== 'undefined' && 'randomUUID' in crypto)
          ? crypto.randomUUID()
          : Math.random().toString(36).substring(2, 10);
        window.sessionStorage.setItem(key, id);
      }
      viewerSessionIdRef.current = id;
      return id;
    } catch {
      const fallback = Math.random().toString(36).substring(2, 10);
      viewerSessionIdRef.current = fallback;
      return fallback;
    }
  };

  const ToastViewport = () => {
    if (toasts.length === 0) return null;
    return (
      <div
        className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 w-[320px] max-w-[90vw]"
        aria-live="polite"
        aria-atomic="true"
      >
        {toasts.map((toast) => {
          const Icon = toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? AlertTriangle : Info;
          const tone =
            toast.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
              : toast.type === 'error'
                ? 'bg-rose-50 text-rose-700 border-rose-100'
                : 'bg-sky-50 text-sky-700 border-sky-100';

          return (
            <div
              key={toast.id}
              className="flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-white/95 shadow-lg backdrop-blur-xl p-3"
            >
              <div className={cn("h-8 w-8 rounded-xl border flex items-center justify-center", tone)}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1">
                {toast.title && (
                  <p className="text-xs font-semibold text-slate-900">{toast.title}</p>
                )}
                <p className="text-xs text-slate-600">{toast.message}</p>
              </div>
              <button
                onClick={() => dismissToast(toast.id)}
                className="text-slate-400 hover:text-slate-700 transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  const openConfirm = (config: ConfirmState) => {
    setConfirmState({
      title: config.title,
      message: config.message,
      confirmText: config.confirmText || 'Confirm',
      cancelText: config.cancelText || 'Cancel',
      tone: config.tone || 'default',
      onConfirm: config.onConfirm
    });
  };

  const closeConfirm = () => setConfirmState(null);

  const handleConfirm = async () => {
    const action = confirmState?.onConfirm;
    closeConfirm();
    if (action) {
      await action();
    }
  };

  const renderConfirmModal = () => {
    if (!confirmState) return null;
    const isDanger = confirmState.tone === 'danger';
    return (
      <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-[10000] animate-in fade-in duration-150">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-5 shadow-2xl animate-in zoom-in-95 duration-150">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "h-10 w-10 rounded-xl border flex items-center justify-center",
                isDanger ? "bg-rose-50 text-rose-600 border-rose-100" : "bg-sky-50 text-sky-600 border-sky-100"
              )}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-slate-900">
                {confirmState.title || "Please confirm"}
              </h3>
              <p className="text-xs text-slate-600 mt-1">{confirmState.message}</p>
            </div>
            <button
              onClick={closeConfirm}
              className="text-slate-400 hover:text-slate-700 transition-colors"
              aria-label="Close confirmation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center justify-end gap-2 mt-5">
            <button
              onClick={closeConfirm}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              {confirmState.cancelText}
            </button>
            <button
              onClick={handleConfirm}
              className={cn(
                "px-3 py-2 text-xs font-semibold rounded-lg text-white",
                isDanger ? "bg-rose-600 hover:bg-rose-500" : "bg-slate-900 hover:bg-slate-800"
              )}
            >
              {confirmState.confirmText}
            </button>
          </div>
        </div>
      </div>
    );
  };

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (view !== 'viewer') return;
    const element = scrollContainerRef.current;
    if (!element) return;
    let frameId = 0;
    const measure = () => {
      window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        const next = {
          width: Math.round(element.clientWidth),
          height: Math.round(element.clientHeight)
        };
        setViewerViewport((previous) =>
          previous.width === next.width && previous.height === next.height ? previous : next
        );
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [view, currentFlipbook?.id, viewerSettings.flipMode]);

  useEffect(() => {
    if (view !== 'creator' || pages.length === 0) return;
    const element = creatorCanvasRef.current;
    if (!element) return;
    let frameId = 0;
    const measure = () => {
      window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        const next = {
          width: Math.round(element.clientWidth),
          height: Math.round(element.clientHeight)
        };
        setCreatorViewport((previous) =>
          previous.width === next.width && previous.height === next.height ? previous : next
        );
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [view, pages.length, creatorWorkspace]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (user) {
      window.localStorage.setItem('flipbook_user', JSON.stringify(user));
    } else {
      window.localStorage.removeItem('flipbook_user');
    }
  }, [user]);

  useEffect(() => {
    if (canUserEditPdfDirectly(user) || creatorWorkspace !== 'text') return;
    setCreatorWorkspace('normal');
    setTextEditMode(false);
    setSelectedTextEditId(null);
  }, [user, creatorWorkspace]);

  useEffect(() => {
    const baseTitle = 'FLIPBOOK | Seamless QR Code PDF Flipbook';
    if (view === 'viewer' && currentFlipbook) {
      document.title = `${currentFlipbook.name} | ${baseTitle}`;
    } else if (view === 'creator') {
      const name = flipbookName || 'New Flipbook';
      document.title = `${creatorMode === 'edit' ? 'Editing' : 'Creating'}: ${name} | ${baseTitle}`;
    } else if (view === 'dashboard') {
      document.title = `Dashboard | ${baseTitle}`;
    } else if (view === 'admin') {
      document.title = `Admin Panel | ${baseTitle}`;
    } else if (view === 'setup') {
      document.title = `Setup | ${baseTitle}`;
    } else if (view === 'auth') {
      document.title = `SSO Login | ${baseTitle}`;
    } else {
      document.title = baseTitle;
    }
  }, [view, currentFlipbook, flipbookName, creatorMode]);

  // Check for setup status, shared link, and SSO redirect on load
  useEffect(() => {
    const checkSetup = async () => {
      try {
        const res = await fetch('/api/setup/status');
        const data = await res.json();
        setIsConfigured(data.configured);
        if (!data.configured) {
          setView('setup');
        }
      } catch (e) {
        console.error("Failed to check setup status", e);
      }
    };
    
    checkSetup();

    // Handle Seamless QR Code SSO redirect
    const urlParams = new URLSearchParams(window.location.search);
    const ssoParam = urlParams.get('sso');
    
    if (ssoParam) {
      handleSSOLogin(ssoParam);
    }

    const path = window.location.pathname;
    if (path.startsWith('/v/')) {
      const id = path.split('/v/')[1];
      loadSharedFlipbook(id);
    }
  }, []);

  const handleSSOLogin = async (token: string) => {
    try {
      const res = await fetch('/api/auth/sso', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
        setView('dashboard');
        // Clean up URL
        window.history.replaceState({}, document.title, window.location.pathname);
      } else {
        const errText = await res.text();
        console.error("[SSO] Login verification failed:", res.status, errText);
        notify('error', "SSO login failed verification.");
      }
    } catch (e) {
      console.error("SSO login failed", e);
      notify('error', "SSO login failed.");
    }
  };

  const handleLocalLogin = async () => {
    try {
      const res = await fetch('/api/auth/local', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
        fetchFlipbooks(data.id);
        setView('dashboard');
        notify('success', "Local development access enabled");
        return;
      }
      const err = await res.json().catch(() => ({ error: 'Local access failed' }));
      notify('error', err.error || 'Local access failed');
    } catch (err) {
      console.error("Local development login failed", err);
      notify('error', "Local access failed. Make sure the local server and database are running.");
    }
  };

  const redirectToSsoLogin = async (manual = false) => {
    if (!manual && ssoRedirectAttemptedRef.current) return;
    ssoRedirectAttemptedRef.current = true;
    setSsoRedirectLoading(true);
    setSsoRedirectError('');

    try {
      const res = await fetch('/api/auth/sso-login-url');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'SSO login is not available.');
      }
      if (!data.enabled || !data.loginUrl) {
        throw new Error('SSO is not enabled. Ask a superadmin to enable Seamless QR Code SSO.');
      }

      window.location.assign(data.loginUrl);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not start Seamless QR Code SSO.';
      console.error('SSO redirect failed', err);
      setSsoRedirectError(message);
      if (manual) notify('error', message);
      ssoRedirectAttemptedRef.current = false;
    } finally {
      setSsoRedirectLoading(false);
    }
  };

  useEffect(() => {
    if (view !== 'auth' || user || isConfigured !== true || isLocalHost) return;
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('sso')) return;
    redirectToSsoLogin();
  }, [view, user, isConfigured, isLocalHost]);

  const fetchAdminData = async () => {
    setAdminLoading(true);
    try {
      // First get the API key if we don't have it
      let currentApiKey = adminApiKey;
      if (!currentApiKey) {
        const keyRes = await fetch('/api/admin/api-key');
        if (keyRes.ok) {
          const keyData = await keyRes.json();
          currentApiKey = keyData.apiKey;
          console.log("[ADMIN] Got API key:", currentApiKey.substring(0, 8) + '...');
          setAdminApiKey(currentApiKey);
        } else {
          const errText = await keyRes.text();
          console.error("[ADMIN] Failed to get admin API key:", keyRes.status, errText);
          notify('error', 'Failed to load admin API key');
          return;
        }
      }

      // Helper function for authenticated admin requests
      const adminFetch = (url: string, options: RequestInit = {}) => {
        return fetch(url, {
          ...options,
          headers: {
            ...options.headers,
            'x-app-api-key': currentApiKey!,
            'Content-Type': 'application/json'
          }
        });
      };

      const [statsRes, flipbooksRes, usersRes, presenceRes, analyticsRes] = await Promise.all([
        adminFetch('/api/admin/stats'),
        adminFetch('/api/admin/flipbooks'),
        adminFetch('/api/admin/users'),
        adminFetch(`/api/admin/presence?window=${ADMIN_PRESENCE_WINDOW_SECONDS}`),
        adminFetch('/api/admin/analytics')
      ]);
      
      if (statsRes.ok) {
        const stats = await statsRes.json();
        console.log("[ADMIN] Stats:", stats);
        setAdminStats(stats);
      } else {
        const errText = await statsRes.text();
        console.error("[ADMIN] Stats failed:", statsRes.status, errText);
      }
      
      if (flipbooksRes.ok) {
        const flipbooks = await flipbooksRes.json();
        console.log("[ADMIN] Flipbooks:", flipbooks.length, "items");
        setAllFlipbooks(flipbooks);
      } else {
        const errText = await flipbooksRes.text();
        console.error("[ADMIN] Flipbooks failed:", flipbooksRes.status, errText);
      }
      
      if (usersRes.ok) {
        const users = await usersRes.json();
        console.log("[ADMIN] Users:", users.length, "items");
        setAdminUsers(users);
      } else {
        const errText = await usersRes.text();
        console.error("[ADMIN] Users failed:", usersRes.status, errText);
      }
      
      if (presenceRes.ok) {
        const presence = await presenceRes.json();
        console.log("[ADMIN] Presence:", presence.total, "users");
        setAdminPresence(presence);
      } else {
        const errText = await presenceRes.text();
        console.error("[ADMIN] Presence failed:", presenceRes.status, errText);
      }

      if (analyticsRes.ok) {
        const analytics = await analyticsRes.json();
        console.log("[ADMIN] Analytics loaded");
        setAnalyticsData(analytics);
      } else {
        const errText = await analyticsRes.text();
        console.error("[ADMIN] Analytics failed:", analyticsRes.status, errText);
        setAnalyticsData(null);
      }

      const configRes = await adminFetch('/api/admin/app-config');
      if (configRes.ok) {
        const configData = await configRes.json();
        console.log("[ADMIN] Config loaded");
        setAdminConfig({
          ssoEnabled: configData.ssoEnabled,
          ssoSwitchLinksEnabled: configData.ssoSwitchLinksEnabled,
          ssoWebsiteId: configData.ssoWebsiteId || 'flipbook',
          biolinksUrl: configData.biolinksUrl,
          biolinksApiKey: configData.biolinksApiKey,
          appApiKey: configData.appApiKey,
          googleFontsEnabled: Boolean(configData.googleFontsEnabled),
          googleFontsApiKey: '',
          googleFontsApiKeySet: Boolean(configData.googleFontsApiKeySet),
          googleFontsApiKeyMasked: configData.googleFontsApiKeyMasked || '',
          clearGoogleFontsApiKey: false,
          adobeFontsProjectId: configData.adobeFontsProjectId || '',
          nvidiaOcrEnabled: Boolean(configData.nvidiaOcrEnabled),
          nvidiaOcrEndpoint: configData.nvidiaOcrEndpoint || 'https://ai.api.nvidia.com/v1/cv/nvidia/nemotron-ocr-v1',
          nvidiaOcrModel: configData.nvidiaOcrModel || 'nvidia/nemotron-ocr-v1',
          nvidiaOcrApiKey: '',
          nvidiaOcrApiKeySet: Boolean(configData.nvidiaOcrApiKeySet),
          nvidiaOcrApiKeyMasked: configData.nvidiaOcrApiKeyMasked || '',
          clearNvidiaOcrApiKey: false,
          maxVersionsPerFlipbook: configData.maxVersionsPerFlipbook !== undefined ? Number(configData.maxVersionsPerFlipbook) : 10,
          smtpEnabled: Boolean(configData.smtpEnabled),
          replacementEmailEnabled: configData.replacementEmailEnabled !== undefined ? Boolean(configData.replacementEmailEnabled) : true,
          smtpHost: configData.smtpHost || '',
          smtpPort: Number(configData.smtpPort) || 587,
          smtpSecure: Boolean(configData.smtpSecure),
          smtpUser: configData.smtpUser || '',
          smtpPass: '',
          smtpPassSet: Boolean(configData.smtpPassSet),
          smtpPassMasked: configData.smtpPassMasked || '',
          clearSmtpPass: false,
          smtpFromName: configData.smtpFromName || 'Seamless Flipbook',
          smtpFromEmail: configData.smtpFromEmail || '',
          printSavingsCurrency: configData.printSavingsCurrency || 'KES',
          printCopiesPerUpdate: Number(configData.printCopiesPerUpdate) || 50,
          printCostPerCopy: configData.printCostPerCopy !== undefined ? Number(configData.printCostPerCopy) : 150
        });
      } else {
        const errText = await configRes.text();
        console.error("[ADMIN] Config failed:", configRes.status, errText);
      }

      // Fetch notifications
      const notificationsRes = await adminFetch('/api/admin/notifications?unread=true');
      if (notificationsRes.ok) {
        const notificationsData = await notificationsRes.json();
        setNotifications(notificationsData);
        setNotificationCount(notificationsData.length);
      }
    } catch (e) {
      console.error("Failed to fetch admin data", e);
    } finally {
      setAdminLoading(false);
    }
  };

  const fetchFontCatalog = async () => {
    if (!isConfigured) return;
    setFontCatalogLoading(true);
    try {
      const res = await fetch('/api/fonts/catalog?limit=1200');
      if (!res.ok) throw new Error(`Font catalog failed (${res.status})`);
      const data = await res.json();
      const fonts = Array.isArray(data.fonts) ? data.fonts : [];
      setFontCatalog(fonts);
      setFontCatalogSource(data.source === 'google' ? 'google' : 'fallback');
      setFontCatalogWarning(data.warning || '');
      if (data.adobeFontsProjectId) {
        loadAdobeFontsProject(data.adobeFontsProjectId);
      }
    } catch (err) {
      console.warn('Font catalog unavailable; using built-in fonts.', err);
      setFontCatalog([]);
      setFontCatalogSource('fallback');
      setFontCatalogWarning('Using built-in fonts only.');
    } finally {
      setFontCatalogLoading(false);
    }
  };

  useEffect(() => {
    if (!showNotifications) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (notificationDropdownRef.current && !notificationDropdownRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [showNotifications]);

  const refreshNotifications = async () => {
    try {
      let currentApiKey = adminApiKey;
      if (!currentApiKey) {
        const keyRes = await fetch('/api/admin/api-key');
        if (keyRes.ok) {
          const keyData = await keyRes.json();
          currentApiKey = keyData.apiKey;
          setAdminApiKey(currentApiKey);
        }
      }
      const res = await fetch('/api/admin/notifications?limit=50', {
        headers: currentApiKey ? { 'x-app-api-key': currentApiKey } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data);
        setNotificationCount(data.filter((n: any) => !n.read).length);
      }
    } catch (err) {
      console.error('Failed to refresh notifications', err);
    }
  };

  const markNotificationsRead = async () => {
    try {
      let currentApiKey = adminApiKey;
      if (!currentApiKey) {
        const keyRes = await fetch('/api/admin/api-key');
        if (keyRes.ok) {
          const keyData = await keyRes.json();
          currentApiKey = keyData.apiKey;
          setAdminApiKey(currentApiKey);
        }
      }
      const unreadIds = notifications.filter((notification) => !notification.read).map((notification) => notification.id);
      const res = await fetch('/api/admin/notifications/read', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-app-api-key': currentApiKey || ''
        },
        body: JSON.stringify({ ids: unreadIds })
      });
      if (res.ok) {
        setNotifications((items) => items.map((item) => ({ ...item, read: true })));
        setNotificationCount(0);
        notify('success', 'All notifications marked as read');
      } else {
        notify('error', 'Failed to mark notifications as read');
      }
    } catch (err) {
      console.error('Mark notifications read failed', err);
      notify('error', 'Failed to mark notifications as read');
    }
  };

  const saveAdminConfig = async () => {
    if (!isSuperAdmin) {
      notify('error', 'Only a superadmin can update app configuration');
      return;
    }

    try {
      const res = await fetch('/api/admin/app-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-app-api-key': adminApiKey || ''
        },
        body: JSON.stringify({
          ssoEnabled: adminConfig.ssoEnabled,
          ssoSwitchLinksEnabled: adminConfig.ssoSwitchLinksEnabled,
          ssoWebsiteId: adminConfig.ssoWebsiteId,
          biolinksUrl: adminConfig.biolinksUrl,
          biolinksApiKey: adminConfig.biolinksApiKey,
          googleFontsEnabled: adminConfig.googleFontsEnabled,
          googleFontsApiKey: adminConfig.googleFontsApiKey,
          clearGoogleFontsApiKey: adminConfig.clearGoogleFontsApiKey,
          adobeFontsProjectId: adminConfig.adobeFontsProjectId,
          nvidiaOcrEnabled: adminConfig.nvidiaOcrEnabled,
          nvidiaOcrEndpoint: adminConfig.nvidiaOcrEndpoint,
          nvidiaOcrModel: adminConfig.nvidiaOcrModel,
          nvidiaOcrApiKey: adminConfig.nvidiaOcrApiKey,
          clearNvidiaOcrApiKey: adminConfig.clearNvidiaOcrApiKey,
          maxVersionsPerFlipbook: adminConfig.maxVersionsPerFlipbook,
          smtpEnabled: adminConfig.smtpEnabled,
          replacementEmailEnabled: adminConfig.replacementEmailEnabled,
          smtpHost: adminConfig.smtpHost,
          smtpPort: adminConfig.smtpPort,
          smtpSecure: adminConfig.smtpSecure,
          smtpUser: adminConfig.smtpUser,
          smtpPass: adminConfig.smtpPass,
          clearSmtpPass: adminConfig.clearSmtpPass,
          smtpFromName: adminConfig.smtpFromName,
          smtpFromEmail: adminConfig.smtpFromEmail,
          printSavingsCurrency: adminConfig.printSavingsCurrency,
          printCopiesPerUpdate: adminConfig.printCopiesPerUpdate,
          printCostPerCopy: adminConfig.printCostPerCopy,
          actorUserId: user?.id
        })
      });
      if (res.ok) {
        notify('success', 'Admin configuration saved successfully');
        fetchAdminData();
        fetchFontCatalog();
      } else {
        notify('error', 'Failed to save admin config');
      }
    } catch (err) {
      console.error('Save admin config failed', err);
      notify('error', 'Failed to save admin config');
    }
  };

  const sendTestReplacementEmail = async () => {
    setTestEmailLoading(true);
    try {
      let currentApiKey = adminApiKey;
      if (!currentApiKey) {
        const keyRes = await fetch('/api/admin/api-key');
        if (keyRes.ok) {
          const keyData = await keyRes.json();
          currentApiKey = keyData.apiKey || null;
          if (currentApiKey) setAdminApiKey(currentApiKey);
        }
      }
      const res = await fetch('/api/admin/test-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-app-api-key': currentApiKey || ''
        },
        body: JSON.stringify({
          actorUserId: user?.id,
          toEmail: testEmailTarget.trim() || user?.email || ''
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        notify('success', `Test replacement analysis email sent to ${data.recipient || testEmailTarget || user?.email}`);
      } else {
        notify('error', data.error || 'Failed to send test email');
      }
    } catch (err: any) {
      notify('error', err?.message || 'Failed to send test email');
    } finally {
      setTestEmailLoading(false);
    }
  };

  const handleImpersonate = async (userId: number) => {
    try {
      // Keep the admin user in state for return path
      const actingAdmin = isAdminRole(user?.role) && !user.impersonated ? user : originalAdmin;
      if (isAdminRole(user?.role) && !user.impersonated) {
        setOriginalAdmin(user);
        try {
          window.sessionStorage.setItem('flipbook_original_admin', JSON.stringify(user));
        } catch {}
      }

      let currentApiKey = adminApiKey;
      if (!currentApiKey) {
        const keyRes = await fetch('/api/admin/api-key');
        if (keyRes.ok) {
          const keyData = await keyRes.json();
          currentApiKey = keyData.apiKey || null;
          if (currentApiKey) setAdminApiKey(currentApiKey);
        }
      }

      const res = await fetch('/api/admin/impersonate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-app-api-key': currentApiKey || ''
        },
        body: JSON.stringify({
          userId,
          actorUserId: actingAdmin?.id ?? null
        })
      });
      if (res.ok) {
        const data = await res.json();
        setUser({
          ...data,
          impersonated: true,
          impersonatedByAdminId: data.impersonatedByAdminId ?? actingAdmin?.id ?? null,
          editPdfDirectly: true
        });
        setView('dashboard');
        notify('success', `Now logged in as ${data.email}`);
      } else {
        const err = await res.json().catch(() => ({ error: 'Unknown' }));
        notify('error', `Impersonation failed: ${err.error || 'Unknown error'}`);
      }
    } catch (e) {
      console.error("Impersonation failed", e);
      notify('error', "Impersonation failed after network error.");
    }
  };

  const handleStopImpersonation = () => {
    try {
      window.sessionStorage.removeItem('flipbook_original_admin');
    } catch {}
    if (originalAdmin) {
      setUser({ ...originalAdmin, impersonated: false });
      setOriginalAdmin(null);
      setView('admin');
      notify('success', "Returned to admin dashboard");
      return;
    }

    setUser(null);
    setView('auth');
    notify('info', "Logged out from impersonation");
  };

  const updateUserRole = async (userId: number, role: UserRole) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}/role`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-app-api-key': adminApiKey || ''
        },
        body: JSON.stringify({ role, actorUserId: user?.id })
      });

      if (res.ok) {
        notify('success', `Role updated to ${formatRole(role)}`);
        fetchAdminData();
      } else {
        const err = await res.json().catch(() => ({ error: 'Unknown error' }));
        notify('error', err.error || 'Failed to update role');
      }
    } catch (e) {
      console.error("Role update failed", e);
      notify('error', 'Failed to update role');
    }
  };

  const updateUserSuspension = async (targetUser: any, suspended: boolean) => {
    const action = suspended ? 'suspend' : 'restore';
    openConfirm({
      title: suspended ? 'Suspend user?' : 'Restore user?',
      message: suspended
        ? `Suspend ${targetUser.email}? They will not be able to log in until restored.`
        : `Restore ${targetUser.email}? They will be able to log in again.`,
      confirmText: suspended ? 'Suspend' : 'Restore',
      cancelText: 'Cancel',
      tone: suspended ? 'danger' : 'default',
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/users/${targetUser.id}/suspension`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-app-api-key': adminApiKey || ''
            },
            body: JSON.stringify({ suspended, actorUserId: user?.id })
          });

          if (res.ok) {
            notify('success', suspended ? 'User suspended' : 'User restored');
            fetchAdminData();
          } else {
            const err = await res.json().catch(() => ({ error: `Failed to ${action} user` }));
            notify('error', err.error || `Failed to ${action} user`);
          }
        } catch (e) {
          console.error("Suspension update failed", e);
          notify('error', `Failed to ${action} user`);
        }
      }
    });
  };

  const createAdminManagedUser = async (event: React.FormEvent) => {
    event.preventDefault();
    setAdminCreateLoading(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-app-api-key': adminApiKey || ''
        },
        body: JSON.stringify({
          ...adminCreateForm,
          actorUserId: user?.id
        })
      });

      if (res.ok) {
        notify('success', 'User created');
        setAdminCreateForm({ email: '', name: '', password: '', role: 'user' });
        setAdminCreateOpen(false);
        fetchAdminData();
        return;
      }

      const err = await res.json().catch(() => ({ error: 'Failed to create user' }));
      notify('error', err.error || 'Failed to create user');
    } catch (e) {
      console.error("Create user failed", e);
      notify('error', 'Failed to create user');
    } finally {
      setAdminCreateLoading(false);
    }
  };

  const openPasswordManager = (targetUser: any) => {
    setAdminPasswordUser(targetUser);
    setAdminPasswordValue('');
  };

  const updateUserPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!adminPasswordUser) return;
    setAdminPasswordLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${adminPasswordUser.id}/password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-app-api-key': adminApiKey || ''
        },
        body: JSON.stringify({
          password: adminPasswordValue,
          actorUserId: user?.id
        })
      });

      if (res.ok) {
        notify('success', 'Password updated');
        setAdminPasswordUser(null);
        setAdminPasswordValue('');
        fetchAdminData();
        return;
      }

      const err = await res.json().catch(() => ({ error: 'Failed to update password' }));
      notify('error', err.error || 'Failed to update password');
    } catch (e) {
      console.error("Password update failed", e);
      notify('error', 'Failed to update password');
    } finally {
      setAdminPasswordLoading(false);
    }
  };

  // Fetch flipbooks (and latest synced plan/limit) when view changes to dashboard
  useEffect(() => {
    if (view === 'dashboard' && user?.id) {
      fetchFlipbooks(user.id);
    }
  }, [view, user?.id]);

  useEffect(() => {
    if (view === 'admin' && isAdminRole(user?.role)) {
      fetchAdminData();
    }
  }, [view, user?.id, user?.role]);

  useEffect(() => {
    if (!isConfigured) return;
    fetchFontCatalog();
  }, [isConfigured]);

  useEffect(() => {
    const families = [
      ...creatorTextEdits.map((edit) => edit.fontFamily),
      ...(currentFlipbook?.textEdits || []).map((edit: any) => edit?.fontFamily)
    ].filter(Boolean);
    loadGoogleFontFamilies(families);
  }, [creatorTextEdits, currentFlipbook?.textEdits]);

  useEffect(() => {
    if (view !== 'admin' || !isAdminRole(user?.role)) return;
    let active = true;
    const pollPresence = async () => {
      try {
        const res = await fetch(`/api/admin/presence?window=${ADMIN_PRESENCE_WINDOW_SECONDS}`, {
          headers: {
            'x-app-api-key': adminApiKey || ''
          }
        });
        if (res.ok) {
          const data = await res.json();
          if (active) setAdminPresence(data);
        }
      } catch (e) {
        // ignore presence polling errors
      }
    };
    pollPresence();
    const intervalId = window.setInterval(pollPresence, 10000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [view, user, adminApiKey]);

  const loadSharedFlipbook = async (id: string) => {
    try {
      setCurrentPage(0);
      setViewerSettings(defaultSettings);
      setCurrentFlipbook({
        id,
        name: 'Flipbook',
        pages: [{
          dataUrl: `/api/storage/${id}/0?w=1080`,
          srcSet: `/api/storage/${id}/0?w=720 720w, /api/storage/${id}/0?w=1080 1080w`,
          sizes: "(max-width: 768px) 96vw, 1080px"
        }],
        settings: defaultSettings,
        overlays: [],
        texts: [],
        ocr: [],
        textEdits: []
      });
      setView('viewer');
      const res = await fetch(`/api/flipbooks/${id}`);
      if (res.ok) {
        const data = await res.json();
        setCurrentFlipbook(data);
      }
    } catch (e) {
      console.error("Failed to load shared flipbook", e);
    }
  };

  const testSsoLink = () => {
    if (!adminConfig.ssoEnabled) {
      setSsoTestStatus('error');
      setSsoTestMessage('SSO is not enabled.');
      return;
    }

    const trimmedUrl = adminConfig.biolinksUrl.trim();
    if (!trimmedUrl) {
      setSsoTestStatus('error');
      setSsoTestMessage('Biolinks URL is required for SSO.');
      return;
    }

    if (!adminConfig.appApiKey) {
      setSsoTestStatus('error');
      setSsoTestMessage('App API Key is required for Seamless QR Code.');
      return;
    }

    // Since websites are managed in Seamless QR Code, we just verify the configuration
    // and show a sample URL format
    try {
      const websiteId = adminConfig.ssoWebsiteId.trim() || 'flipbook';
      const sampleUrl = `${trimmedUrl.replace(/\/+$/, '')}/sso/switch?to=${encodeURIComponent(websiteId)}&redirect=dashboard`;
      setSsoTestStatus('success');
      setSsoTestMessage(`Configuration valid. Sample SSO URL format: ${sampleUrl}`);
    } catch (err) {
      setSsoTestStatus('error');
      setSsoTestMessage('Failed to validate SSO configuration.');
    }
  };

  const fetchFlipbooks = async (userId: number, forcePlanRefresh = false) => {
    console.log("Fetching flipbooks for user:", userId);
    try {
      const [res, meRes] = await Promise.all([
        fetch(`/api/flipbooks?userId=${userId}`),
        fetch(`/api/auth/me?userId=${userId}${forcePlanRefresh ? '&force=1' : ''}`).catch(() => null)
      ]);
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`HTTP error! status: ${res.status}, body: ${errText}`);
      }
      const data = await res.json();
      console.log(`Fetched ${data.length} flipbooks:`, data);
      setFlipbooks(data);

      if (meRes && meRes.ok) {
        const fresh = await meRes.json().catch(() => null);
        if (fresh && Number(fresh.id) === Number(userId)) {
          setUser((prev) => {
            if (!prev || Number(prev.id) !== Number(userId)) return prev;
            const nextLimit = fresh.flipbooksLimit ?? fresh.maxFlipbooks ?? null;
            const nextPlanId = fresh.planId ?? null;
            const nextPlanName = fresh.planName ?? null;
            const nextEditPdfDirectly = prev.impersonated ? true : Boolean(fresh.editPdfDirectly);
            const nextEmail = fresh.email || prev.email;
            const nextName = fresh.name ?? prev.name;
            const nextAuthSource = fresh.authSource ?? prev.authSource;

            const changed =
              (prev.flipbooksLimit ?? null) !== nextLimit ||
              (prev.maxFlipbooks ?? null) !== nextLimit ||
              (prev.planId ?? null) !== nextPlanId ||
              (prev.planName ?? null) !== nextPlanName ||
              Boolean(prev.editPdfDirectly) !== nextEditPdfDirectly ||
              prev.email !== nextEmail ||
              (prev.name ?? '') !== (nextName ?? '') ||
              (prev.authSource ?? null) !== (nextAuthSource ?? null);

            if (!changed) return prev;
            return {
              ...prev,
              email: nextEmail,
              name: nextName,
              authSource: nextAuthSource,
              planId: nextPlanId,
              planName: nextPlanName,
              flipbooksLimit: nextLimit,
              maxFlipbooks: nextLimit,
              editPdfDirectly: nextEditPdfDirectly
            };
          });
        }
      }
    } catch (err) {
      console.error("Fetch flipbooks error:", err);
      // Don't alert here to avoid spamming the user, but log it
    }
  };

  const saveFlipbook = async () => {
    if (!flipbookName || pages.length === 0) {
      console.warn("Save aborted: missing name or pages");
      return;
    }
    
    if (!user) {
      notify('error', "You must be logged in to save.");
      setView('auth');
      return;
    }

    const isEdit = creatorMode === 'edit' && editingFlipbookId;
    const flipbooksLimit = getUserFlipbookLimit(user);
    if (!isEdit && flipbooksLimit !== null && flipbooks.length >= flipbooksLimit) {
      notify('error', `Your ${user.planName || 'current'} plan allows up to ${flipbooksLimit} flipbook${flipbooksLimit === 1 ? '' : 's'}. Upgrade in Seamless QR Code to create more.`);
      setView('dashboard');
      return;
    }
    if (isEdit && !canUserEditPdfDirectly(user)) {
      notify('error', 'Edit PDF directly is not included in your current plan. Upgrade in Seamless QR Code to edit PDFs directly.');
      setView('dashboard');
      return;
    }
    if (!canUserEditPdfDirectly(user) && creatorTextEdits.length > 0) {
      notify('error', 'Edit PDF directly is not included in your current plan. Upgrade in Seamless QR Code to use text edits.');
      switchCreatorWorkspace('normal');
      return;
    }
    
    setSaving(true);
    setSaveProgressMessage(creatorMode === 'edit' ? 'Preparing your update...' : 'Preparing your flipbook...');
    console.log("Starting save process...");
    
    try {
      const endpoint = isEdit ? `/api/flipbooks/${editingFlipbookId}` : '/api/flipbooks';
      const method = isEdit ? 'PUT' : 'POST';
      const isAdminActing = Boolean(user.impersonated) || isAdminRole(user.role);
      const actorUserId = user.impersonated
        ? (originalAdmin?.id ?? user.impersonatedByAdminId ?? null)
        : (isAdminRole(user.role) ? user.id : null);

      let currentApiKey = adminApiKey;
      if (isAdminActing && !currentApiKey) {
        try {
          const keyRes = await fetch('/api/admin/api-key');
          if (keyRes.ok) {
            const keyData = await keyRes.json();
            currentApiKey = keyData.apiKey || null;
            if (currentApiKey) setAdminApiKey(currentApiKey);
          }
        } catch {}
      }

      const payload: Record<string, any> = {
        userId: user.id,
        name: flipbookName,
        pages: pages,
        settings: creatorSettings,
        overlays: creatorOverlays,
        texts: pages.map((page) => page.text || ''),
        ocr: pages.map((page) => page.ocr?.length ? page.ocr : page.textBlocks || []),
        textEdits: creatorTextEdits
      };
      if (actorUserId) {
        payload.actorUserId = actorUserId;
      }

      console.log("Stringifying payload...");
      setSaveProgressMessage('Packaging pages, settings, and interactive layers...');
      let body: string;
      try {
        body = JSON.stringify(payload);
      } catch (e) {
        console.error("Stringify error:", e);
        notify('error', "The PDF data is too complex to save. Try a smaller file.");
        setSaving(false);
        setSaveProgressMessage('');
        return;
      }
      
      const sizeMB = Math.round(body.length / 1024 / 1024);
      console.log(`Payload size: ~${sizeMB}MB`);

      console.log(`Sending ${method} request to ${endpoint}...`);
      setSaveProgressMessage(isEdit ? 'Publishing your changes...' : 'Saving and publishing your flipbook...');
      const startTime = Date.now();

      const requestHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      if (isAdminActing && currentApiKey) {
        requestHeaders['x-app-api-key'] = currentApiKey;
      }
      
      const res = await fetch(endpoint, {
        method: method,
        headers: requestHeaders,
        body: body
      });
      
      const duration = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(`Response received in ${duration}s:`, res.status, res.statusText);
      
      if (res.ok) {
        const resultData = await res.json().catch(() => ({}));
        console.log("Save successful, updating UI...");
        setSaveProgressMessage('Publish complete. Returning to dashboard...');
        if (isEdit && resultData?.archivedVersionNumber) {
          notify('success', `Flipbook updated! Previous copy saved as Version #${resultData.archivedVersionNumber} in Version History.`);
        } else if (isEdit) {
          notify('success', 'Flipbook updated successfully.');
        }
        
        // Clear local state
        setFlipbookName('');
        setEditingFlipbookId(null);
        setCreatorMode('create');
        clearPages();
        setCreatorSettings(defaultSettings);
        setCreatorOverlays([]);
        resetCreatorTextEdits();
        setTextEditMode(false);
        setCreatorWorkspace('normal');
        setCreatorZoom(1);
        setOverlayMode('idle');
        setOverlayDraft(null);
        setOverlayUrl('');
        setOverlayTitle('');
        
        // Redirect to dashboard
        setView('dashboard');
      } else {
        console.warn("Save failed with status:", res.status);
        let errorMessage = 'Unknown error';
        try {
          const errorData = await res.json();
          if (errorData.code === 'PLAN_LIMIT_REACHED') {
            errorMessage = `${errorData.error || 'Plan limit reached'} (${errorData.currentFlipbooks}/${errorData.flipbooksLimit || errorData.maxFlipbooks})`;
          } else if (errorData.code === 'EDIT_PDF_DIRECTLY_DISABLED') {
            errorMessage = errorData.error || 'Edit PDF directly is not included in your current plan. Upgrade in Seamless QR Code to use it.';
          } else {
            errorMessage = errorData.detail
              ? `${errorData.error || 'Server error'}: ${errorData.detail}`
              : errorData.error || errorMessage;
          }
        } catch (e) {
          errorMessage = `Server error (${res.status})`;
        }
        notify('error', `Failed to save: ${errorMessage}`);
      }
    } catch (err: any) {
      console.error("Save error caught:", err);
      if (err.name === 'AbortError') {
        notify('error', "The save request timed out. This usually happens with very large PDFs or slow connections.");
      } else {
        notify('error', `An error occurred while saving: ${err.message || 'Unknown error'}`);
      }
    } finally {
      console.log("Save process finished.");
      setSaving(false);
      setSaveProgressMessage('');
    }
  };

  const deleteFlipbook = (id: string) => {
    openConfirm({
      title: "Delete flipbook?",
      message: "Are you sure you want to delete this flipbook? This action cannot be undone.",
      confirmText: "Delete",
      cancelText: "Cancel",
      tone: "danger",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/flipbooks/${id}`, { method: 'DELETE' });
          if (res.ok) {
            fetchFlipbooks(user!.id);
          } else {
            notify('error', "Failed to delete flipbook");
          }
        } catch (err) {
          console.error("Delete flipbook error:", err);
          notify('error', "An error occurred while deleting the flipbook.");
        }
      }
    });
  };

  const renameFlipbook = async (id: string) => {
    if (!editName) return;
    try {
      const res = await fetch(`/api/flipbooks/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editName })
      });
      if (res.ok) {
        setEditingId(null);
        fetchFlipbooks(user!.id);
      } else {
        notify('error', "Failed to rename flipbook");
      }
    } catch (err) {
      console.error("Rename flipbook error:", err);
      notify('error', "An error occurred while renaming the flipbook.");
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (validatePdfFile(file)) {
      setCreatorOverlays([]);
      resetCreatorTextEdits();
      setTextEditMode(false);
      setCreatorWorkspace('normal');
      setCreatorZoom(1);
      setOverlayMode('idle');
      setOverlayDraft(null);
      setCurrentPage(0);
      loadPdf(file!);
    }
    e.currentTarget.value = '';
  };

  const handleReplacePdf = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!validatePdfFile(file)) {
      e.currentTarget.value = '';
      return;
    }
    e.currentTarget.value = '';

    const proceed = () => {
      setCreatorOverlays([]);
      resetCreatorTextEdits();
      setTextEditMode(false);
      setCreatorWorkspace('normal');
      setCreatorZoom(1);
      setOverlayMode('idle');
      setOverlayDraft(null);
      setCurrentPage(0);
      loadPdf(file!);
    };

    if (creatorOverlays.length > 0 || creatorTextEdits.length > 0) {
      openConfirm({
        title: "Replace PDF?",
        message: "Replacing the PDF will remove existing interactive overlays and text edits. Continue?",
        confirmText: "Replace",
        cancelText: "Cancel",
        tone: "danger",
        onConfirm: proceed
      });
      return;
    }

    proceed();
  };

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (validatePdfFile(file)) {
      setCreatorOverlays([]);
      resetCreatorTextEdits();
      setTextEditMode(false);
      setCreatorWorkspace('normal');
      setCreatorZoom(1);
      setOverlayMode('idle');
      setOverlayDraft(null);
      setCurrentPage(0);
      loadPdf(file!);
    }
  };

  const triggerFileInput = () => fileInputRef.current?.click();

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (view !== 'viewer') return;
      if (isPageDragAllowedForZoom(zoom)) {
        const PAN_STEP = 50;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setViewerPan((pan) => clampPanForZoom({ ...pan, x: pan.x + PAN_STEP }, zoom));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setViewerPan((pan) => clampPanForZoom({ ...pan, x: pan.x - PAN_STEP }, zoom));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setViewerPan((pan) => clampPanForZoom({ ...pan, y: pan.y + PAN_STEP }, zoom));
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setViewerPan((pan) => clampPanForZoom({ ...pan, y: pan.y - PAN_STEP }, zoom));
        }
        return;
      }
      if (e.key === 'ArrowLeft') {
        setZoom(getViewerDefaultZoom());
        setViewerPan({ x: 0, y: 0 });
        if (viewerSettings.flipMode === 'flip') {
          flipBookRef.current?.pageFlip()?.flipPrev();
        } else {
          goToPage(currentPage - 1);
        }
      }
      if (e.key === 'ArrowRight') {
        setZoom(getViewerDefaultZoom());
        setViewerPan({ x: 0, y: 0 });
        if (viewerSettings.flipMode === 'flip') {
          flipBookRef.current?.pageFlip()?.flipNext();
        } else {
          goToPage(currentPage + 1);
        }
      }
    };
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, [view, viewerSettings.flipMode, viewerSettings.defaultZoom, currentPage, currentFlipbook?.id, zoom]);

  const playFlipSound = () => {
    if (view === 'viewer' && viewerSettings.soundEnabled && audioRef.current) {
      if (flipSoundTimerRef.current) {
        window.clearTimeout(flipSoundTimerRef.current);
        flipSoundTimerRef.current = null;
      }
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    }
  };

  const syncPageFlipSettings = useCallback(() => {
    if (view !== 'viewer' || viewerSettings.flipMode !== 'flip') return;
    const book = flipBookRef.current?.pageFlip?.();
    if (!book) return;
    const isZoomed = isPageDragAllowedForZoom(zoom);
    const allowMouseEvents = !isZoomed && !isPinching;
    const ui = book.getUI?.();
    const settings = book.getSettings?.();
    if (ui && settings) {
      const needsUpdate =
        settings.useMouseEvents !== allowMouseEvents ||
        settings.disableFlipByClick !== isZoomed ||
        settings.showPageCorners !== allowMouseEvents;
      if (needsUpdate) {
        settings.useMouseEvents = allowMouseEvents;
        settings.disableFlipByClick = isZoomed;
        settings.showPageCorners = allowMouseEvents;
        settings.swipeDistance = allowMouseEvents ? 30 : 999999;
        try {
          ui.touchPoint = null;
          ui.removeHandlers?.();
          ui.setHandlers?.();
        } catch (err) {
          console.warn('Failed to update pageFlip handlers:', err);
        }
      }
    }
  }, [view, viewerSettings.flipMode, zoom, isPinching, viewerSettings.defaultZoom]);

  useEffect(() => {
    syncPageFlipSettings();
  }, [syncPageFlipSettings]);

  const onFlip = (e: any) => {
    playFlipSound();
    setCurrentPage(e.data);
    setZoom(getViewerDefaultZoom());
    setViewerPan({ x: 0, y: 0 });
    if (view === 'viewer' && analyticsRef.current) {
      analyticsRef.current.pagesViewed.add(e.data);
      analyticsRef.current.lastPage = Math.max(analyticsRef.current.lastPage, e.data);
    }
    syncPageFlipSettings();
  };

  const handleZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.min(Math.max(0.5, prev + delta), 3);
      setViewerPan((pan) => clampPanForZoom(pan, next));
      return next;
    });
  };

  const handleCreatorZoom = (delta: number) => {
    setCreatorZoom((previous) => clamp(Number(previous) + delta, 0.5, 3));
  };

  const resetCreatorZoom = () => setCreatorZoom(1);

  const allowsSwipeNavigation = () => !isPageDragAllowedForZoom(zoom);

  const toggleDoubleTapZoom = () => {
    const defaultZoom = getViewerDefaultZoom();
    setZoom((prev) => {
      const next = isPageDragAllowedForZoom(prev) ? defaultZoom : Math.max(DOUBLE_TAP_VIEWER_ZOOM, 1.8);
      setViewerPan((pan) => clampPanForZoom(pan, next));
      return next;
    });
  };

  const handleViewerMouseDown = (e: React.MouseEvent) => {
    if (!isPageDragAllowedForZoom(zoom)) return;
    if (e.button !== 0) return;

    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea, audio, video')) return;

    e.preventDefault();
    isViewerPanningRef.current = true;
    setIsViewerPanning(true);
    hasPannedRef.current = false;

    if (viewerSettings.flipMode === 'scroll') {
      scrollPanStartRef.current = {
        pointerX: e.clientX,
        pointerY: e.clientY,
        scrollLeft: scrollContainerRef.current?.scrollLeft || 0,
        scrollTop: scrollContainerRef.current?.scrollTop || 0
      };
      return;
    }

    panStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      panX: viewerPanRef.current.x,
      panY: viewerPanRef.current.y
    };
  };

  const handleViewerWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = -e.deltaY * 0.005;
      handleZoom(delta);
      return;
    }

    if (viewerSettings.flipMode === 'scroll') {
      // In scroll mode, allow native scrolling; when zoomed in and horizontal delta exists, assist horizontal scroll
      if (isPageDragAllowedForZoom(zoom) && e.deltaX && scrollContainerRef.current) {
        scrollContainerRef.current.scrollLeft += e.deltaX;
      }
      return;
    }

    if (!isPageDragAllowedForZoom(zoom)) return;

    e.preventDefault();
    const targetX = viewerPanRef.current.x - e.deltaX;
    const targetY = viewerPanRef.current.y - e.deltaY;
    setViewerPan(clampPanForZoom({ x: targetX, y: targetY }, zoom));
  };

  useEffect(() => {
    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!isViewerPanningRef.current) return;

      if (viewerSettings.flipMode === 'scroll') {
        if (!scrollPanStartRef.current || !scrollContainerRef.current) return;
        const dx = e.clientX - scrollPanStartRef.current.pointerX;
        const dy = e.clientY - scrollPanStartRef.current.pointerY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
          hasPannedRef.current = true;
        }
        scrollContainerRef.current.scrollLeft = scrollPanStartRef.current.scrollLeft - dx;
        scrollContainerRef.current.scrollTop = scrollPanStartRef.current.scrollTop - dy;
        return;
      }

      if (!panStartRef.current) return;
      const dx = e.clientX - panStartRef.current.pointerX;
      const dy = e.clientY - panStartRef.current.pointerY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        hasPannedRef.current = true;
      }
      const targetX = panStartRef.current.panX + dx;
      const targetY = panStartRef.current.panY + dy;
      setViewerPan(clampPanForZoom({ x: targetX, y: targetY }, zoom));
    };

    const handleWindowMouseUp = () => {
      if (isViewerPanningRef.current) {
        isViewerPanningRef.current = false;
        setIsViewerPanning(false);
        panStartRef.current = null;
        scrollPanStartRef.current = null;
      }
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [zoom, clampPanForZoom, viewerSettings.flipMode]);

  const setPinchLock = (active: boolean) => {
    isPinchingRef.current = active;
    setIsPinching(active);
  };

  const getTouchDistance = (touches: React.TouchList | TouchList) => Math.hypot(
    touches[0].pageX - touches[1].pageX,
    touches[0].pageY - touches[1].pageY
  );

  const blockFlipGestureEvent = (e: React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation?.();
  };

  const goToPage = (pageIndex: number, animated = true) => {
    if (!currentFlipbook) return;
    const safeIndex = Number.isFinite(pageIndex) ? pageIndex : 0;
    const clamped = clamp(safeIndex, 0, Math.max(0, viewerPageCount - 1));
    setCurrentPage(clamped);
    setZoom(getViewerDefaultZoom());
    setViewerPan({ x: 0, y: 0 });
    if (viewerSettings.flipMode === 'flip') {
      const book = flipBookRef.current?.pageFlip?.();
      if (book) {
        if (animated) {
          book.flip(clamped, 'top');
        } else {
          book.turnToPage(clamped);
        }
      }
    } else if (viewerSettings.flipMode === 'scroll') {
      const target = scrollPageRefs.current[clamped];
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handlePrev = () => {
    if (!currentFlipbook) return;
    setZoom(getViewerDefaultZoom());
    setViewerPan({ x: 0, y: 0 });
    if (viewerSettings.flipMode === 'flip') {
      flipBookRef.current?.pageFlip()?.flipPrev();
    } else {
      goToPage(currentPage - 1);
    }
  };

  const handleNext = () => {
    if (!currentFlipbook) return;
    setZoom(getViewerDefaultZoom());
    setViewerPan({ x: 0, y: 0 });
    if (viewerSettings.flipMode === 'flip') {
      flipBookRef.current?.pageFlip()?.flipNext();
    } else {
      goToPage(currentPage + 1);
    }
  };

  const goToCreatorPage = (pageIndex: number, animated = true) => {
    if (pages.length === 0) return;
    const safeIndex = Number.isFinite(pageIndex) ? pageIndex : 0;
    const clamped = clamp(safeIndex, 0, Math.max(0, pages.length - 1));
    setCurrentPage(clamped);
    const book = flipBookRef.current?.pageFlip?.();
    if (!book) return;
    try {
      if (animated) {
        book.flip(clamped, 'top');
      } else {
        book.turnToPage(clamped);
      }
    } catch {
      book.turnToPage?.(clamped);
    }
  };

  const handleCreatorPrev = () => goToCreatorPage(currentPage - 1);
  const handleCreatorNext = () => goToCreatorPage(currentPage + 1);

  const openShareModal = async (flipbookId: string) => {
    const link = `${window.location.origin}/v/${flipbookId}`;
    setShareLink(link);
    setShareOpen(true);
    setShareLoading(true);
    try {
      const dataUrl = await QRCode.toDataURL(link, { width: 240, margin: 1 });
      setShareQr(dataUrl);
    } catch (err) {
      console.error("Failed to generate QR code:", err);
      setShareQr('');
    } finally {
      setShareLoading(false);
    }
  };

  const closeShareModal = () => {
    setShareOpen(false);
    setShareQr('');
  };

  const downloadFlipbookPdf = (flipbook: any) => {
    if (!flipbook?.id) return;
    const link = document.createElement('a');
    link.href = `/api/flipbooks/${flipbook.id}/download`;
    link.download = `${(flipbook.name || 'flipbook').replace(/[^\w.-]+/g, '-')}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const openStatsModal = async (flipbook: any) => {
    setStatsTarget(flipbook);
    setStatsOpen(true);
    setStatsLoading(true);
    setStatsData(null);
    try {
      const res = await fetch(`/api/flipbooks/${flipbook.id}/analytics`);
      if (res.ok) {
        const data = await res.json();
        setStatsData(data);
      }
    } catch (err) {
      console.error("Failed to fetch analytics:", err);
    } finally {
      setStatsLoading(false);
    }
  };

  const closeStatsModal = () => {
    setStatsOpen(false);
    setStatsTarget(null);
    setStatsData(null);
  };

  const openTransferModal = (flipbook: any) => {
    setTransferTarget(flipbook);
    setTransferEmail('');
    if (adminUsers.length === 0) {
      fetch('/api/admin/api-key')
        .then(r => r.ok ? r.json() : null)
        .then(k => {
          const key = k?.apiKey || adminApiKey;
          if (key) setAdminApiKey(key);
          return fetch('/api/admin/users', { headers: key ? { 'x-app-api-key': key } : {} });
        })
        .then(r => r?.ok ? r.json() : [])
        .then(data => { if (Array.isArray(data)) setAdminUsers(data); })
        .catch(() => {});
    }
  };

  const closeTransferModal = () => {
    if (transferLoading) return;
    setTransferTarget(null);
    setTransferEmail('');
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget || !user?.id) return;
    const targetEmail = transferEmail.trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@')) {
      notify('error', 'Please enter a valid target user email.');
      return;
    }
    const currentOwner = transferTarget.owner_email || user.email;
    if (currentOwner && currentOwner.toLowerCase() === targetEmail) {
      notify('error', `This flipbook is already owned by ${targetEmail}.`);
      return;
    }

    setTransferLoading(true);
    try {
      let currentApiKey = adminApiKey;
      if (!currentApiKey) {
        const keyRes = await fetch('/api/admin/api-key');
        if (keyRes.ok) {
          const keyData = await keyRes.json();
          currentApiKey = keyData.apiKey;
          setAdminApiKey(currentApiKey);
        }
      }

      const res = await fetch(`/api/flipbooks/${transferTarget.id}/transfer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(currentApiKey ? { 'x-app-api-key': currentApiKey } : {})
        },
        body: JSON.stringify({
          targetEmail,
          actorUserId: user.id
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to transfer flipbook');
      }

      notify(
        'success',
        data.newlyCreated
          ? `Flipbook "${transferTarget.name}" transferred to ${targetEmail} (new account created)`
          : `Flipbook "${transferTarget.name}" successfully transferred to ${targetEmail}`
      );
      closeTransferModal();

      if (view === 'admin') {
        fetchAdminData();
      }
      if (user?.id) {
        fetchFlipbooks(user.id);
      }
    } catch (err: any) {
      notify('error', err.message || 'Failed to transfer flipbook');
    } finally {
      setTransferLoading(false);
    }
  };

  const renderTransferModal = () => {
    if (!transferTarget) return null;
    return (
      <div
        className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 animate-in fade-in duration-150"
        onClick={closeTransferModal}
      >
        <form
          onClick={(e) => e.stopPropagation()}
          onSubmit={handleTransferSubmit}
          className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <ArrowRightLeft className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Transfer Flipbook</h3>
                <p className="text-xs text-slate-500 truncate max-w-[220px]">{transferTarget.name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeTransferModal}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4 my-5">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <span className="text-slate-400 block text-[10px] uppercase font-mono tracking-wider mb-0.5">Current Owner</span>
              <span className="font-semibold text-slate-700 break-all">{transferTarget.owner_email || user?.email}</span>
            </div>

            <div>
              <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1.5">
                New Owner Email Address
              </label>
              <input
                type="email"
                required
                value={transferEmail}
                onChange={(e) => setTransferEmail(e.target.value)}
                placeholder="recipient@example.com"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                list="transfer-user-emails"
              />
              <datalist id="transfer-user-emails">
                {adminUsers
                  .filter((u) => u.email && u.email.toLowerCase() !== (transferTarget.owner_email || user?.email || '').toLowerCase())
                  .map((u) => (
                    <option key={u.id} value={u.email} label={`${u.email} (${u.role})`} />
                  ))}
              </datalist>
              <p className="text-[11px] text-slate-400 mt-1.5">
                Enter the email address of the recipient. If an account does not exist yet for this email, one will be created automatically.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={transferLoading}
              onClick={closeTransferModal}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={transferLoading || !transferEmail.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-50 transition-colors shadow-sm shadow-amber-600/20"
            >
              {transferLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRightLeft className="w-4 h-4" />}
              Transfer Ownership
            </button>
          </div>
        </form>
      </div>
    );
  };

  const openVersionHistory = async (flipbook: any) => {
    setVersionHistoryTarget(flipbook);
    setVersionHistoryData(null);
    setVersionHistoryLoading(true);
    try {
      const res = await fetch(`/api/flipbooks/${flipbook.id}/versions`);
      if (res.ok) {
        const data = await res.json();
        setVersionHistoryData(data);
      } else {
        const err = await res.json().catch(() => ({}));
        notify('error', err.error || 'Failed to load version history');
      }
    } catch (e) {
      console.error('Failed to load version history', e);
      notify('error', 'Failed to load version history');
    } finally {
      setVersionHistoryLoading(false);
    }
  };

  const closeVersionHistory = () => {
    if (restoringVersionId !== null) return;
    setVersionHistoryTarget(null);
    setVersionHistoryData(null);
  };

  const restoreFlipbookVersion = (version: { id: number; versionNumber: number; name: string }) => {
    if (!versionHistoryTarget) return;
    openConfirm({
      title: `Restore Version #${version.versionNumber}?`,
      message: `Your current live version of "${versionHistoryTarget.name}" will be backed up automatically first, and Version #${version.versionNumber} will become the live flipbook immediately.`,
      confirmText: `Restore Version #${version.versionNumber}`,
      cancelText: 'Cancel',
      onConfirm: async () => {
        setRestoringVersionId(version.id);
        try {
          const isAdminActing = Boolean(user?.impersonated) || isAdminRole(user?.role);
          const actorUserId = user?.impersonated
            ? (originalAdmin?.id ?? user.impersonatedByAdminId ?? null)
            : (isAdminRole(user?.role) ? user?.id ?? null : null);

          let currentApiKey = adminApiKey;
          if (isAdminActing && !currentApiKey) {
            try {
              const keyRes = await fetch('/api/admin/api-key');
              if (keyRes.ok) {
                const keyData = await keyRes.json();
                currentApiKey = keyData.apiKey || null;
                if (currentApiKey) setAdminApiKey(currentApiKey);
              }
            } catch {}
          }

          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (isAdminActing && currentApiKey) headers['x-app-api-key'] = currentApiKey;

          const res = await fetch(`/api/flipbooks/${versionHistoryTarget.id}/versions/${version.id}/restore`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              userId: user?.id,
              actorUserId
            })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok) {
            notify(
              'success',
              data.backupVersionNumber
                ? `Restored Version #${version.versionNumber}! Previous live copy was backed up as Version #${data.backupVersionNumber}.`
                : `Restored Version #${version.versionNumber} successfully!`
            );
            if (user?.id) fetchFlipbooks(user.id);
            if (view === 'admin') fetchAdminData();
            await openVersionHistory(versionHistoryTarget);
          } else {
            notify('error', data.error || 'Failed to restore version');
          }
        } catch (err) {
          console.error('Restore version failed', err);
          notify('error', 'Failed to restore version');
        } finally {
          setRestoringVersionId(null);
        }
      }
    });
  };

  const deleteFlipbookVersion = (version: { id: number; versionNumber: number }) => {
    if (!versionHistoryTarget) return;
    openConfirm({
      title: `Delete Version #${version.versionNumber}?`,
      message: `This will permanently remove the archived files for Version #${version.versionNumber}. Your current live flipbook will not be affected.`,
      confirmText: 'Delete Copy',
      cancelText: 'Cancel',
      tone: 'danger',
      onConfirm: async () => {
        setDeletingVersionId(version.id);
        try {
          const isAdminActing = Boolean(user?.impersonated) || isAdminRole(user?.role);
          const actorUserId = user?.impersonated
            ? (originalAdmin?.id ?? user.impersonatedByAdminId ?? null)
            : (isAdminRole(user?.role) ? user?.id ?? null : null);

          let currentApiKey = adminApiKey;
          if (isAdminActing && !currentApiKey) {
            try {
              const keyRes = await fetch('/api/admin/api-key');
              if (keyRes.ok) {
                const keyData = await keyRes.json();
                currentApiKey = keyData.apiKey || null;
                if (currentApiKey) setAdminApiKey(currentApiKey);
              }
            } catch {}
          }

          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (isAdminActing && currentApiKey) headers['x-app-api-key'] = currentApiKey;

          const res = await fetch(`/api/flipbooks/${versionHistoryTarget.id}/versions/${version.id}`, {
            method: 'DELETE',
            headers,
            body: JSON.stringify({ userId: user?.id, actorUserId })
          });
          if (res.ok) {
            notify('success', `Deleted archived Version #${version.versionNumber}`);
            if (user?.id) fetchFlipbooks(user.id);
            if (view === 'admin') fetchAdminData();
            await openVersionHistory(versionHistoryTarget);
          } else {
            const data = await res.json().catch(() => ({}));
            notify('error', data.error || 'Failed to delete archived version');
          }
        } catch (err) {
          console.error('Delete version failed', err);
          notify('error', 'Failed to delete archived version');
        } finally {
          setDeletingVersionId(null);
        }
      }
    });
  };

  const renderVersionHistoryModal = () => {
    if (!versionHistoryTarget) return null;
    const summary = versionHistoryData?.savingsSummary;
    const liveBook = versionHistoryData?.flipbook;
    const versions = versionHistoryData?.versions || [];

    return (
      <div
        className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50"
        onClick={closeVersionHistory}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <History className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 truncate">
                  Version History — {liveBook?.name || versionHistoryTarget.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Restore any previous copy with one click. Your QR code &amp; link stay the same.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeVersionHistory}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Close version history"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 overflow-y-auto space-y-4">
            {versionHistoryLoading ? (
              <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                <span className="text-xs">Loading previous copies...</span>
              </div>
            ) : (
              <>
                {summary && summary.accountTotalReplacements > 0 && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-emerald-950">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Account Printing Savings Analysis
                    </p>
                    <p className="text-xs sm:text-sm mt-1 leading-relaxed text-emerald-900">
                      You have replaced flipbooks/menus <span className="font-bold">{summary.accountTotalReplacements}</span>{' '}
                      {summary.accountTotalReplacements === 1 ? 'time' : 'times'} across your account — avoiding an estimated{' '}
                      <span className="font-bold">{summary.estimatedCopiesAvoided.toLocaleString()}</span> printed copies and saving roughly{' '}
                      <span className="font-bold">
                        {summary.currency} {Math.round(summary.estimatedCostSaved).toLocaleString()}
                      </span>{' '}
                      in printing expenses!
                    </p>
                  </div>
                )}

                {liveBook && (
                  <div className="flex items-center gap-4 p-3.5 rounded-xl border border-blue-200 bg-blue-50/50">
                    <img
                      src={liveBook.thumbnailUrl}
                      alt=""
                      className="w-14 h-16 object-cover rounded-lg border border-blue-200 bg-white shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-blue-600 text-white">
                          Current Live
                        </span>
                        <span className="text-xs font-semibold text-slate-900 truncate">{liveBook.name}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {liveBook.pageCount} {liveBook.pageCount === 1 ? 'page' : 'pages'} • Replaced {liveBook.replacementCount}{' '}
                        {liveBook.replacementCount === 1 ? 'time' : 'times'} • Updated {formatDashboardDate(liveBook.updatedAt)}
                      </p>
                    </div>
                  </div>
                )}

                {versions.length === 0 ? (
                  <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                    <History className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-600">No previous copies saved yet</p>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                      Whenever you replace this flipbook&apos;s PDF, the outgoing copy will automatically be saved here so you can roll back anytime.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      Saved Previous Copies ({versions.length})
                    </p>
                    {versions.map((ver) => (
                      <div
                        key={ver.id}
                        className="flex flex-col sm:flex-row sm:items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <img
                            src={ver.thumbnailUrl}
                            alt=""
                            className="w-12 h-14 object-cover rounded-lg border border-slate-200 bg-slate-50 shrink-0"
                            loading="lazy"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 text-slate-700">
                                Version #{ver.versionNumber}
                              </span>
                              <span className="text-xs font-semibold text-slate-900 truncate">{ver.name}</span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {ver.pageCount} {ver.pageCount === 1 ? 'page' : 'pages'} • {new Date(ver.createdAt).toLocaleString()}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                              {ver.changeNote}
                              {ver.createdByEmail ? ` • by ${ver.createdByName || ver.createdByEmail}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            disabled={restoringVersionId !== null}
                            onClick={() => restoreFlipbookVersion(ver)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                          >
                            {restoringVersionId === ver.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="w-3.5 h-3.5" />
                            )}
                            Restore
                          </button>
                          <button
                            type="button"
                            disabled={deletingVersionId === ver.id || restoringVersionId !== null}
                            onClick={() => deleteFlipbookVersion(ver)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            title="Delete archived copy"
                          >
                            {deletingVersionId === ver.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/70 flex justify-end">
            <button
              type="button"
              onClick={closeVersionHistory}
              className="px-4 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  };

  const sendAnalytics = (flipbookId: string, payload: { durationMs: number; pagesViewed: number; completed: boolean; countView?: boolean; sessionDurationMs?: number; sessionPagesViewed?: number }) => {
    const url = `/api/flipbooks/${flipbookId}/analytics`;
    const body = JSON.stringify(payload);
    try {
      if (navigator.sendBeacon) {
        const blob = new Blob([body], { type: 'application/json' });
        const ok = navigator.sendBeacon(url, blob);
        if (ok) return;
      }
    } catch (e) {
      // ignore and fallback to fetch
    }
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true
    }).catch(() => {});
  };

  const sendHeartbeat = () => {
    if (!currentFlipbook || !analyticsRef.current || analyticsSentRef.current) return;
    const session = analyticsRef.current;
    const now = Date.now();
    const durationMs = Math.max(0, now - session.lastSentAt);
    const pagesDelta = Math.max(0, session.pagesViewed.size - session.lastSentPages);
    const shouldCountInitialView = !session.viewCounted && (durationMs >= 5000 || session.pagesViewed.size > 0);
    if (!shouldCountInitialView && durationMs < 5000 && pagesDelta === 0) return;
    session.lastSentAt = now;
    session.lastSentPages = session.pagesViewed.size;
    if (shouldCountInitialView) {
      session.viewCounted = true;
      sendAnalytics(currentFlipbook.id, {
        durationMs,
        pagesViewed: pagesDelta,
        completed: false,
        countView: true,
        sessionDurationMs: Math.max(0, now - session.sessionStart),
        sessionPagesViewed: session.pagesViewed.size
      });
      return;
    }
    sendAnalytics(currentFlipbook.id, { durationMs, pagesViewed: pagesDelta, completed: false, countView: false });
  };

  const flushAnalytics = () => {
    if (!currentFlipbook || !analyticsRef.current || analyticsSentRef.current) return;
    const session = analyticsRef.current;
    const now = Date.now();
    const durationMs = Math.max(0, now - session.lastSentAt);
    const pagesDelta = Math.max(0, session.pagesViewed.size - session.lastSentPages);
    const completed = session.lastPage >= Math.max(0, viewerPageCount - 1);
    const shouldCountView = !session.viewCounted;
    session.viewCounted = true;
    analyticsSentRef.current = true;
    sendAnalytics(currentFlipbook.id, {
      durationMs,
      pagesViewed: pagesDelta,
      completed,
      countView: shouldCountView,
      sessionDurationMs: Math.max(0, now - session.sessionStart),
      sessionPagesViewed: session.pagesViewed.size
    });
  };

  const handleTouchStartCapture = (e: React.TouchEvent) => {
    if (e.touches.length >= 2) {
      if (pinchReleaseTimerRef.current !== null) {
        window.clearTimeout(pinchReleaseTimerRef.current);
        pinchReleaseTimerRef.current = null;
      }
      const dist = getTouchDistance(e.touches);
      pinchStartRef.current = { distance: dist, zoom };
      setTouchStartDist(dist);
      setTouchStartZoom(zoom);
      touchSwipeStartRef.current = null;
      touchPanStartRef.current = null;
      isViewerPanningRef.current = false;
      setIsViewerPanning(false);
      setPinchLock(true);
      blockFlipGestureEvent(e);
      return;
    }

    if (isPageDragAllowedForZoom(zoom)) {
      syncPageFlipSettings();
      const ui = flipBookRef.current?.pageFlip?.()?.getUI?.();
      if (ui) ui.touchPoint = null;
    }
  };

  const handleTouchMoveCapture = (e: React.TouchEvent) => {
    if (isPinchingRef.current || e.touches.length >= 2) {
      if (e.touches.length >= 2) {
        const pinchStart = pinchStartRef.current || { distance: getTouchDistance(e.touches), zoom };
        pinchStartRef.current = pinchStart;
        const dist = getTouchDistance(e.touches);
        const scale = dist / pinchStart.distance;
        const nextZoom = Math.min(Math.max(0.5, pinchStart.zoom * scale), 3);
        setZoom(nextZoom);
        if (viewerSettings.flipMode !== 'scroll') {
          setViewerPan((pan) => clampPanForZoom(pan, nextZoom));
        }
      }
      blockFlipGestureEvent(e);
      return;
    }

    if (isPageDragAllowedForZoom(zoom) && isViewerPanningRef.current) {
      const ui = flipBookRef.current?.pageFlip?.()?.getUI?.();
      if (ui) ui.touchPoint = null;
    }
  };

  const handleTouchEndCapture = (e: React.TouchEvent) => {
    if (isPinchingRef.current) {
      touchSwipeStartRef.current = null;
      touchPanStartRef.current = null;
      setTouchStartDist(null);
      if (e.touches.length < 2) {
        pinchStartRef.current = null;
        if (pinchReleaseTimerRef.current !== null) {
          window.clearTimeout(pinchReleaseTimerRef.current);
        }
        pinchReleaseTimerRef.current = window.setTimeout(() => {
          setPinchLock(false);
          pinchReleaseTimerRef.current = null;
        }, 180);
      }
      blockFlipGestureEvent(e);
      return;
    }

    if (isPageDragAllowedForZoom(zoom)) {
      const ui = flipBookRef.current?.pageFlip?.()?.getUI?.();
      if (ui) ui.touchPoint = null;
    }
  };

  const handleViewerDoubleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleDoubleTapZoom();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (viewerSettings.flipMode === 'scroll' || isPinchingRef.current) return;
    touchSwipeStartRef.current = null;
    touchPanStartRef.current = null;
    suppressTouchEndRef.current = false;
    hasPannedRef.current = false;

    if (e.touches.length === 1) {
      if (isPageDragAllowedForZoom(zoom)) {
        const target = e.target as HTMLElement | null;
        if (target?.closest('button, a, input, select, textarea, audio, video')) return;
        isViewerPanningRef.current = true;
        setIsViewerPanning(true);
        touchPanStartRef.current = {
          pointerX: e.touches[0].clientX,
          pointerY: e.touches[0].clientY,
          panX: viewerPanRef.current.x,
          panY: viewerPanRef.current.y
        };
        const ui = flipBookRef.current?.pageFlip?.()?.getUI?.();
        if (ui) ui.touchPoint = null;
      } else if (viewerSettings.flipMode === 'slide' && allowsSwipeNavigation()) {
        touchSwipeStartRef.current = {
          x: e.touches[0].pageX,
          y: e.touches[0].pageY
        };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (viewerSettings.flipMode === 'scroll' || isPinchingRef.current) return;
    if (e.touches.length === 1 && isViewerPanningRef.current && touchPanStartRef.current) {
      const dx = e.touches[0].clientX - touchPanStartRef.current.pointerX;
      const dy = e.touches[0].clientY - touchPanStartRef.current.pointerY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        hasPannedRef.current = true;
      }
      const targetX = touchPanStartRef.current.panX + dx;
      const targetY = touchPanStartRef.current.panY + dy;
      setViewerPan(clampPanForZoom({ x: targetX, y: targetY }, zoom));
      if (e.cancelable) {
        e.preventDefault();
      }
      return;
    }
    if (e.touches.length === 2 && touchStartDist !== null) {
      const dist = Math.hypot(
        e.touches[0].pageX - e.touches[1].pageX,
        e.touches[0].pageY - e.touches[1].pageY
      );
      const scale = dist / touchStartDist;
      const nextZoom = Math.min(Math.max(0.5, touchStartZoom * scale), 3);
      setZoom(nextZoom);
      setViewerPan((pan) => clampPanForZoom(pan, nextZoom));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (isPinchingRef.current) return;

    if (touchPanStartRef.current) {
      touchPanStartRef.current = null;
      isViewerPanningRef.current = false;
      setIsViewerPanning(false);
      const ui = flipBookRef.current?.pageFlip?.()?.getUI?.();
      if (ui) ui.touchPoint = null;
      if (hasPannedRef.current) {
        hasPannedRef.current = false;
        lastTapRef.current = null;
        touchSwipeStartRef.current = null;
        suppressTouchEndRef.current = true;
        return;
      }
    }

    if (e.changedTouches.length === 1 && viewerSettings.flipMode !== 'scroll') {
      const touch = e.changedTouches[0];
      const now = Date.now();
      const lastTap = lastTapRef.current;
      const distance = lastTap
        ? Math.hypot(touch.pageX - lastTap.x, touch.pageY - lastTap.y)
        : Number.POSITIVE_INFINITY;
      const isDoubleTap =
        !!lastTap &&
        now - lastTap.time <= DOUBLE_TAP_MAX_DELAY_MS &&
        distance <= DOUBLE_TAP_MAX_DISTANCE_PX;

      if (isDoubleTap) {
        toggleDoubleTapZoom();
        lastTapRef.current = null;
        touchSwipeStartRef.current = null;
        suppressTouchEndRef.current = true;
        e.preventDefault();
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation?.();
        return;
      }

      lastTapRef.current = { time: now, x: touch.pageX, y: touch.pageY };
    }

    if (suppressTouchEndRef.current) {
      suppressTouchEndRef.current = false;
      touchSwipeStartRef.current = null;
      return;
    }

    const swipeStart = touchSwipeStartRef.current;
    if (
      viewerSettings.flipMode === 'slide' &&
      allowsSwipeNavigation() &&
      touchStartDist === null &&
      swipeStart &&
      e.changedTouches.length > 0
    ) {
      const touch = e.changedTouches[0];
      const deltaX = touch.pageX - swipeStart.x;
      const deltaY = touch.pageY - swipeStart.y;
      if (Math.abs(deltaX) >= SWIPE_NAVIGATION_THRESHOLD_PX && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
        if (deltaX < 0) {
          handleNext();
        } else {
          handlePrev();
        }
      }
    }
    touchSwipeStartRef.current = null;
    setTouchStartDist(null);
  };

  useEffect(() => {
    if (view === 'viewer' && currentFlipbook) {
      const nextSettings = normalizeFlipbookSettings(currentFlipbook.settings);
      setViewerSettings(nextSettings);
      setCurrentPage(0);
      setPageInput('1');
      setZoom(clamp(Number(nextSettings.defaultZoom) || DEFAULT_VIEWER_ZOOM, 0.5, 3));
      setViewerPan({ x: 0, y: 0 });
      setPinchLock(false);
      pinchStartRef.current = null;
      touchSwipeStartRef.current = null;
      lastTapRef.current = null;
      suppressTouchEndRef.current = false;
      setIsSearchOpen(false);
      setSearchQuery('');
    }
  }, [view, currentFlipbook?.id, currentFlipbook?.settings]);

  useEffect(() => {
    return () => {
      if (pinchReleaseTimerRef.current !== null) {
        window.clearTimeout(pinchReleaseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!viewerSettings.showSearch) {
      setIsSearchOpen(false);
    }
  }, [viewerSettings.showSearch]);

  useEffect(() => {
    if (!viewerSettings.showShare) {
      setShareOpen(false);
    }
  }, [viewerSettings.showShare]);

  useEffect(() => {
    const body = document.body;
    if (view === 'viewer') {
      body.classList.add('viewer-lock');
    } else {
      body.classList.remove('viewer-lock');
    }
    return () => body.classList.remove('viewer-lock');
  }, [view]);

  useEffect(() => {
    if (view !== 'viewer') return;
    if (viewerSettings.flipMode === 'flip') {
      flipBookRef.current?.pageFlip()?.turnToPage(currentPage);
    }
    if (viewerSettings.flipMode === 'scroll') {
      const target = scrollPageRefs.current[currentPage];
      target?.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }, [viewerSettings.flipMode, view]);

  useEffect(() => {
    if (view === 'viewer') {
      setPageInput(String(currentPage + 1));
    }
  }, [currentPage, view]);

    useEffect(() => {
      if (view === 'viewer' && currentFlipbook) {
        const now = Date.now();
        analyticsRef.current = {
          sessionStart: now,
          pagesViewed: new Set([0]),
          lastPage: 0,
          lastSentAt: now,
          lastSentPages: 0,
          viewCounted: false
        };
        analyticsSentRef.current = false;
        return () => {
          flushAnalytics();
        };
      }
      return;
    }, [view, currentFlipbook?.id, viewerPageCount]);

    useEffect(() => {
      if (view !== 'viewer' || !currentFlipbook) return;
      const handlePageHide = () => flushAnalytics();
      const handleVisibility = () => {
        if (document.visibilityState === 'hidden') {
          sendHeartbeat();
        }
      };
      window.addEventListener('pagehide', handlePageHide);
      window.addEventListener('beforeunload', handlePageHide);
      document.addEventListener('visibilitychange', handleVisibility);
      return () => {
        window.removeEventListener('pagehide', handlePageHide);
        window.removeEventListener('beforeunload', handlePageHide);
        document.removeEventListener('visibilitychange', handleVisibility);
      };
    }, [view, currentFlipbook?.id, viewerPageCount]);

    useEffect(() => {
      if (view !== 'viewer' || !currentFlipbook) return;
      const timeoutId = window.setTimeout(() => {
        sendHeartbeat();
      }, 5000);
      return () => {
        window.clearTimeout(timeoutId);
      };
    }, [view, currentFlipbook?.id, viewerPageCount]);

    useEffect(() => {
      if (view !== 'viewer' || !currentFlipbook) return;
      const intervalId = window.setInterval(() => {
        sendHeartbeat();
      }, 15000);
      return () => {
        window.clearInterval(intervalId);
      };
    }, [view, currentFlipbook?.id, viewerPageCount]);

    useEffect(() => {
      if (view !== 'viewer' || !currentFlipbook) return;
      let active = true;
      const sendPresence = async () => {
        try {
          const res = await fetch(`/api/flipbooks/${currentFlipbook.id}/presence`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ viewerId: getViewerSessionId() })
          });
          if (res.ok) {
            const data = await res.json();
            if (active && typeof data.count === 'number') {
              setLiveViewers(data.count);
            }
          }
        } catch (err) {
          // ignore presence failures
        }
      };
      sendPresence();
      const intervalId = window.setInterval(sendPresence, 10000);
      return () => {
        active = false;
        window.clearInterval(intervalId);
      };
    }, [view, currentFlipbook?.id]);

  useEffect(() => {
    if (view !== 'viewer' || viewerSettings.flipMode !== 'scroll') return;
    const root = scrollContainerRef.current;
    const elements = scrollPageRefs.current;
    if (!root || elements.length === 0) return;
    scrollVisibilityRef.current.clear();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const idx = Number(entry.target.getAttribute('data-page-index'));
          if (Number.isNaN(idx)) return;
          if (entry.isIntersecting) {
            scrollVisibilityRef.current.set(idx, entry.intersectionRatio);
          } else {
            scrollVisibilityRef.current.delete(idx);
          }
        });

        let activeIndex = -1;
        let bestRatio = -1;
        scrollVisibilityRef.current.forEach((ratio, idx) => {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            activeIndex = idx;
          }
        });

        if (activeIndex !== -1) {
          setCurrentPage((prev) => (prev === activeIndex ? prev : activeIndex));
        }
      },
      { root, threshold: [0.1, 0.2, 0.35, 0.5, 0.75] }
    );

    elements.forEach((el) => el && observer.observe(el));
    return () => {
      observer.disconnect();
      scrollVisibilityRef.current.clear();
    };
  }, [view, viewerSettings.flipMode, currentFlipbook?.id, isMobile]);

  useEffect(() => {
    if (view !== 'viewer' || !analyticsRef.current) return;
    analyticsRef.current.pagesViewed.add(currentPage);
    analyticsRef.current.lastPage = Math.max(analyticsRef.current.lastPage, currentPage);
  }, [currentPage, view]);

  useEffect(() => {
    if (view !== 'viewer') return;
    if (viewerSettings.flipMode === 'flip' || viewerSettings.flipMode === 'scroll') return;
    playFlipSound();
  }, [currentPage, view, viewerSettings.flipMode, viewerSettings.soundEnabled]);

  useEffect(() => {
    return () => {
      if (flipSoundTimerRef.current) {
        window.clearTimeout(flipSoundTimerRef.current);
      }
    };
  }, []);

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query || !currentFlipbook) return [];
    const results: { pageIndex: number; snippet: string }[] = [];
    const texts = currentFlipbook.texts || [];
    const textEdits = currentFlipbook.textEdits || [];
    const pageCount = Math.max(texts.length, currentFlipbook.pages?.length || 0);
    Array.from({ length: pageCount }).forEach((_, index) => {
      const editText = textEdits
        .filter((edit: MenuTextEdit) => edit.pageIndex === index)
        .map((edit: MenuTextEdit) => edit.text)
        .join(' ');
      const text = `${texts[index] || ''} ${editText}`.trim();
      const normalized = (text || '').toLowerCase();
      const matchIndex = normalized.indexOf(query);
      if (matchIndex !== -1) {
        const start = Math.max(0, matchIndex - 35);
        const end = Math.min(text.length, matchIndex + query.length + 35);
        const snippet = text.slice(start, end).replace(/\s+/g, ' ');
        results.push({ pageIndex: index, snippet });
      }
    });
    return results.slice(0, 20);
  }, [searchQuery, currentFlipbook]);

  const createOverlayId = () => {
    try {
      if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
        return crypto.randomUUID();
      }
    } catch (e) {
      // ignore and fallback
    }
    return Math.random().toString(36).substring(2, 10);
  };

  const normalizeTextEdit = (edit: any): MenuTextEdit => ({
    id: edit?.id || createOverlayId(),
    pageIndex: Number(edit?.pageIndex) || 0,
    originalText: String(edit?.originalText || ''),
    text: String(edit?.text || edit?.originalText || ''),
    x: clamp(Number(edit?.x) || 0, 0, 1),
    y: clamp(Number(edit?.y) || 0, 0, 1),
    w: clamp(Number(edit?.w) || 0.08, 0.005, 1),
    h: clamp(Number(edit?.h) || 0.025, 0.005, 1),
    align: ['left', 'center', 'right'].includes(edit?.align) ? edit.align : 'left',
    color: typeof edit?.color === 'string' ? edit.color : '#111827',
    backgroundColor: typeof edit?.backgroundColor === 'string' ? edit.backgroundColor : '#ffffff',
    fontWeight: Number(edit?.fontWeight) || 500,
    fontFamily: normalizeMenuTextFontFamily(edit?.fontFamily || edit?.detectedFontFamily),
    fontSize: Number(edit?.fontSize) > 0 ? Number(edit.fontSize) : undefined,
    detectedFontFamily: typeof edit?.detectedFontFamily === 'string' ? edit.detectedFontFamily : undefined,
    detectedFontSize: Number(edit?.detectedFontSize) > 0 ? Number(edit.detectedFontSize) : undefined,
    sourcePageWidth: Number(edit?.sourcePageWidth) > 0 ? Number(edit.sourcePageWidth) : undefined,
    sourcePageHeight: Number(edit?.sourcePageHeight) > 0 ? Number(edit.sourcePageHeight) : undefined,
    type: ['name', 'price', 'other'].includes(edit?.type) ? edit.type : 'other',
    source: edit?.source,
    matchConfidence: Number(edit?.matchConfidence) > 0 ? Number(edit.matchConfidence) : undefined,
    matchReason: typeof edit?.matchReason === 'string' ? edit.matchReason : undefined,
    matchMethod: edit?.matchMethod === 'ocr-ai' || edit?.matchMethod === 'manual' ? edit.matchMethod : undefined
  });

  const getPageTextCandidates = (page: any, pageIndex: number): TextCandidate[] => {
    const rawBlocks = Array.isArray(page?.ocr) && page.ocr.length > 0
      ? page.ocr
      : Array.isArray(page?.textBlocks)
      ? page.textBlocks
      : [];
    const pageWidth = Number(page?.width) || undefined;
    const pageHeight = Number(page?.height) || undefined;
    return rawBlocks
      .map((block: any, index: number) => {
        const text = String(block?.text || '').trim();
        if (!text) return null;
        const x = clamp(Number(block?.x) || 0, 0, 1);
        const y = clamp(Number(block?.y) || 0, 0, 1);
        const w = clamp(Number(block?.w) || 0, 0, 1);
        const h = clamp(Number(block?.h) || 0, 0, 1);
        const detectedFontSize = Number(block?.fontSize) > 0
          ? Number(block.fontSize)
          : pageHeight
          ? Math.round(h * pageHeight * 0.72)
          : undefined;
        if (w <= 0.002 || h <= 0.002) return null;
        return {
          id: `${pageIndex}-${index}-${text}`,
          pageIndex,
          text,
          x,
          y,
          w,
          h,
          confidence: block?.confidence ?? null,
          fontFamily: typeof block?.fontFamily === 'string' ? block.fontFamily : undefined,
          fontName: typeof block?.fontName === 'string' ? block.fontName : undefined,
          fontSize: detectedFontSize,
          pageWidth,
          pageHeight,
          source: block?.source || page?.ocrSource || 'pdf'
        };
      })
      .filter(Boolean) as TextCandidate[];
  };

  const createTextEditFromCandidate = (candidate: TextCandidate) => {
    const existing = creatorTextEdits.find((edit) =>
      edit.pageIndex === candidate.pageIndex &&
      edit.originalText === candidate.text &&
      Math.abs(edit.x - candidate.x) < 0.005 &&
      Math.abs(edit.y - candidate.y) < 0.005
    );
    if (existing) {
      setSelectedTextEditId(existing.id);
      return;
    }

    const isPrice = PRICE_PATTERN.test(candidate.text);
    const detectedFontFamily = candidate.fontFamily || candidate.fontName;
    const detectedFontSize = Number(candidate.fontSize) > 0 ? Number(candidate.fontSize) : undefined;
    const aiMatch = inferAiTextFontMatch(candidate, candidate.text, availableMenuFonts);
    const newEdit: MenuTextEdit = {
      id: createOverlayId(),
      pageIndex: candidate.pageIndex,
      originalText: candidate.text,
      text: candidate.text,
      x: candidate.x,
      y: candidate.y,
      w: Math.max(candidate.w, isPrice ? 0.045 : 0.06),
      h: Math.max(candidate.h * 1.15, 0.018),
      align: aiMatch.align,
      color: '#111827',
      backgroundColor: '#ffffff',
      fontWeight: aiMatch.fontWeight,
      fontFamily: aiMatch.fontFamily,
      fontSize: aiMatch.fontSize || detectedFontSize,
      detectedFontFamily,
      detectedFontSize,
      sourcePageWidth: candidate.pageWidth,
      sourcePageHeight: candidate.pageHeight,
      type: aiMatch.type || (isPrice ? 'price' : 'name'),
      source: candidate.source,
      matchConfidence: aiMatch.confidence,
      matchReason: aiMatch.reason,
      matchMethod: 'ocr-ai'
    };
    loadGoogleFontFamilies([newEdit.fontFamily]);
    if (commitTextEditChange((prev) => [...prev, newEdit])) {
      setSelectedTextEditId(newEdit.id);
    }
  };

  const findTextCandidateForEdit = (edit: MenuTextEdit) => {
    const page = pages[edit.pageIndex];
    if (!page) return null;
    return getPageTextCandidates(page, edit.pageIndex).find((candidate) =>
      candidate.text === edit.originalText &&
      Math.abs(candidate.x - edit.x) < 0.01 &&
      Math.abs(candidate.y - edit.y) < 0.01
    ) || null;
  };

  const applyAiTextMatch = (edit: MenuTextEdit) => {
    const candidate = findTextCandidateForEdit(edit);
    if (!candidate) {
      notify('info', 'No OCR source box found for this text edit.');
      return;
    }
    const match = inferAiTextFontMatch(candidate, edit.text || edit.originalText, availableMenuFonts);
    loadGoogleFontFamilies([match.fontFamily]);
    updateTextEdit(edit.id, {
      fontFamily: match.fontFamily,
      fontSize: match.fontSize,
      fontWeight: match.fontWeight,
      align: match.align,
      type: match.type,
      matchConfidence: match.confidence,
      matchReason: match.reason,
      matchMethod: 'ocr-ai'
    });
    notify('success', `AI matched ${match.fontFamily}${match.fontSize ? ` at ${Math.round(match.fontSize)}px` : ''}`);
  };

  const updateTextEdit = (id: string, updates: Partial<MenuTextEdit>) => {
    commitTextEditChange((prev) => prev.map((edit) => edit.id === id ? { ...edit, ...updates } : edit));
  };

  const getResizedTextEdit = (session: TextEditResizeSession, clientX: number, clientY: number): MenuTextEdit => {
    const dx = (clientX - session.startClientX) / Math.max(1, session.pageWidth);
    const dy = (clientY - session.startClientY) / Math.max(1, session.pageHeight);
    const start = session.startEdit;
    let x = start.x;
    let y = start.y;
    let w = start.w;
    let h = start.h;

    if (session.handle.includes('e')) {
      w = clamp(start.w + dx, TEXT_EDIT_MIN_WIDTH, 1 - start.x);
    }
    if (session.handle.includes('s')) {
      h = clamp(start.h + dy, TEXT_EDIT_MIN_HEIGHT, 1 - start.y);
    }
    if (session.handle.includes('w')) {
      const maxX = start.x + start.w - TEXT_EDIT_MIN_WIDTH;
      x = clamp(start.x + dx, 0, maxX);
      w = clamp(start.w + (start.x - x), TEXT_EDIT_MIN_WIDTH, 1 - x);
    }
    if (session.handle.includes('n')) {
      const maxY = start.y + start.h - TEXT_EDIT_MIN_HEIGHT;
      y = clamp(start.y + dy, 0, maxY);
      h = clamp(start.h + (start.y - y), TEXT_EDIT_MIN_HEIGHT, 1 - y);
    }

    return {
      ...start,
      x,
      y,
      w,
      h,
      matchMethod: start.matchMethod === 'ocr-ai' ? 'manual' : start.matchMethod
    };
  };

  const startTextEditResize = (
    edit: MenuTextEdit,
    handle: TextEditResizeHandle,
    event: React.PointerEvent<HTMLElement>
  ) => {
    if (!textEditMode) return;
    const pageElement = (event.currentTarget as HTMLElement).closest('.page-content') as HTMLElement | null;
    const pageRect = pageElement?.getBoundingClientRect();
    if (!pageRect || pageRect.width <= 0 || pageRect.height <= 0) return;

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setSelectedTextEditId(edit.id);

    const startEdits = cloneMenuTextEdits(textEditsRef.current);
    const session: TextEditResizeSession = {
      editId: edit.id,
      handle,
      startClientX: event.clientX,
      startClientY: event.clientY,
      pageWidth: pageRect.width,
      pageHeight: pageRect.height,
      startEdit: { ...edit },
      startEdits
    };
    textEditResizeRef.current = session;
    const previousCursor = document.body.style.cursor;
    document.body.style.cursor = event.currentTarget.style.cursor || 'nwse-resize';

    const applyResize = (clientX: number, clientY: number) => {
      const activeSession = textEditResizeRef.current;
      if (!activeSession) return;
      const resizedEdit = getResizedTextEdit(activeSession, clientX, clientY);
      replaceCreatorTextEdits(activeSession.startEdits.map((item) =>
        item.id === activeSession.editId ? resizedEdit : item
      ));
    };

    const onMove = (moveEvent: PointerEvent) => {
      moveEvent.preventDefault();
      applyResize(moveEvent.clientX, moveEvent.clientY);
    };

    const finishResize = () => {
      const activeSession = textEditResizeRef.current;
      textEditResizeRef.current = null;
      document.body.style.cursor = previousCursor;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finishResize);
      window.removeEventListener('pointercancel', finishResize);
      if (!activeSession) return;
      const current = cloneMenuTextEdits(textEditsRef.current);
      if (!haveMenuTextEditsChanged(activeSession.startEdits, current)) return;
      setTextEditUndoStack((stack) => [
        ...stack.slice(-(MAX_TEXT_EDIT_HISTORY - 1)),
        cloneMenuTextEdits(activeSession.startEdits)
      ]);
      setTextEditRedoStack([]);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finishResize);
    window.addEventListener('pointercancel', finishResize);
  };

  const removeTextEdit = (id: string) => {
    commitTextEditChange((prev) => prev.filter((edit) => edit.id !== id));
    setSelectedTextEditId((current) => current === id ? null : current);
  };

  const selectedTextEdit = creatorTextEdits.find((edit) => edit.id === selectedTextEditId) || null;

  const handleOverlayPointerDown = (pageIndex: number, e: React.PointerEvent<HTMLDivElement>) => {
    if (overlayMode !== 'draw') return;
    if (!overlayUrl.trim()) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const startX = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const startY = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    setOverlayDraft({ pageIndex, startX, startY, endX: startX, endY: startY });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleOverlayPointerMove = (pageIndex: number, e: React.PointerEvent<HTMLDivElement>) => {
    if (!overlayDraft || overlayDraft.pageIndex !== pageIndex) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const endX = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const endY = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    setOverlayDraft({ ...overlayDraft, endX, endY });
  };

  const handleOverlayPointerUp = (pageIndex: number, e: React.PointerEvent<HTMLDivElement>) => {
    if (!overlayDraft || overlayDraft.pageIndex !== pageIndex) return;
    const { startX, startY, endX, endY } = overlayDraft;
    const x = Math.min(startX, endX);
    const y = Math.min(startY, endY);
    const w = Math.abs(endX - startX);
    const h = Math.abs(endY - startY);
    setOverlayDraft(null);
    if (w < 0.02 || h < 0.02) return;
    const newOverlay: OverlayItem = {
      id: createOverlayId(),
      pageIndex,
      type: overlayType,
      url: overlayUrl.trim(),
      title: overlayTitle.trim() || undefined,
      x,
      y,
      w,
      h
    };
    setCreatorOverlays((prev) => [...prev, newOverlay]);
    setOverlayMode('idle');
  };

  const removeOverlay = (id: string) => {
    setCreatorOverlays((prev) => prev.filter((overlay) => overlay.id !== id));
  };

  const switchCreatorWorkspace = (workspace: CreatorWorkspace) => {
    if (workspace === 'text' && !canUserEditPdfDirectly(user)) {
      notify('error', 'Edit PDF directly is not included in your current plan. Upgrade in Seamless QR Code to use it.');
      return;
    }
    setCreatorWorkspace(workspace);
    if (workspace === 'text') {
      setTextEditMode(true);
      setOverlayMode('idle');
      setOverlayDraft(null);
    } else {
      setTextEditMode(false);
      setSelectedTextEditId(null);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupLoading(true);
    setSetupError('');
    try {
      const res = await fetch('/api/setup/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(setupData)
      });
      const data = await res.json();
      if (res.ok) {
        setIsConfigured(true);
        setView('auth');
      } else {
        setSetupError(data.error);
      }
    } catch (e) {
      setSetupError("Failed to connect to server");
    } finally {
      setSetupLoading(false);
    }
  };

  if (view === 'setup') {
    return (
        <div className="min-h-screen bg-transparent flex items-center justify-center p-6">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-md w-full bg-white/90 border border-slate-200/60 rounded-3xl p-8 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl"
          >
          <div className="flex flex-col items-center mb-8">
            <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center mb-4">
              <Plus className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Database Setup</h1>
            <p className="text-slate-500 text-sm mt-1 text-center">Configure your MySQL database to get started</p>
            
            <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-xl w-full flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 uppercase font-mono tracking-widest">Your App URL</span>
                <span className="text-xs text-slate-600 truncate max-w-[200px]">{window.location.origin}</span>
              </div>
              <button 
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(window.location.origin)
                    .catch(err => console.error("Clipboard copy failed:", err));
                }}
                className="p-2 hover:bg-slate-200 rounded-lg transition-colors text-slate-400 hover:text-blue-600"
                title="Copy URL"
              >
                <LinkIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          <form onSubmit={handleSetup} className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Host</label>
              <input 
                type="text" 
                required
                value={setupData.host}
                onChange={(e) => setSetupData({ ...setupData, host: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-600 transition-colors text-slate-900"
                placeholder="localhost"
              />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Database Name</label>
              <input 
                type="text" 
                required
                value={setupData.database}
                onChange={(e) => setSetupData({ ...setupData, database: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-600 transition-colors text-slate-900"
                placeholder="flipbook_db"
              />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Storage Path (Absolute)</label>
              <input 
                type="text" 
                required
                value={setupData.storagePath}
                onChange={(e) => setSetupData({ ...setupData, storagePath: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-600 transition-colors text-slate-900"
                placeholder="/home/USERNAME/storage/flipbooks"
              />
              <p className="text-[10px] text-slate-400 mt-1 ml-1 italic">Recommended: outside your public web folder</p>
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Username</label>
              <input 
                type="text" 
                required
                value={setupData.user}
                onChange={(e) => setSetupData({ ...setupData, user: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-600 transition-colors text-slate-900"
                placeholder="root"
              />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Password</label>
              <input 
                type="password" 
                value={setupData.password}
                onChange={(e) => setSetupData({ ...setupData, password: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-600 transition-colors text-slate-900"
                placeholder="••••••••"
              />
            </div>

            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between mb-4">
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-slate-900">Seamless Qr Code SSO</span>
                  <span className="text-[10px] text-slate-500">Enable Single Sign-On integration</span>
                </div>
                <button 
                  type="button"
                  onClick={() => setSetupData({ ...setupData, ssoEnabled: !setupData.ssoEnabled })}
                  className={cn(
                    "w-10 h-5 rounded-full transition-colors relative",
                    setupData.ssoEnabled ? "bg-blue-600" : "bg-slate-200"
                  )}
                >
                  <div className={cn(
                    "absolute top-1 w-3 h-3 bg-white rounded-full transition-all",
                    setupData.ssoEnabled ? "left-6" : "left-1"
                  )} />
                </button>
              </div>

              {setupData.ssoEnabled && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="space-y-4 overflow-hidden"
                >
                  <div>
                    <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Biolinks URL</label>
                    <input 
                      type="url" 
                      required={setupData.ssoEnabled}
                      value={setupData.biolinksUrl}
                      onChange={(e) => setSetupData({ ...setupData, biolinksUrl: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-600 transition-colors text-slate-900"
                      placeholder="https://biolink.example.com"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5 ml-1">SSO Website ID</label>
                    <input 
                      type="text" 
                      required={setupData.ssoEnabled}
                      value={setupData.ssoWebsiteId}
                      onChange={(e) => setSetupData({ ...setupData, ssoWebsiteId: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-600 transition-colors text-slate-900"
                      placeholder="flipbook"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5 ml-1">API Key</label>
                    <input 
                      type="password" 
                      required={setupData.ssoEnabled}
                      value={setupData.biolinksApiKey}
                      onChange={(e) => setSetupData({ ...setupData, biolinksApiKey: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-600 transition-colors text-slate-900"
                      placeholder="Your Seamless Qr Code API Key"
                    />
                  </div>

                  <div className="p-4 bg-blue-50 border border-blue-100 rounded-2xl">
                    <label className="block text-[10px] font-mono text-blue-600 uppercase tracking-widest mb-2">Your App API Key (Paste this into Seamless Qr Code)</label>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 bg-white px-3 py-2 rounded-lg text-xs font-mono text-blue-600 break-all border border-blue-100">
                        {setupData.appApiKey}
                      </code>
                      <button 
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(setupData.appApiKey)
                            .then(() => notify('success', "API Key copied!"))
                            .catch(err => console.error("Clipboard copy failed:", err));
                        }}
                        className="p-2 hover:bg-blue-100 rounded-lg transition-colors text-blue-600"
                        title="Copy to clipboard"
                      >
                        <LinkIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>

            {setupError && (
              <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 text-xs">
                {setupError}
              </div>
            )}

            <button 
              disabled={setupLoading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-all active:scale-[0.98] mt-2 flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20"
            >
              {setupLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Complete Setup'}
            </button>
          </form>
          </motion.div>
          <ToastViewport />
          {renderTransferModal()}
          {renderConfirmModal()}
        </div>
      );
    }

  if (view === 'auth') {
    return (
        <div className="min-h-screen bg-transparent flex items-center justify-center p-6">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-8 shadow-2xl"
        >
          <div className="flex flex-col items-center mb-8">
              <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden flex items-center justify-center mb-4">
              <BrandLogo iconClassName="w-7 h-7" />
            </div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Seamless Qr code Flipbook PDF</h1>
            <p className="text-slate-500 text-sm mt-1">Secure access is handled by Seamless QR Code SSO</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
            <Shield className="w-7 h-7 mx-auto mb-3 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900 mb-2">
              {isLocalHost ? 'Local Development Access' : 'Redirecting To SSO'}
            </h2>
            <p className="text-sm text-slate-500 leading-6">
              {isLocalHost
                ? 'Production users are sent to Seamless QR Code. Local development can still use the test superadmin account.'
                : 'You will be sent to Seamless QR Code to sign in, then returned here automatically.'}
            </p>
            {ssoRedirectError && (
              <p className="mt-4 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {ssoRedirectError}
              </p>
            )}
            {!isLocalHost && (
              <button
                type="button"
                disabled={ssoRedirectLoading}
                onClick={() => redirectToSsoLogin(true)}
                className="mt-5 w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-all active:scale-[0.98] flex items-center justify-center gap-2"
              >
                {ssoRedirectLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <KeyRound className="w-5 h-5" />}
                Continue with Seamless QR Code
              </button>
            )}
            {isLocalHost && (
              <button
                onClick={handleLocalLogin}
                className="mt-5 w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 rounded-xl transition-all active:scale-[0.98]"
              >
                Continue Locally
              </button>
            )}
          </div>
        </motion.div>
        <ToastViewport />
        {renderTransferModal()}
        {renderVersionHistoryModal()}
        {renderConfirmModal()}
      </div>
    );
  }

  if (view === 'dashboard') {
    const maxFlipbooks = getUserFlipbookLimit(user);
    const flipbookLimitReached = maxFlipbooks !== null && flipbooks.length >= maxFlipbooks;
    const canEditPdfDirectly = canUserEditPdfDirectly(user);
    return (
        <div className="min-h-screen bg-transparent text-slate-900 flex flex-col overflow-y-auto">
          <header className="min-h-[4rem] py-3 border-b border-slate-200/70 flex flex-col sm:flex-row items-center justify-between px-4 sm:px-6 bg-white/80 backdrop-blur-xl sticky top-0 z-50 gap-2 shadow-sm">
          <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden flex items-center justify-center shrink-0">
              <BrandLogo />
            </div>
            <h1 className="text-sm font-semibold tracking-tight text-slate-900">My Flipbooks</h1>
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
            <div className="flex items-center gap-2">
              {isAdminRole(user?.role) && !user.impersonated && (
                <button 
                  onClick={() => setView('admin')}
                  className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] sm:text-xs font-bold transition-all"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span className="hidden xs:inline">Admin</span>
                </button>
              )}
              {user?.impersonated && (
                <button 
                  onClick={handleStopImpersonation}
                  className="flex items-center gap-2 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-[10px] sm:text-xs font-bold transition-all border border-red-100"
                >
                  <UserCircle className="w-3.5 h-3.5" />
                  <span className="hidden xs:inline">Stop</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] sm:text-xs text-slate-500 truncate max-w-[100px] sm:max-w-none">{user?.email}</span>
              <button 
                onClick={() => {
                  setOriginalAdmin(null);
                  try { window.sessionStorage.removeItem('flipbook_original_admin'); } catch {}
                  setUser(null);
                  setView('auth');
                }}
                className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-red-500 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

          <main className="p-4 sm:p-8 w-full max-w-6xl mx-auto flex-1">
            {!welcomeDismissed && (
              <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-sky-100 bg-sky-50/80 px-4 py-3 text-sky-800">
                <p className="text-sm">
                  Welcome back{user?.email ? `, ${user.email}` : ""}.
                </p>
                <button
                  onClick={() => setWelcomeDismissed(true)}
                  className="p-1 rounded-lg hover:bg-sky-100 text-sky-500"
                  aria-label="Dismiss welcome"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            {user?.authSource === 'seamlessqrcode' && maxFlipbooks !== null && (
              <div className={cn(
                "mb-6 rounded-2xl border px-4 py-3",
                flipbookLimitReached
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900"
              )}>
                <p className="text-sm font-medium">
                  {user.planName || 'Seamless QR Code plan'}: {flipbooks.length} / {maxFlipbooks} flipbooks used.
                </p>
                <p className="text-xs mt-1 opacity-80">
                  {flipbookLimitReached
                    ? "You have reached your current plan limit. Upgrade in Seamless QR Code to create more flipbooks."
                    : "Your flipbook quota is managed by your Seamless QR Code subscription."}
                </p>
              </div>
            )}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-8 gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Dashboard</h2>
                <p className="text-[10px] sm:text-xs text-slate-500 mt-1">Manage your digital publications</p>
              </div>
              <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start w-full sm:w-auto gap-2">
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => fetchFlipbooks(user!.id, true)}
                    className="p-2 hover:bg-slate-200 rounded-lg text-slate-400 hover:text-slate-900 transition-colors"
                    title="Refresh List & Sync Plan"
                  >
                    <Loader2 className="w-4 h-4" />
                  </button>
                  {isAdminRole(user?.role) && (
                    <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-60" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-teal-500" />
                      </span>
                      <span className="text-[11px] font-semibold text-slate-700">System Active</span>
                    </div>
                  )}
                </div>
                <button 
                  disabled={flipbookLimitReached}
                  onClick={() => {
                    setCreatorMode('create');
                    setEditingFlipbookId(null);
                    setFlipbookName('');
                    clearPages();
                    setCreatorSettings(defaultSettings);
                    setCreatorOverlays([]);
                    resetCreatorTextEdits();
                    setTextEditMode(false);
                    setCreatorWorkspace('normal');
                    setCreatorZoom(1);
                    setOverlayMode('idle');
                    setOverlayDraft(null);
                    setOverlayUrl('');
                    setOverlayTitle('');
                    setView('creator');
                  }}
                  className="bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none disabled:cursor-not-allowed text-white px-4 py-2 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 shadow-lg shadow-slate-900/10"
                  title={flipbookLimitReached ? "Upgrade your Seamless QR Code plan to create more flipbooks." : "Create a new flipbook"}
                >
                  <Plus className="w-4 h-4" />
                  Create New
                </button>
              </div>
            </div>

            {flipbooks.length > 0 && (
              <div className="mb-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-white/80 border border-slate-200/80 rounded-2xl p-3 shadow-sm">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={dashboardFlipbookSearch}
                    onChange={(e) => setDashboardFlipbookSearch(e.target.value)}
                    placeholder={
                      dashboardFlipbookFilterBy === 'link'
                        ? 'Paste exact flipbook link (e.g. https://.../v/id)'
                        : dashboardFlipbookFilterBy === 'owner'
                        ? 'Filter by owner name or email'
                        : dashboardFlipbookFilterBy === 'name'
                        ? 'Search by flipbook name'
                        : 'Search by flipbook name, owner name, or exact link...'
                    }
                    className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                  />
                  {dashboardFlipbookSearch && (
                    <button
                      type="button"
                      onClick={() => setDashboardFlipbookSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      title="Clear search"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={dashboardFlipbookFilterBy}
                    onChange={(e) => setDashboardFlipbookFilterBy(e.target.value as 'all' | 'name' | 'owner' | 'link')}
                    className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                    aria-label="Filter flipbooks by"
                  >
                    <option value="all">All fields</option>
                    <option value="name">Flipbook Name</option>
                    <option value="owner">Owner Name</option>
                    <option value="link">Exact Link</option>
                  </select>
                  {(dashboardFlipbookSearch || dashboardFlipbookFilterBy !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setDashboardFlipbookSearch('');
                        setDashboardFlipbookFilterBy('all');
                      }}
                      className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDashboardFlipbooks.map((fb) => (
              <motion.div 
                key={fb.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white/90 border border-slate-200/80 rounded-3xl overflow-hidden transition-all group shadow-sm hover:shadow-md hover:border-slate-300"
              >
                <button
                  type="button"
                  onClick={() => window.open(`/v/${fb.id}`, '_blank')}
                  className="block w-full bg-slate-100"
                  title="Open flipbook"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    <img
                      src={fb.thumbnailUrl}
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                </button>
                <div className="p-5">
                
                {editingId === fb.id ? (
                  <div className="mb-4 flex gap-2">
                    <input 
                      type="text" 
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                        className="flex-1 bg-slate-50 border border-sky-500/50 rounded-lg px-2 py-1 text-sm focus:outline-none text-slate-900"
                      autoFocus
                    />
                    <button onClick={() => renameFlipbook(fb.id)} className="p-1 text-blue-600 hover:bg-blue-50 rounded"><ChevronRight className="w-4 h-4" /></button>
                    <button onClick={() => setEditingId(null)} className="p-1 text-slate-500 hover:bg-slate-100 rounded"><X className="w-4 h-4" /></button>
                  </div>
                ) : (
                    <h3 
                      className="font-bold text-lg mb-1 cursor-pointer hover:text-sky-700 transition-colors text-slate-900"
                    onClick={() => { setEditingId(fb.id); setEditName(fb.name); }}
                    title="Click to rename"
                  >
                    {fb.name}
                  </h3>
                )}
                
                <div className="flex flex-col gap-0.5 mb-6">
                  <p className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">Created: {formatDashboardDate(fb.created_at)}</p>
                    <p className="text-[10px] text-sky-600/80 font-mono uppercase tracking-wider">Updated: {formatDashboardDate(fb.updated_at)}</p>
                  <div className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-wider mt-1 text-slate-400">
                    <span>Views: {fb.view_count || 0}</span>
                  </div>
                </div>
                
                <div className="flex gap-2">
                  <button 
                    onClick={() => window.open(`/v/${fb.id}`, '_blank')}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold py-2 rounded-lg transition-colors"
                  >
                    View
                  </button>
                  <button 
                    onClick={() => openStatsModal(fb)}
                    className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 transition-colors"
                    title="Analytics"
                  >
                    <BarChart className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => openVersionHistory(fb)}
                    className="relative p-2 bg-slate-100 hover:bg-indigo-100 hover:text-indigo-700 rounded-lg text-slate-600 transition-colors"
                    title={`Version History (${fb.version_count || 0} saved copies)`}
                  >
                    <History className="w-4 h-4" />
                    {Number(fb.version_count || 0) > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[9px] font-bold flex items-center justify-center">
                        {fb.version_count}
                      </span>
                    )}
                  </button>
                  {canEditPdfDirectly && (
                    <button 
                      onClick={async () => {
                        const res = await fetch(`/api/flipbooks/${fb.id}`);
                        if (res.ok) {
                          const data = await res.json();
                          setCreatorMode('edit');
                          setEditingFlipbookId(fb.id);
                          setFlipbookName(data.name);
                          const pagesWithText = (data.pages || []).map((page: any, index: number) => ({
                            ...page,
                            text: data.texts?.[index] || '',
                            ocr: data.ocr?.[index] || []
                          }));
                          setPages(pagesWithText);
                          setCreatorSettings(normalizeFlipbookSettings(data.settings));
                          setCreatorOverlays(data.overlays || []);
                          replaceCreatorTextEdits((data.textEdits || []).map(normalizeTextEdit));
                          clearTextEditHistory();
                          setSelectedTextEditId(null);
                          setTextEditMode(false);
                          setCreatorWorkspace('normal');
                          setCreatorZoom(1);
                          setView('creator');
                        }
                      }}
                      className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold py-2 rounded-lg transition-colors"
                    >
                      Edit PDF
                    </button>
                  )}
                  <button 
                    onClick={() => {
                      openShareModal(fb.id);
                    }}
                      className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sky-600 transition-colors"
                    title="Share"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => deleteFlipbook(fb.id)}
                    className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-400 hover:text-red-500 transition-colors"
                    title="Delete Flipbook"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  {isAdminRole(user?.role) && (
                    <button 
                      onClick={() => openTransferModal(fb)}
                      className="p-2 bg-slate-100 hover:bg-amber-100 hover:text-amber-700 rounded-lg text-slate-500 transition-colors"
                      title="Transfer Flipbook Ownership"
                    >
                      <ArrowRightLeft className="w-4 h-4" />
                    </button>
                  )}
                </div>
                </div>
              </motion.div>
            ))}
            {flipbooks.length === 0 && (
              <div className="col-span-full py-20 text-center border-2 border-dashed border-slate-200 rounded-3xl bg-white/50">
                <p className="text-slate-500">No flipbooks yet. Create your first one!</p>
              </div>
            )}
            {flipbooks.length > 0 && filteredDashboardFlipbooks.length === 0 && (
              <div className="col-span-full py-16 text-center border-2 border-dashed border-slate-200 rounded-3xl bg-white/50">
                <p className="text-slate-500 text-sm">No flipbooks match your search or filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    setDashboardFlipbookSearch('');
                    setDashboardFlipbookFilterBy('all');
                  }}
                  className="mt-3 px-4 py-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        </main>
        <Footer />

        <AnimatePresence>
          {shareOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50"
            >
              <motion.div 
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl border border-slate-200"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-slate-900">Share Flipbook</h3>
                  <button onClick={closeShareModal} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <input 
                      readOnly
                      value={shareLink}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
                    />
                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText(shareLink)
                          .then(() => notify('success', "Link copied!"))
                          .catch(() => notify('error', "Failed to copy link."));
                      }}
                      className="px-3 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg"
                    >
                      Copy
                    </button>
                  </div>
                  <div className="flex items-center justify-center bg-slate-50 border border-slate-200 rounded-xl p-4">
                    {shareLoading ? (
                      <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
                    ) : shareQr ? (
                      <img src={shareQr} alt="QR code" className="w-40 h-40" />
                    ) : (
                      <span className="text-xs text-slate-400">QR unavailable</span>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {statsOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50"
            >
              <motion.div 
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl border border-slate-200"
              >
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">Analytics</h3>
                    <p className="text-xs text-slate-500">{statsTarget?.name}</p>
                  </div>
                  <button onClick={closeStatsModal} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {statsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
                  </div>
                ) : statsData ? (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                      <p className="text-[10px] uppercase font-mono text-slate-400">Views</p>
                      <p className="text-2xl font-bold text-slate-900">{statsData.viewCount}</p>
                    </div>
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                      <p className="text-[10px] uppercase font-mono text-slate-400">Completion</p>
                      <p className="text-2xl font-bold text-slate-900">{statsData.completionRate}%</p>
                    </div>
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                      <p className="text-[10px] uppercase font-mono text-slate-400">Avg Time</p>
                      <p className="text-lg font-bold text-slate-900">{Math.round(statsData.avgViewTimeMs / 1000)}s</p>
                    </div>
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                      <p className="text-[10px] uppercase font-mono text-slate-400">Avg Pages</p>
                      <p className="text-lg font-bold text-slate-900">{statsData.avgPagesViewed}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">No analytics yet.</p>
                )}
              </motion.div>
            </motion.div>
          )}
          </AnimatePresence>
          <ToastViewport />
          {renderTransferModal()}
          {renderConfirmModal()}
        </div>
      );
    }

  if (view === 'admin' && isAdminRole(user?.role)) {
    const adminStatCards = [
      {
        label: 'Total Users',
        value: adminStats?.totalUsers || 0,
        icon: Users,
        iconClassName: 'bg-blue-50 text-blue-600'
      },
      {
        label: 'Total Flipbooks',
        value: adminStats?.totalFlipbooks || 0,
        icon: BarChart,
        iconClassName: 'bg-emerald-50 text-emerald-600'
      },
      {
        label: 'Total Views',
        value: adminStats?.totalViews || 0,
        icon: Eye,
        iconClassName: 'bg-indigo-50 text-indigo-600'
      },
      {
        label: 'Pages Viewed',
        value: adminStats?.totalPagesViewed || 0,
        icon: FileText,
        iconClassName: 'bg-amber-50 text-amber-600'
      },
      {
        label: 'Live (30 min)',
        value: adminPresence?.total || 0,
        icon: Eye,
        iconClassName: 'bg-emerald-50 text-emerald-600'
      },
      {
        label: 'PDF Replacements',
        value: adminStats?.totalReplacements || 0,
        icon: Upload,
        iconClassName: 'bg-sky-50 text-sky-600'
      },
      {
        label: 'Text Edit Saves',
        value: adminStats?.totalTextEditSessions || 0,
        icon: TypeIcon,
        iconClassName: 'bg-violet-50 text-violet-600'
      }
    ];
    const adminMenuItems: { id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
      { id: 'dashboard', label: 'Admin dashboard', icon: LayoutDashboard },
      { id: 'users', label: 'Users', icon: Users },
      { id: 'flipbooks', label: 'Flipbooks', icon: FileText },
      { id: 'analytics', label: 'Statistics', icon: BarChart },
      ...(isSuperAdmin
        ? [
            { id: 'settings' as const, label: 'Settings', icon: Wrench },
            { id: 'integrations' as const, label: 'Plugins', icon: Plug },
            { id: 'resources' as const, label: 'API docs', icon: Code2 }
          ]
        : []),
      { id: 'notifications', label: 'Notifications', icon: Bell }
    ];
    const currentAdminSection =
      isSuperAdmin || !['settings', 'integrations', 'resources'].includes(adminSection)
        ? adminSection
        : 'dashboard';
    const activeAdminItem = adminMenuItems.find((item) => item.id === currentAdminSection) || adminMenuItems[0];
    const ActiveAdminIcon = activeAdminItem.icon;
    const adminWelcomeName = user?.name || user?.email?.split('@')[0] || 'Admin';
    const handleAdminRefresh = () => {
      fetchAdminData();
      fetchFontCatalog();
      notify('success', 'Admin cache refreshed');
    };

    return (
        <div className="min-h-screen bg-slate-100 text-slate-900 flex overflow-hidden">
          <aside className="hidden lg:flex w-[292px] shrink-0 flex-col border-r border-slate-200/70 bg-white px-6 py-7">
            <div className="flex items-center gap-3 px-1 pb-8">
              <div className="h-10 w-10 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden flex items-center justify-center">
                <BrandLogo fallback="shield" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-black tracking-tight text-slate-950 truncate">SEAMLESSQRCODE</p>
                <p className="text-[10px] font-mono uppercase tracking-widest text-slate-400">Admin suite</p>
              </div>
            </div>
            <nav className="min-h-0 flex-1 overflow-y-auto pr-1 space-y-1">
              {adminMenuItems.map((item) => {
                const Icon = item.icon;
                const active = currentAdminSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setAdminSection(item.id);
                      if (item.id === 'notifications') setShowNotifications(true);
                    }}
                    className={cn(
                      "w-full flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors",
                      active ? "bg-blue-600 text-white shadow-sm" : "text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    <Icon className={cn("h-4 w-4", active ? "text-white" : "text-slate-500")} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={() => setView('dashboard')}
              className="mt-6 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Main dashboard
            </button>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col h-screen overflow-hidden">
            <header className="shrink-0 border-b border-slate-200/70 bg-slate-100/95 px-4 py-4 md:px-8 lg:px-14">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-3 lg:hidden mb-3">
                    <div className="h-10 w-10 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden flex items-center justify-center">
                      <BrandLogo fallback="shield" />
                    </div>
                    <span className="text-sm font-black tracking-tight text-slate-950">SEAMLESSQRCODE</span>
                  </div>
                  <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-950">
                    Welcome back, {adminWelcomeName}
                  </h1>
                  <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-500 shadow-sm">
                    <ActiveAdminIcon className="h-3.5 w-3.5 text-blue-600" />
                    {activeAdminItem.label}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="lg:hidden flex max-w-full gap-2 overflow-x-auto pb-1">
                    {adminMenuItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setAdminSection(item.id)}
                          className={cn(
                            "inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold border",
                            currentAdminSection === item.id ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200"
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {item.label.replace('Admin ', '')}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={handleAdminRefresh}
                    className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
                  >
                    <Database className="h-4 w-4" />
                    Clear cache
                  </button>
                  <div className="relative" ref={notificationDropdownRef}>
                    <button
                      type="button"
                      onClick={() => {
                        setShowNotifications((prev) => !prev);
                        if (!showNotifications) {
                          refreshNotifications();
                        }
                      }}
                      className={cn(
                        "relative rounded-lg p-2 shadow-sm transition-colors",
                        showNotifications ? "bg-blue-50 text-blue-600" : "bg-white text-slate-500 hover:text-slate-900"
                      )}
                      title="Notifications"
                    >
                      <Bell className="h-4 w-4" />
                      {notificationCount > 0 && (
                        <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-sm">
                          {notificationCount > 99 ? '99+' : notificationCount}
                        </span>
                      )}
                    </button>

                    <AnimatePresence>
                      {showNotifications && (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 8, scale: 0.98 }}
                          transition={{ duration: 0.15 }}
                          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white shadow-2xl border border-slate-200 z-50 overflow-hidden flex flex-col max-h-[32rem]"
                        >
                          <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/70">
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
                              {notificationCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[11px] font-bold">
                                  {notificationCount} new
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {notifications.some((n) => !n.read) && (
                                <button
                                  type="button"
                                  onClick={markNotificationsRead}
                                  className="text-xs text-blue-600 hover:text-blue-800 font-semibold"
                                >
                                  Mark all read
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setShowNotifications(false)}
                                className="p-1 hover:bg-slate-200/60 rounded-md text-slate-400 hover:text-slate-600"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div className="overflow-y-auto divide-y divide-slate-100 flex-1 max-h-80">
                            {notifications.length === 0 ? (
                              <div className="p-8 text-center text-slate-500">
                                <Bell className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                                <p className="text-sm font-medium">No notifications yet</p>
                                <p className="text-xs text-slate-400 mt-0.5">Admin notifications will appear here</p>
                              </div>
                            ) : (
                              notifications.slice(0, 30).map((notification) => (
                                <div
                                  key={notification.id}
                                  className={cn(
                                    "p-3.5 transition-colors flex items-start gap-3",
                                    notification.read ? "bg-white hover:bg-slate-50" : "bg-blue-50/40 hover:bg-blue-50/70"
                                  )}
                                >
                                  <div className="mt-0.5 shrink-0">
                                    {notification.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-500" />}
                                    {notification.type === 'info' && <Info className="w-4 h-4 text-blue-500" />}
                                    {notification.type === 'error' && <X className="w-4 h-4 text-red-500" />}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-1 mb-0.5">
                                      <h4 className="text-xs font-bold text-slate-900 truncate">{notification.title}</h4>
                                      {!notification.read && (
                                        <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                                      )}
                                    </div>
                                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{notification.message}</p>
                                    <p className="text-[10px] text-slate-400 mt-1 font-mono">
                                      {new Date(notification.timestamp).toLocaleString()}
                                    </p>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>

                          <div className="p-2.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => {
                                setShowNotifications(false);
                                setAdminSection('notifications');
                              }}
                              className="text-xs font-semibold text-slate-600 hover:text-blue-600 px-2 py-1"
                            >
                              Open Notifications page &rarr;
                            </button>
                            <button
                              type="button"
                              onClick={refreshNotifications}
                              className="p-1 hover:bg-slate-200/50 rounded text-slate-500 text-xs flex items-center gap-1"
                              title="Refresh notifications"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  <button
                    onClick={() => { setUser(null); setView('auth'); }}
                    className="rounded-lg bg-white p-2 text-slate-500 shadow-sm hover:text-red-500"
                    title="Log out"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </header>

            <main className="flex-1 overflow-y-auto px-4 py-6 md:px-6 lg:px-8 xl:px-10">
              {currentAdminSection === 'dashboard' && (
                <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 mb-8">
              {adminStatCards.map((card) => {
                const Icon = card.icon;
                const valueStr = card.value.toLocaleString();
                return (
                  <div 
                    key={card.label} 
                    className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between min-w-0"
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <p 
                        className="text-xs font-semibold text-slate-500 uppercase tracking-wider truncate"
                        title={card.label}
                      >
                        {card.label}
                      </p>
                      <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center shrink-0", card.iconClassName)}>
                        <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                      </div>
                    </div>
                    <div className="min-w-0">
                      <p 
                        className={cn(
                          "font-bold text-slate-900 tracking-tight tabular-nums whitespace-nowrap overflow-hidden text-ellipsis leading-none",
                          valueStr.length >= 8
                            ? "text-xl sm:text-2xl"
                            : valueStr.length >= 6
                            ? "text-2xl sm:text-[1.65rem]"
                            : "text-2xl sm:text-3xl"
                        )}
                        title={valueStr}
                      >
                        {valueStr}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
            <section className="mt-10">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Users className="h-6 w-6 text-slate-900" />
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-950">Latest users</h2>
                </div>
                <span className="rounded-md bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  {adminPresence?.total || 0} online users
                </span>
              </div>
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-slate-100 bg-white">
                        <th className="px-5 py-4 text-xs font-bold text-slate-500">User</th>
                        <th className="px-5 py-4 text-xs font-bold text-slate-500">Status</th>
                        <th className="px-5 py-4 text-xs font-bold text-slate-500">Plan</th>
                        <th className="px-5 py-4 text-xs font-bold text-slate-500 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {adminUsers.slice(0, 5).map((adminUser) => (
                        <tr key={adminUser.id} className="hover:bg-slate-50">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                                <UserCircle className="h-5 w-5" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-blue-700">{adminUser.name || adminUser.email}</p>
                                <p className="truncate text-xs text-slate-500">{adminUser.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span className={cn(
                              "inline-flex items-center rounded-md px-2 py-1 text-xs font-bold",
                              adminUser.suspended_at ? "bg-rose-50 text-rose-700" : "bg-emerald-100 text-emerald-800"
                            )}>
                              {adminUser.suspended_at ? 'Suspended' : 'Active'}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700">
                              {formatRole(adminUser.role)}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              onClick={() => setAdminSection('users')}
                              className="rounded-lg px-3 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      ))}
                      {adminUsers.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-500">No users yet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
                </>
              )}

            {/* Analytics Charts */}
            {currentAdminSection === 'analytics' && analyticsData && (
              <div className="grid grid-cols-1 gap-6 mb-8">
                <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm">
                  <div className="flex items-start justify-between gap-4 mb-5">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">User Growth (30 days)</h3>
                      <p className="text-xs text-slate-500 mt-1">Cumulative registered users over the last month.</p>
                    </div>
                    <span className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-full">
                      {analyticsData.userGrowth.at(-1)?.count || 0} users
                    </span>
                  </div>
                  <div className="h-80">
                    <Line
                      data={{
                        labels: analyticsData.userGrowth.map(d => new Date(d.date).toLocaleDateString()),
                        datasets: [{
                          label: 'Users',
                          data: analyticsData.userGrowth.map(d => d.count),
                          borderColor: 'rgb(59, 130, 246)',
                          backgroundColor: 'rgba(59, 130, 246, 0.12)',
                          pointBackgroundColor: '#fff',
                          pointBorderColor: 'rgb(59, 130, 246)',
                          pointBorderWidth: 2,
                          pointRadius: 3,
                          pointHoverRadius: 5,
                          borderWidth: 3,
                          fill: true,
                          tension: 0.42
                        }]
                      }}
                      options={adminChartOptions}
                    />
                  </div>
                </div>

                <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm">
                  <div className="flex items-start justify-between gap-4 mb-5">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">Flipbook Views (30 days)</h3>
                      <p className="text-xs text-slate-500 mt-1">Daily public flipbook sessions recorded from viewer activity.</p>
                    </div>
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-full">
                      {analyticsData.flipbookViews.reduce((sum, d) => sum + d.views, 0)} views
                    </span>
                  </div>
                  <div className="h-80">
                    <Bar
                      data={{
                        labels: analyticsData.flipbookViews.map(d => new Date(d.date).toLocaleDateString()),
                        datasets: [{
                          label: 'Views',
                          data: analyticsData.flipbookViews.map(d => d.views),
                          backgroundColor: 'rgba(16, 185, 129, 0.72)',
                          borderColor: 'rgb(16, 185, 129)',
                          borderWidth: 1,
                          borderRadius: 8,
                          borderSkipped: false,
                          maxBarThickness: 28
                        }]
                      }}
                      options={adminChartOptions}
                    />
                  </div>
                </div>

                <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm">
                  <div className="flex items-start justify-between gap-4 mb-5">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">Top Performing Flipbooks (30 days)</h3>
                      <p className="text-xs text-slate-500 mt-1">The ten flipbooks with the most public views in the last 30 days.</p>
                    </div>
                  </div>
                  <div className="h-80">
                    {analyticsData.topFlipbooks.length === 0 || analyticsData.topFlipbooks.every(fb => fb.views === 0) ? (
                      <div className="h-full flex items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-500">
                        No flipbook views recorded yet.
                      </div>
                    ) : (
                      <Bar
                        data={{
                          labels: analyticsData.topFlipbooks.map(fb => fb.name),
                          datasets: [{
                            label: 'Views',
                            data: analyticsData.topFlipbooks.map(fb => fb.views),
                            backgroundColor: [
                              'rgba(59, 130, 246, 0.75)',
                              'rgba(16, 185, 129, 0.75)',
                              'rgba(245, 158, 11, 0.75)',
                              'rgba(239, 68, 68, 0.75)',
                              'rgba(139, 92, 246, 0.75)',
                              'rgba(14, 165, 233, 0.75)',
                              'rgba(20, 184, 166, 0.75)',
                              'rgba(244, 63, 94, 0.75)',
                              'rgba(99, 102, 241, 0.75)',
                              'rgba(132, 204, 22, 0.75)'
                            ],
                            borderWidth: 0,
                            borderRadius: 8,
                            borderSkipped: false,
                            maxBarThickness: 30
                          }]
                        }}
                        options={adminHorizontalChartOptions}
                      />
                    )}
                  </div>
                </div>

                <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm">
                  <div className="flex items-start justify-between gap-4 mb-5">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">PDF Replacements (30 days)</h3>
                      <p className="text-xs text-slate-500 mt-1">Daily PDF replacement activity across all flipbooks.</p>
                    </div>
                    <span className="text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-100 px-2.5 py-1 rounded-full">
                      {analyticsData.replacements.reduce((sum, d) => sum + d.replacements, 0)} replacements
                    </span>
                  </div>
                  <div className="h-80">
                    {analyticsData.replacements.length === 0 || analyticsData.replacements.every(d => d.replacements === 0) ? (
                      <div className="h-full flex items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-500">
                        No PDF replacements recorded yet.
                      </div>
                    ) : (
                      <Line
                        data={{
                          labels: analyticsData.replacements.map(d => new Date(d.date).toLocaleDateString()),
                          datasets: [{
                            label: 'Replacements',
                            data: analyticsData.replacements.map(d => d.replacements),
                            borderColor: 'rgb(2, 132, 199)',
                            backgroundColor: 'rgba(2, 132, 199, 0.12)',
                            pointBackgroundColor: '#fff',
                            pointBorderColor: 'rgb(2, 132, 199)',
                            pointBorderWidth: 2,
                            pointRadius: 3,
                            pointHoverRadius: 5,
                            borderWidth: 3,
                            fill: true,
                            tension: 0.42
                          }]
                        }}
                        options={adminChartOptions}
                      />
                    )}
                  </div>
                </div>

                <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm">
                  <div className="flex items-start justify-between gap-4 mb-5">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">Saved Text Edit Sessions (30 days)</h3>
                      <p className="text-xs text-slate-500 mt-1">Daily saves where OCR/menu text replacements changed.</p>
                    </div>
                    <span className="text-xs font-semibold text-violet-700 bg-violet-50 border border-violet-100 px-2.5 py-1 rounded-full">
                      {(analyticsData.textEditSessions || []).reduce((sum, d) => sum + d.sessions, 0)} sessions
                    </span>
                  </div>
                  <div className="h-80">
                    {!analyticsData.textEditSessions?.length || analyticsData.textEditSessions.every(d => d.sessions === 0) ? (
                      <div className="h-full flex items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-500">
                        No saved text edit sessions recorded yet.
                      </div>
                    ) : (
                      <Bar
                        data={{
                          labels: analyticsData.textEditSessions.map(d => new Date(d.date).toLocaleDateString()),
                          datasets: [{
                            label: 'Text edit saves',
                            data: analyticsData.textEditSessions.map(d => d.sessions),
                            backgroundColor: 'rgba(139, 92, 246, 0.72)',
                            borderColor: 'rgb(124, 58, 237)',
                            borderWidth: 1,
                            borderRadius: 8,
                            borderSkipped: false,
                            maxBarThickness: 28
                          }]
                        }}
                        options={adminChartOptions}
                      />
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-slate-100 flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">Text Edit Sessions By Page</h3>
                      <p className="text-xs text-slate-500 mt-1">Last 30 days, grouped by flipbook, page, and user.</p>
                    </div>
                    <span className="text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-full">
                      {analyticsData.textEditPageStats?.length || 0} rows
                    </span>
                  </div>
                  {!analyticsData.textEditPageStats?.length ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      No page-level text edit saves recorded yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-[11px] uppercase tracking-widest text-slate-400">
                          <tr>
                            <th className="px-5 py-3 font-bold">Flipbook</th>
                            <th className="px-5 py-3 font-bold">Page</th>
                            <th className="px-5 py-3 font-bold">User</th>
                            <th className="px-5 py-3 font-bold">Sessions</th>
                            <th className="px-5 py-3 font-bold">Saved Text Boxes</th>
                            <th className="px-5 py-3 font-bold">Last Saved</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {analyticsData.textEditPageStats.map((row) => (
                            <tr key={`${row.flipbookId}-${row.pageIndex}-${row.userId || 'deleted'}`} className="hover:bg-slate-50">
                              <td className="px-5 py-4 font-semibold text-slate-900">{row.flipbookName}</td>
                              <td className="px-5 py-4 text-slate-600">{row.pageNumber}</td>
                              <td className="px-5 py-4 text-slate-600">{row.userEmail}</td>
                              <td className="px-5 py-4 font-bold text-violet-700">{row.sessions}</td>
                              <td className="px-5 py-4 text-slate-600">{row.savedEdits}</td>
                              <td className="px-5 py-4 text-slate-500">
                                {row.lastSavedAt ? new Date(row.lastSavedAt).toLocaleString() : '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Notifications Section View */}
            {currentAdminSection === 'notifications' && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-8">
                <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Notifications</h2>
                    <p className="text-xs text-slate-500 mt-0.5">System alerts, user creations, transfers, and sync updates.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setNotificationFilter('all')}
                        className={cn(
                          "px-3 py-1.5 rounded-md transition-colors",
                          notificationFilter === 'all' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"
                        )}
                      >
                        All ({notifications.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotificationFilter('unread')}
                        className={cn(
                          "px-3 py-1.5 rounded-md transition-colors",
                          notificationFilter === 'unread' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"
                        )}
                      >
                        Unread ({notifications.filter((n) => !n.read).length})
                      </button>
                    </div>
                    {notifications.some((notification) => !notification.read) && (
                      <button
                        type="button"
                        onClick={markNotificationsRead}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm transition-colors"
                      >
                        Mark all read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={refreshNotifications}
                      className="p-2 hover:bg-slate-50 rounded-lg text-slate-500 border border-slate-200 transition-colors"
                      title="Refresh"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {notifications.filter((n) => notificationFilter === 'all' || !n.read).length === 0 ? (
                    <div className="p-12 text-center text-slate-500">
                      <Bell className="w-10 h-10 mx-auto mb-3 text-slate-300" />
                      <p className="text-base font-semibold text-slate-700">No {notificationFilter === 'unread' ? 'unread ' : ''}notifications</p>
                      <p className="text-xs text-slate-400 mt-1">You're completely caught up!</p>
                    </div>
                  ) : (
                    notifications
                      .filter((n) => notificationFilter === 'all' || !n.read)
                      .map((notification) => (
                        <div
                          key={notification.id}
                          className={cn(
                            "p-5 transition-colors flex items-start justify-between gap-4",
                            notification.read ? "hover:bg-slate-50/70" : "bg-blue-50/30 hover:bg-blue-50/60"
                          )}
                        >
                          <div className="flex items-start gap-3.5 flex-1 min-w-0">
                            <div className="mt-1 shrink-0">
                              {notification.type === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-500" />}
                              {notification.type === 'info' && <Info className="w-5 h-5 text-blue-500" />}
                              {notification.type === 'error' && <X className="w-5 h-5 text-red-500" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <h4 className="text-sm font-bold text-slate-900">{notification.title}</h4>
                                {!notification.read && (
                                  <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold">
                                    New
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-slate-600 mb-2 leading-relaxed">{notification.message}</p>
                              <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
                                <span>{new Date(notification.timestamp).toLocaleString()}</span>
                                {notification.entityType && (
                                  <span className="capitalize px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                                    {notification.entityType} #{notification.entityId}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          {!notification.read && (
                            <div className="w-2.5 h-2.5 bg-blue-600 rounded-full shrink-0 mt-2" />
                          )}
                        </div>
                      ))
                  )}
                </div>
              </div>
            )}

            {(currentAdminSection === 'settings' || currentAdminSection === 'integrations') && (
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden mb-6">
              <div className="p-6 border-b border-slate-100">
                <h2 className="text-lg font-bold text-slate-900">
                  {currentAdminSection === 'integrations' ? 'Provider Integrations' : 'Application Settings'}
                </h2>
                <p className="text-sm text-slate-500">
                  {currentAdminSection === 'integrations'
                    ? 'Manage OCR and font provider keys without hardcoding secrets.'
                    : 'Manage SSO behavior, switch links, and connected websites.'}
                </p>
                {currentAdminSection === 'settings' && (
                <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <h3 className="text-sm font-semibold text-blue-900 mb-2">Setup Instructions for Seamless QR Code SSO</h3>
                  <ol className="text-xs text-blue-800 space-y-1 list-decimal list-inside">
                    <li>In your flipbook app, copy the <strong>App API Key</strong> shown below</li>
                    <li>Log into your Seamless QR Code account at <a href="https://app.seamlessqrcode.com" target="_blank" className="underline">app.seamlessqrcode.com</a></li>
                    <li>Add the flipbook app as a connected website in Seamless QR Code, entering this app's URL and API key</li>
                    <li>Seamless QR Code will assign a <strong>Website ID</strong> for tracking; if you gave it the name <strong>flipbook</strong>, that is the value to use in your SSO link
                      (not a JS variable). This must be a literal string, e.g. `flipbook`.</li>
                    <li>Go to the Pages section and create custom redirection links using your actual ID string, for example:
                      <code className="bg-blue-100 px-1 rounded">https://app.seamlessqrcode.com/sso/switch?to=flipbook&redirect=dashboard</code>
                    </li>
                    <li>Flipbook is now ready to accept SSO login requests from Seamless QR Code via that link</li>
                  </ol>
                  <div className="mt-3 p-2 bg-white border border-blue-200 rounded">
                    <label className="text-xs font-medium text-blue-900">Your App API Key:</label>
                    <div className="flex items-center gap-2 mt-1">
                      <code className="flex-1 bg-blue-50 px-2 py-1 rounded text-xs font-mono text-blue-800 break-all">
                        {adminConfig.appApiKey || 'Not available'}
                      </code>
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(adminConfig.appApiKey || '')
                            .then(() => notify('success', "API Key copied!"))
                            .catch(err => console.error("Clipboard copy failed:", err));
                        }}
                        className="p-1 hover:bg-blue-100 rounded text-blue-600"
                        title="Copy to clipboard"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
                )}
              </div>
              <div className="p-6 grid grid-cols-1 gap-4">
                {!isSuperAdmin && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    App configuration is read-only for admins. Only a superadmin can change SSO settings or API keys.
                  </div>
                )}
                {currentAdminSection === 'settings' && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">SSO Settings</h4>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={adminConfig.ssoEnabled} disabled={!isSuperAdmin} onChange={(e) => setAdminConfig(prev => ({ ...prev, ssoEnabled: e.target.checked }))} className="form-checkbox disabled:cursor-not-allowed" />
                    <span className="text-sm">Enable SSO</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={adminConfig.ssoSwitchLinksEnabled} disabled={!isSuperAdmin} onChange={(e) => setAdminConfig(prev => ({ ...prev, ssoSwitchLinksEnabled: e.target.checked }))} className="form-checkbox disabled:cursor-not-allowed" />
                    <span className="text-sm">Display switch links in menu</span>
                  </label>
                </div>
                )}

                {currentAdminSection === 'settings' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-500">Biolinks URL</label>
                    <input value={adminConfig.biolinksUrl} disabled={!isSuperAdmin} onChange={(e) => setAdminConfig(prev => ({ ...prev, biolinksUrl: e.target.value }))} className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500" placeholder="https://app.seamlessqrcode.com" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500">SSO Website ID</label>
                    <input value={adminConfig.ssoWebsiteId} disabled={!isSuperAdmin} onChange={(e) => setAdminConfig(prev => ({ ...prev, ssoWebsiteId: e.target.value }))} className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500" placeholder="flipbook" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500">API Key</label>
                    <input value={adminConfig.biolinksApiKey} disabled={!isSuperAdmin} onChange={(e) => setAdminConfig(prev => ({ ...prev, biolinksApiKey: e.target.value }))} className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500" placeholder="h2gbb..." />
                  </div>
                </div>
                )}

                {currentAdminSection === 'integrations' && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-sm font-medium text-slate-900">Integration Keys</h4>
                    <p className="text-xs text-slate-500">Superadmin-managed provider keys for OCR and expanded font matching.</p>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h5 className="text-sm font-bold text-slate-900">Google Fonts</h5>
                        <p className="text-xs text-slate-500">Loads the full Google Fonts catalog for menu text matching.</p>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                        <input
                          type="checkbox"
                          checked={adminConfig.googleFontsEnabled}
                          disabled={!isSuperAdmin}
                          onChange={(e) => setAdminConfig(prev => ({ ...prev, googleFontsEnabled: e.target.checked }))}
                        />
                        Enabled
                      </label>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-500">Google Fonts API Key</label>
                        <input
                          type="password"
                          value={adminConfig.googleFontsApiKey}
                          disabled={!isSuperAdmin || adminConfig.clearGoogleFontsApiKey}
                          onChange={(e) => setAdminConfig(prev => ({ ...prev, googleFontsApiKey: e.target.value }))}
                          className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500"
                          placeholder={adminConfig.googleFontsApiKeySet ? `Current: ${adminConfig.googleFontsApiKeyMasked}` : 'AIza...'}
                        />
                      </div>
                      <label className="flex items-end gap-2 text-xs text-slate-600 pb-2">
                        <input
                          type="checkbox"
                          checked={adminConfig.clearGoogleFontsApiKey}
                          disabled={!isSuperAdmin || !adminConfig.googleFontsApiKeySet}
                          onChange={(e) => setAdminConfig(prev => ({ ...prev, clearGoogleFontsApiKey: e.target.checked, googleFontsApiKey: e.target.checked ? '' : prev.googleFontsApiKey }))}
                        />
                        Clear saved key
                      </label>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div>
                      <h5 className="text-sm font-bold text-slate-900">Adobe Fonts</h5>
                      <p className="text-xs text-slate-500">Uses your Adobe Fonts Web Project CSS for browser preview when available.</p>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500">Adobe Web Project ID</label>
                      <input
                        value={adminConfig.adobeFontsProjectId}
                        disabled={!isSuperAdmin}
                        onChange={(e) => setAdminConfig(prev => ({ ...prev, adobeFontsProjectId: e.target.value }))}
                        className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500"
                        placeholder="abc1def"
                      />
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h5 className="text-sm font-bold text-slate-900">NVIDIA OCR</h5>
                        <p className="text-xs text-slate-500">Extracts scanned menu text boxes for editing.</p>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                        <input
                          type="checkbox"
                          checked={adminConfig.nvidiaOcrEnabled}
                          disabled={!isSuperAdmin}
                          onChange={(e) => setAdminConfig(prev => ({ ...prev, nvidiaOcrEnabled: e.target.checked }))}
                        />
                        Enabled
                      </label>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-500">Endpoint</label>
                        <input
                          value={adminConfig.nvidiaOcrEndpoint}
                          disabled={!isSuperAdmin}
                          onChange={(e) => setAdminConfig(prev => ({ ...prev, nvidiaOcrEndpoint: e.target.value }))}
                          className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500"
                          placeholder="https://ai.api.nvidia.com/v1/cv/nvidia/nemotron-ocr-v1"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500">Model</label>
                        <input
                          value={adminConfig.nvidiaOcrModel}
                          disabled={!isSuperAdmin}
                          onChange={(e) => setAdminConfig(prev => ({ ...prev, nvidiaOcrModel: e.target.value }))}
                          className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500"
                          placeholder="nvidia/nemotron-ocr-v1"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500">NVIDIA API Key</label>
                        <input
                          type="password"
                          value={adminConfig.nvidiaOcrApiKey}
                          disabled={!isSuperAdmin || adminConfig.clearNvidiaOcrApiKey}
                          onChange={(e) => setAdminConfig(prev => ({ ...prev, nvidiaOcrApiKey: e.target.value }))}
                          className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500"
                          placeholder={adminConfig.nvidiaOcrApiKeySet ? `Current: ${adminConfig.nvidiaOcrApiKeyMasked || 'set in environment'}` : 'nvapi-...'}
                        />
                      </div>
                      <label className="flex items-end gap-2 text-xs text-slate-600 pb-2">
                        <input
                          type="checkbox"
                          checked={adminConfig.clearNvidiaOcrApiKey}
                          disabled={!isSuperAdmin || !adminConfig.nvidiaOcrApiKeySet}
                          onChange={(e) => setAdminConfig(prev => ({ ...prev, clearNvidiaOcrApiKey: e.target.checked, nvidiaOcrApiKey: e.target.checked ? '' : prev.nvidiaOcrApiKey }))}
                        />
                        Clear saved key
                      </label>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h5 className="text-sm font-bold text-slate-900">Version History &amp; Replacement Analysis Emails</h5>
                        <p className="text-xs text-slate-500">
                          Automatically archive previous copies before PDF replacement and email users a replacement &amp; print-savings summary.
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                          <input
                            type="checkbox"
                            checked={adminConfig.smtpEnabled}
                            disabled={!isSuperAdmin}
                            onChange={(e) => setAdminConfig(prev => ({ ...prev, smtpEnabled: e.target.checked }))}
                          />
                          SMTP Enabled
                        </label>
                        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                          <input
                            type="checkbox"
                            checked={adminConfig.replacementEmailEnabled}
                            disabled={!isSuperAdmin}
                            onChange={(e) => setAdminConfig(prev => ({ ...prev, replacementEmailEnabled: e.target.checked }))}
                          />
                          Send Replacement Emails
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs text-slate-500">Max Previous Copies / Flipbook</label>
                        <input
                          type="number"
                          min={0}
                          value={adminConfig.maxVersionsPerFlipbook}
                          disabled={!isSuperAdmin}
                          onChange={(e) => setAdminConfig(prev => ({ ...prev, maxVersionsPerFlipbook: Math.max(0, Number(e.target.value) || 0) }))}
                          className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500 bg-white"
                          placeholder="10 (0 = unlimited)"
                        />
                        <p className="text-[11px] text-slate-400 mt-1">Set 0 to keep unlimited previous copies.</p>
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500">SMTP Host</label>
                        <input
                          value={adminConfig.smtpHost}
                          disabled={!isSuperAdmin}
                          onChange={(e) => setAdminConfig(prev => ({ ...prev, smtpHost: e.target.value }))}
                          className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500 bg-white"
                          placeholder="mail.yourdomain.com"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs text-slate-500">SMTP Port</label>
                          <input
                            type="number"
                            value={adminConfig.smtpPort}
                            disabled={!isSuperAdmin}
                            onChange={(e) => setAdminConfig(prev => ({ ...prev, smtpPort: Number(e.target.value) || 587 }))}
                            className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500 bg-white"
                            placeholder="587"
                          />
                        </div>
                        <label className="flex items-end gap-2 text-xs text-slate-600 pb-2.5">
                          <input
                            type="checkbox"
                            checked={adminConfig.smtpSecure}
                            disabled={!isSuperAdmin}
                            onChange={(e) => setAdminConfig(prev => ({ ...prev, smtpSecure: e.target.checked }))}
                          />
                          SSL/TLS (465)
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-500">SMTP Username</label>
                        <input
                          value={adminConfig.smtpUser}
                          disabled={!isSuperAdmin}
                          onChange={(e) => setAdminConfig(prev => ({ ...prev, smtpUser: e.target.value }))}
                          className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500 bg-white"
                          placeholder="noreply@smqr.link"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
                        <div>
                          <label className="block text-xs text-slate-500">SMTP Password</label>
                          <input
                            type="password"
                            value={adminConfig.smtpPass}
                            disabled={!isSuperAdmin || adminConfig.clearSmtpPass}
                            onChange={(e) => setAdminConfig(prev => ({ ...prev, smtpPass: e.target.value }))}
                            className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500 bg-white"
                            placeholder={adminConfig.smtpPassSet ? `Current: ${adminConfig.smtpPassMasked || 'saved'}` : 'SMTP password'}
                          />
                        </div>
                        <label className="flex items-end gap-2 text-xs text-slate-600 pb-2.5">
                          <input
                            type="checkbox"
                            checked={adminConfig.clearSmtpPass}
                            disabled={!isSuperAdmin || !adminConfig.smtpPassSet}
                            onChange={(e) => setAdminConfig(prev => ({ ...prev, clearSmtpPass: e.target.checked, smtpPass: e.target.checked ? '' : prev.smtpPass }))}
                          />
                          Clear
                        </label>
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500">From Name</label>
                        <input
                          value={adminConfig.smtpFromName}
                          disabled={!isSuperAdmin}
                          onChange={(e) => setAdminConfig(prev => ({ ...prev, smtpFromName: e.target.value }))}
                          className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500 bg-white"
                          placeholder="Seamless Flipbook"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500">From Email</label>
                        <input
                          type="email"
                          value={adminConfig.smtpFromEmail}
                          disabled={!isSuperAdmin}
                          onChange={(e) => setAdminConfig(prev => ({ ...prev, smtpFromEmail: e.target.value }))}
                          className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500 bg-white"
                          placeholder="noreply@smqr.link"
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200/80 space-y-2">
                      <p className="text-xs font-semibold text-slate-700">Printing Cost Savings Formula (shown in Replacement Emails &amp; History)</p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs text-slate-500">Currency</label>
                          <input
                            value={adminConfig.printSavingsCurrency}
                            disabled={!isSuperAdmin}
                            onChange={(e) => setAdminConfig(prev => ({ ...prev, printSavingsCurrency: e.target.value.toUpperCase() }))}
                            className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500 bg-white"
                            placeholder="KES"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-500">Est. Printed Copies / Update</label>
                          <input
                            type="number"
                            min={1}
                            value={adminConfig.printCopiesPerUpdate}
                            disabled={!isSuperAdmin}
                            onChange={(e) => setAdminConfig(prev => ({ ...prev, printCopiesPerUpdate: Math.max(1, Number(e.target.value) || 1) }))}
                            className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500 bg-white"
                            placeholder="50"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-500">Est. Print Cost / Copy</label>
                          <input
                            type="number"
                            min={0}
                            value={adminConfig.printCostPerCopy}
                            disabled={!isSuperAdmin}
                            onChange={(e) => setAdminConfig(prev => ({ ...prev, printCostPerCopy: Math.max(0, Number(e.target.value) || 0) }))}
                            className="w-full px-3 py-2 border rounded-lg disabled:bg-slate-100 disabled:text-slate-500 bg-white"
                            placeholder="150"
                          />
                        </div>
                      </div>
                      <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
                        Example (20 replacements): avoids ~{(20 * (Number(adminConfig.printCopiesPerUpdate) || 50)).toLocaleString()} printed menus, saving an estimated{' '}
                        <strong>
                          {adminConfig.printSavingsCurrency || 'KES'}{' '}
                          {Math.round(20 * (Number(adminConfig.printCopiesPerUpdate) || 50) * (Number(adminConfig.printCostPerCopy) || 0)).toLocaleString()}
                        </strong>
                        .
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-200/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="email"
                        value={testEmailTarget}
                        onChange={(e) => setTestEmailTarget(e.target.value)}
                        placeholder={`Test recipient (default: ${user?.email || 'your email'})`}
                        className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                      />
                      <button
                        type="button"
                        disabled={testEmailLoading}
                        onClick={sendTestReplacementEmail}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        {testEmailLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        Send Test Replacement Email
                      </button>
                    </div>
                  </div>
                </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={saveAdminConfig}
                    disabled={!isSuperAdmin}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed text-white rounded-lg text-sm font-bold transition-all"
                  >
                    Save Configuration
                  </button>
                  <button
                    onClick={testSsoLink}
                    className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-sm font-bold transition-all"
                  >
                    Test SSO Link
                  </button>
                </div>

                <div className="mt-2 text-sm">
                  <span className={cn(
                    "px-2 py-1 rounded-full text-xs font-semibold",
                    ssoTestStatus === 'success' ? 'bg-emerald-100 text-emerald-700' : '',
                    ssoTestStatus === 'error' ? 'bg-rose-100 text-rose-700' : ''
                  )}>
                    {ssoTestStatus === 'idle' ? 'Not tested' : ssoTestStatus === 'success' ? 'Success' : 'Failed'}
                  </span>
                  <span className="ml-2 text-xs text-slate-600">{ssoTestMessage}</span>
                </div>
              </div>
            </div>
            )}

            {currentAdminSection === 'flipbooks' && (
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <h2 className="text-lg font-bold text-slate-900">All User Flipbooks</h2>
                <button 
                  onClick={fetchAdminData}
                disabled={adminLoading}
                className="p-2 hover:bg-slate-50 rounded-lg text-slate-400 transition-colors"
              >
                <Loader2 className={cn("w-4 h-4", adminLoading && "animate-spin")} />
              </button>
            </div>
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 space-y-3">
              <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={adminFlipbookSearch}
                    onChange={(e) => setAdminFlipbookSearch(e.target.value)}
                    placeholder={
                      adminFlipbookFilterBy === 'link'
                        ? 'Paste exact flipbook link (e.g. https://flipbook.smqr.link/v/id)'
                        : adminFlipbookFilterBy === 'owner'
                        ? 'Search by owner name or email...'
                        : adminFlipbookFilterBy === 'name'
                        ? 'Search by flipbook name...'
                        : 'Search by flipbook name, owner name/email, or exact link...'
                    }
                    className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                  />
                  {adminFlipbookSearch && (
                    <button
                      type="button"
                      onClick={() => setAdminFlipbookSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      title="Clear search"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <select
                    value={adminFlipbookFilterBy}
                    onChange={(e) => setAdminFlipbookFilterBy(e.target.value as 'all' | 'name' | 'owner' | 'link')}
                    className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                    aria-label="Search field"
                  >
                    <option value="all">Search: All fields</option>
                    <option value="name">Search: Flipbook Name</option>
                    <option value="owner">Search: Owner Name</option>
                    <option value="link">Search: Exact Link</option>
                  </select>
                  <select
                    value={adminFlipbookOwnerFilter}
                    onChange={(e) => setAdminFlipbookOwnerFilter(e.target.value)}
                    className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 max-w-[240px] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                    aria-label="Filter by owner"
                  >
                    <option value="all">All Owners ({adminFlipbookOwners.length})</option>
                    {adminFlipbookOwners.map((owner) => (
                      <option key={owner.id} value={owner.id}>
                        {owner.label}
                      </option>
                    ))}
                  </select>
                  {(adminFlipbookSearch || adminFlipbookFilterBy !== 'all' || adminFlipbookOwnerFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setAdminFlipbookSearch('');
                        setAdminFlipbookFilterBy('all');
                        setAdminFlipbookOwnerFilter('all');
                      }}
                      className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              {(adminFlipbookSearch || adminFlipbookOwnerFilter !== 'all') && (
                <div className="text-xs text-slate-500">
                  Showing <span className="font-semibold text-slate-700">{filteredAdminFlipbooks.length}</span> of{' '}
                  <span className="font-semibold text-slate-700">{allFlipbooks.length}</span> flipbooks
                  {adminFlipbookFilterBy === 'link' && adminFlipbookSearch.trim() && (
                    <span className="ml-2 text-blue-600">(exact link match)</span>
                  )}
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/50">
                    <th className="px-6 py-4 text-[10px] font-mono text-slate-400 uppercase tracking-widest">Flipbook Name</th>
                    <th className="px-6 py-4 text-[10px] font-mono text-slate-400 uppercase tracking-widest">Owner</th>
                    <th className="px-6 py-4 text-[10px] font-mono text-slate-400 uppercase tracking-widest">Created</th>
                    <th className="px-6 py-4 text-[10px] font-mono text-slate-400 uppercase tracking-widest">Replaced</th>
                    <th className="px-6 py-4 text-[10px] font-mono text-slate-400 uppercase tracking-widest">Live (30 min)</th>
                    <th className="px-6 py-4 text-[10px] font-mono text-slate-400 uppercase tracking-widest text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAdminFlipbooks.map((fb) => (
                    <tr key={fb.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">{fb.name}</div>
                            <button
                              type="button"
                              onClick={() => {
                                const link = getFlipbookShareLink(fb.id);
                                navigator.clipboard.writeText(link);
                                notify('success', 'Flipbook link copied to clipboard');
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-blue-600 transition-colors mt-0.5"
                              title={`Click to copy exact link: ${getFlipbookShareLink(fb.id)}`}
                            >
                              <LinkIcon className="w-3 h-3 shrink-0" />
                              <span className="truncate max-w-[200px]">/v/{fb.id}</span>
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          {fb.owner_name && (
                            <span className="text-xs font-semibold text-slate-800">{fb.owner_name}</span>
                          )}
                          <span className="text-xs text-slate-500">{fb.owner_email}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-xs text-slate-400">{new Date(fb.created_at).toLocaleDateString()}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-xs text-sky-700 bg-sky-50 border border-sky-100 px-2 py-0.5 rounded-full">
                          {fb.replacement_count || 0}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-full">
                          {adminPresence?.counts?.[fb.id] ?? 0}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={() => window.open(`/v/${fb.id}`, '_blank')}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-blue-600 hover:text-white rounded-lg text-[10px] font-bold text-slate-600 transition-all"
                          >
                            View
                          </button>
                          <button
                            onClick={() => openVersionHistory(fb)}
                            className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1"
                            title="View & restore previous copies"
                          >
                            <History className="w-3 h-3" />
                            Versions{Number(fb.version_count || 0) > 0 ? ` (${fb.version_count})` : ''}
                          </button>
                          <button 
                            onClick={() => openTransferModal(fb)}
                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1"
                            title="Transfer flipbook to another user"
                          >
                            <ArrowRightLeft className="w-3 h-3" />
                            Transfer
                          </button>
                          <button 
                            onClick={() => handleImpersonate(fb.owner_id)}
                            className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg text-[10px] font-bold transition-all"
                          >
                            Login as User
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredAdminFlipbooks.length === 0 && (
                    <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-slate-400 text-sm italic">
                        No flipbooks match this search.
                      </td>
                    </tr>
                  )}
                </tbody>
                </table>
              </div>
            </div>
            )}

            {currentAdminSection === 'users' && (
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <h2 className="text-lg font-bold text-slate-900">Users</h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setAdminCreateOpen((open) => !open)}
                    className="inline-flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all"
                  >
                    <UserPlus className="w-4 h-4" />
                    New User
                  </button>
                  <button 
                    onClick={fetchAdminData}
                    disabled={adminLoading}
                    className="p-2 hover:bg-slate-50 rounded-lg text-slate-400 transition-colors"
                  >
                    <Loader2 className={cn("w-4 h-4", adminLoading && "animate-spin")} />
                  </button>
                </div>
              </div>
              {adminCreateOpen && (
                <form onSubmit={createAdminManagedUser} className="px-6 py-4 border-b border-slate-100 bg-blue-50/40">
                  <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr_1fr_auto_auto] gap-3 items-end">
                    <div>
                      <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1.5">Email</label>
                      <input
                        type="email"
                        required
                        value={adminCreateForm.email}
                        onChange={(e) => setAdminCreateForm((prev) => ({ ...prev, email: e.target.value }))}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                        placeholder="user@example.com"
                        autoComplete="off"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1.5">Name</label>
                      <input
                        value={adminCreateForm.name}
                        onChange={(e) => setAdminCreateForm((prev) => ({ ...prev, name: e.target.value }))}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                        placeholder="Optional"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1.5">Password</label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={adminCreateForm.password}
                        onChange={(e) => setAdminCreateForm((prev) => ({ ...prev, password: e.target.value }))}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                        placeholder="Minimum 8 chars"
                        autoComplete="new-password"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1.5">Role</label>
                      <select
                        value={adminCreateForm.role}
                        onChange={(e) => setAdminCreateForm((prev) => ({ ...prev, role: e.target.value as UserRole }))}
                        disabled={!isSuperAdmin}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 rounded-lg"
                      >
                        {USER_ROLES.map((role) => (
                          <option key={role} value={role}>{formatRole(role)}</option>
                        ))}
                      </select>
                    </div>
                    <button
                      disabled={adminCreateLoading}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg text-xs font-bold"
                    >
                      {adminCreateLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                      Create
                    </button>
                  </div>
                </form>
              )}
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                <div className="relative max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={adminUserSearch}
                    onChange={(e) => setAdminUserSearch(e.target.value)}
                    placeholder="Search users by name or email"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/50">
                      <th className="px-6 py-4 text-[10px] font-mono text-slate-400 uppercase tracking-widest">User</th>
                      <th className="px-6 py-4 text-[10px] font-mono text-slate-400 uppercase tracking-widest">Role</th>
                      <th className="px-6 py-4 text-[10px] font-mono text-slate-400 uppercase tracking-widest">Status</th>
                      <th className="px-6 py-4 text-[10px] font-mono text-slate-400 uppercase tracking-widest">Password</th>
                      <th className="px-6 py-4 text-[10px] font-mono text-slate-400 uppercase tracking-widest">Flipbooks</th>
                      <th className="px-6 py-4 text-[10px] font-mono text-slate-400 uppercase tracking-widest">Created</th>
                      <th className="px-6 py-4 text-[10px] font-mono text-slate-400 uppercase tracking-widest text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAdminUsers.map((u) => {
                      const isSuspended = Boolean(u.suspended_at);
                      const canSuspendUser =
                        u.id !== user?.id &&
                        isAdminRole(user?.role) &&
                        !isSuspended &&
                        (isSuperAdmin || !isAdminRole(u.role));
                      const canRestoreUser =
                        isSuspended &&
                        isAdminRole(user?.role) &&
                        (isSuperAdmin || !isAdminRole(u.role));

                      return (
                      <tr key={u.id} className={cn("hover:bg-slate-50/50 transition-colors", isSuspended && "bg-rose-50/30")}>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                              <UserCircle className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-medium text-slate-900 truncate" title={u.email}>{u.email}</span>
                                {isAdminRole(user?.role) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingUserEmail({ id: u.id, email: u.email });
                                      setNewEmailInput(u.email);
                                    }}
                                    className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-blue-600 transition-colors"
                                    title="Edit user email / sync with Seamless QR Code"
                                  >
                                    <Mail className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                              <div className="flex items-center gap-2 mt-0.5">
                                {u.external_user_id && (
                                  <span className="text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded font-mono">
                                    SMQR #{u.external_user_id}
                                  </span>
                                )}
                                {u.name && (
                                  <span className="text-[11px] text-slate-500 truncate">{u.name}</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn(
                            "inline-flex items-center rounded-md px-2 py-1 text-[10px] font-bold uppercase",
                            u.role === 'superadmin' ? "bg-violet-50 text-violet-700" : u.role === 'admin' ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                          )}>
                            {formatRole(u.role)}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn(
                            "inline-flex items-center rounded-md px-2 py-1 text-[10px] font-bold uppercase",
                            isSuspended ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
                          )}>
                            {isSuspended ? 'Suspended' : 'Active'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn(
                            "inline-flex items-center rounded-md px-2 py-1 text-[10px] font-bold uppercase",
                            u.has_password ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-500"
                          )}>
                            {u.has_password ? 'Set' : 'Not Set'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-0.5">
                            {(() => {
                              const rawUserLimit = u.flipbooks_limit ?? u.max_flipbooks;
                              const userLimit =
                                rawUserLimit !== null && rawUserLimit !== undefined && rawUserLimit !== '' && Number(rawUserLimit) >= 0
                                  ? Math.floor(Number(rawUserLimit))
                                  : null;
                              return (
                                <>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-semibold text-slate-700">
                                      {u.flipbook_count || 0}{userLimit !== null ? ` / ${userLimit}` : ''}
                                    </span>
                                    {isAdminRole(user?.role) && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingUserPlan({
                                            id: u.id,
                                            email: u.email,
                                            planName: u.external_plan_name || '',
                                            currentLimit: userLimit
                                          });
                                          setPlanLimitInput(userLimit === null ? '-1' : String(userLimit));
                                          setPlanNameInput(u.external_plan_name || '');
                                          setApplyToAllOnPlan(Boolean(u.external_plan_name));
                                        }}
                                        className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-100 hover:bg-blue-100 text-slate-500 hover:text-blue-700 transition-colors"
                                        title="Edit user / plan flipbooks limit"
                                      >
                                        Edit limit
                                      </button>
                                    )}
                                  </div>
                                  {(u.external_plan_name || userLimit !== null) && (
                                    <span className="text-[10px] text-slate-400 truncate max-w-[160px]">
                                      {u.external_plan_name || 'Synced'} {userLimit === null ? '(Unlimited)' : `(Max ${userLimit})`}
                                    </span>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-xs text-slate-400">
                            {u.created_at ? new Date(u.created_at).toLocaleDateString() : '-'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <select
                              value={USER_ROLES.includes(u.role) ? u.role : 'user'}
                              onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                              disabled={!isSuperAdmin || u.id === user?.id || u.role === 'superadmin'}
                              className="px-3 py-1.5 bg-white border border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed text-slate-700 rounded-lg text-[10px] font-bold transition-all"
                              title={!isSuperAdmin ? 'Superadmin only' : u.id === user?.id ? 'Current user role cannot be changed here' : u.role === 'superadmin' ? 'Superadmin role cannot be removed' : 'Change role'}
                            >
                              {USER_ROLES.map((role) => (
                                <option key={role} value={role}>{formatRole(role)}</option>
                              ))}
                            </select>
                            <button
                              onClick={() => updateUserSuspension(u, !isSuspended)}
                              disabled={isSuspended ? !canRestoreUser : !canSuspendUser}
                              className={cn(
                                "px-3 py-1.5 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed rounded-lg text-[10px] font-bold transition-all",
                                isSuspended ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-700" : "bg-amber-50 hover:bg-amber-100 text-amber-700"
                              )}
                              title={isSuspended ? 'Restore user access' : 'Suspend user access'}
                            >
                              {isSuspended ? 'Restore' : 'Suspend'}
                            </button>
                            <button
                              onClick={() => openPasswordManager(u)}
                              disabled={isAdminRole(u.role) && !isSuperAdmin}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed text-slate-700 rounded-lg text-[10px] font-bold transition-all"
                              title={isAdminRole(u.role) && !isSuperAdmin ? 'Superadmin only' : 'Set password'}
                            >
                              <KeyRound className="w-3 h-3" />
                              Password
                            </button>
                            <button 
                              onClick={() => handleImpersonate(u.id)}
                              disabled={isSuspended}
                              className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed text-blue-600 rounded-lg text-[10px] font-bold transition-all"
                            >
                              Login as User
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                    {filteredAdminUsers.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-6 py-12 text-center text-slate-400 text-sm italic">
                          No users match this search.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            )}

            {/* Edit User Email Modal */}
            {editingUserEmail && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
                  <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Update User Email</h3>
                        <p className="text-xs text-slate-500">Synchronize or modify account email</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingUserEmail(null)}
                      className="p-1.5 hover:bg-slate-200/60 rounded-lg text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newEmailInput.trim() || !newEmailInput.includes('@')) {
                        notify('error', 'Please enter a valid email address');
                        return;
                      }
                      setSavingEmail(true);
                      try {
                        let key = adminApiKey;
                        if (!key) {
                          const keyRes = await fetch('/api/admin/api-key');
                          if (keyRes.ok) {
                            const kd = await keyRes.json();
                            key = kd.apiKey;
                            setAdminApiKey(key);
                          }
                        }
                        const res = await fetch(`/api/admin/users/${editingUserEmail.id}/email`, {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            'x-app-api-key': key || ''
                          },
                          body: JSON.stringify({
                            email: newEmailInput.trim(),
                            actorUserId: user?.id
                          })
                        });
                        const data = await res.json();
                        if (res.ok) {
                          notify('success', `Email updated to ${data.email}`);
                          setAdminUsers((list) =>
                            list.map((u) => (u.id === editingUserEmail.id ? { ...u, email: data.email } : u))
                          );
                          setEditingUserEmail(null);
                        } else {
                          notify('error', data.error || 'Failed to update email');
                        }
                      } catch (err: any) {
                        notify('error', err?.message || 'Error updating email');
                      } finally {
                        setSavingEmail(false);
                      }
                    }}
                    className="p-5 space-y-4"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Current Email</label>
                      <div className="px-3 py-2 text-sm bg-slate-100 rounded-lg text-slate-600 font-mono truncate">
                        {editingUserEmail.email}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">New Email Address</label>
                      <input
                        type="email"
                        required
                        value={newEmailInput}
                        onChange={(e) => setNewEmailInput(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="e.g. user@app.seamlessqrcode.com"
                        autoFocus
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        Updates flipbook ownership, dashboard access, and syncs with Seamless QR Code.
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEditingUserEmail(null)}
                        className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingEmail || newEmailInput.trim() === editingUserEmail.email}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5"
                      >
                        {savingEmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        Save Email
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {editingUserPlan && (
              <div
                className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50"
                onClick={() => !savingUserPlan && setEditingUserPlan(null)}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-200 overflow-hidden"
                >
                  <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                        <SlidersHorizontal className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Update Flipbooks Limit</h3>
                        <p className="text-xs text-slate-500 truncate max-w-[260px]">{editingUserPlan.email}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingUserPlan(null)}
                      className="p-1.5 hover:bg-slate-200/60 rounded-lg text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const raw = planLimitInput.trim();
                      if (raw === '' || Number.isNaN(Number(raw))) {
                        notify('error', 'Enter a valid number (e.g. 60, or -1 for unlimited)');
                        return;
                      }
                      setSavingUserPlan(true);
                      try {
                        let key = adminApiKey;
                        if (!key) {
                          const keyRes = await fetch('/api/admin/api-key');
                          if (keyRes.ok) {
                            const kd = await keyRes.json();
                            key = kd.apiKey;
                            setAdminApiKey(key);
                          }
                        }
                        const res = await fetch(`/api/admin/users/${editingUserPlan.id}/plan`, {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            'x-app-api-key': key || ''
                          },
                          body: JSON.stringify({
                            flipbooksLimit: Number(raw),
                            planName: planNameInput.trim() || undefined,
                            applyToAllOnPlan,
                            actorUserId: user?.id
                          })
                        });
                        const data = await res.json().catch(() => ({}));
                        if (res.ok) {
                          const label = data.flipbooksLimit === null ? 'Unlimited' : data.flipbooksLimit;
                          notify(
                            'success',
                            applyToAllOnPlan && data.updatedUsersCount > 1
                              ? `Updated flipbooks limit to ${label} for ${data.updatedUsersCount} users on "${data.planName || editingUserPlan.planName}"`
                              : `Flipbooks limit updated to ${label}`
                          );
                          await fetchAdminData();
                          if (user?.id) fetchFlipbooks(user.id);
                          setEditingUserPlan(null);
                        } else {
                          notify('error', data.error || 'Failed to update flipbooks limit');
                        }
                      } catch (err: any) {
                        notify('error', err?.message || 'Error updating flipbooks limit');
                      } finally {
                        setSavingUserPlan(false);
                      }
                    }}
                    className="p-5 space-y-4"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Plan Name</label>
                      <input
                        type="text"
                        value={planNameInput}
                        onChange={(e) => setPlanNameInput(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="e.g. Lifetime deal"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Flipbooks Limit</label>
                      <input
                        type="number"
                        min={-1}
                        required
                        value={planLimitInput}
                        onChange={(e) => setPlanLimitInput(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="e.g. 60 (-1 for unlimited)"
                        autoFocus
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        Total flipbooks allowed. Set <code className="font-mono bg-slate-100 px-1 rounded">-1</code> for unlimited.
                      </p>
                    </div>

                    {(planNameInput.trim() || editingUserPlan.planName) && (
                      <label className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50/70 border border-blue-100 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={applyToAllOnPlan}
                          onChange={(e) => setApplyToAllOnPlan(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span className="text-xs text-slate-700">
                          Apply this limit to <strong>all users</strong> currently on the{' '}
                          <strong>{planNameInput.trim() || editingUserPlan.planName}</strong> plan
                        </span>
                      </label>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEditingUserPlan(null)}
                        className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingUserPlan}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5"
                      >
                        {savingUserPlan ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        Save Limit
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {currentAdminSection === 'resources' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <Code2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">API Docs</h2>
                      <p className="text-sm text-slate-500">Connection references for SSO, OCR, and font providers.</p>
                    </div>
                  </div>
                  <div className="mt-5 space-y-3 text-sm text-slate-600">
                    <p><strong>App API Key:</strong> used by Seamless QR Code SSO and admin routes.</p>
                    <p><strong>NVIDIA OCR:</strong> configured from Integrations to detect scanned menu text.</p>
                    <p><strong>Google Fonts:</strong> configured from Integrations to expand font matching choices.</p>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="text-lg font-bold text-slate-900">System</h2>
                  <div className="mt-4 grid gap-3 text-sm">
                    <button onClick={handleAdminRefresh} className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 font-bold text-white hover:bg-slate-800">
                      <RefreshCw className="h-4 w-4" />
                      Refresh admin cache
                    </button>
                    <button onClick={() => setAdminSection('settings')} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 font-bold text-slate-700 hover:bg-slate-50">
                      <Settings2 className="h-4 w-4" />
                      Open settings
                    </button>
                  </div>
                </div>
              </div>
            )}
          </main>
          </div>
        <ToastViewport />
        <AnimatePresence>
          {adminPasswordUser && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4"
            >
              <motion.form
                initial={{ scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.96, opacity: 0 }}
                onSubmit={updateUserPassword}
                className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-5 shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Set Password</h3>
                    <p className="mt-1 text-xs text-slate-500 break-all">{adminPasswordUser.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdminPasswordUser(null)}
                    className="text-slate-400 hover:text-slate-700 transition-colors"
                    aria-label="Close password dialog"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="mt-5">
                  <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1.5">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={adminPasswordValue}
                    onChange={(e) => setAdminPasswordValue(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    placeholder="Minimum 8 characters"
                    autoComplete="new-password"
                  />
                </div>
                <div className="mt-5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAdminPasswordUser(null)}
                    className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={adminPasswordLoading}
                    className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50"
                  >
                    {adminPasswordLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                    Save Password
                  </button>
                </div>
              </motion.form>
            </motion.div>
          )}
        </AnimatePresence>
        {renderTransferModal()}
        {renderVersionHistoryModal()}
        {renderConfirmModal()}
        </div>
      );
    }

  if (view === 'creator') {
    const canEditPdfDirectly = canUserEditPdfDirectly(user);
    const creatorBackgroundStyle = creatorSettings.backgroundImage
      ? {
          backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.08), rgba(15, 23, 42, 0.08)), url(${creatorSettings.backgroundImage})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          backgroundColor: '#0f172a'
        }
      : undefined;
    const currentPageTextCandidates = pages[currentPage]
      ? getPageTextCandidates(pages[currentPage], currentPage)
      : [];
    const currentPageTextEdits = creatorTextEdits.filter((edit) => edit.pageIndex === currentPage);
    const creatorFitDimensions = pages[0]
      ? getResponsivePageDimensions(pages[0], creatorUsePortrait, creatorViewport, {
          horizontalMargin: isMobile ? 20 : 56,
          verticalMargin: isMobile ? 20 : 48,
          minPageWidth: 260,
          minPageHeight: 360,
          maxPageWidth: 1500,
          maxPageHeight: 1900
        })
      : { pageWidth: 600, pageHeight: 850, spreadWidth: 600, spreadHeight: 850 };
    const creatorPageWidth = Math.round(creatorFitDimensions.pageWidth * creatorZoom);
    const creatorPageHeight = Math.round(creatorFitDimensions.pageHeight * creatorZoom);

    return (
        <div
          className="h-screen bg-slate-100 text-slate-900 flex flex-col overflow-hidden"
          style={creatorBackgroundStyle}
        >
          <header className="shrink-0 min-h-[3.75rem] border-b border-slate-200/80 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2 px-3 md:px-4 py-2 bg-white/95 backdrop-blur-xl z-50 shadow-sm">
          <div className="flex items-center gap-2 min-w-0">
            <button onClick={() => {
              setView('dashboard');
              clearPages();
              setFlipbookName('');
              setEditingFlipbookId(null);
              setCreatorSettings(defaultSettings);
              setCreatorOverlays([]);
              resetCreatorTextEdits();
              setTextEditMode(false);
              setCreatorWorkspace('normal');
              setCreatorZoom(1);
              setOverlayMode('idle');
              setOverlayDraft(null);
              setOverlayUrl('');
              setOverlayTitle('');
            }} className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 shrink-0" title="Back to dashboard">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold truncate text-slate-900">{creatorMode === 'edit' ? 'Edit Flipbook' : 'Create New'}</h1>
              <p className="text-[10px] font-mono uppercase tracking-widest text-slate-400 truncate">
                {creatorWorkspace === 'text' ? 'Text Edit' : 'Normal Edit'}
              </p>
            </div>
          </div>
          {pages.length > 0 && (
            <div className="flex flex-col md:flex-row md:items-center gap-2 w-full lg:w-auto">
              <div className={cn(
                "grid gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1",
                canEditPdfDirectly ? "grid-cols-2 md:w-[260px]" : "grid-cols-1 md:w-[140px]"
              )}>
                <button
                  type="button"
                  onClick={() => switchCreatorWorkspace('normal')}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-colors",
                    creatorWorkspace === 'normal' ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  <Settings2 className="w-4 h-4" />
                  Normal Edit
                </button>
                {canEditPdfDirectly && (
                  <button
                    type="button"
                    onClick={() => switchCreatorWorkspace('text')}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-colors",
                      creatorWorkspace === 'text' ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    <TypeIcon className="w-4 h-4" />
                    Text Edit
                  </button>
                )}
              </div>
              <input 
                type="text" 
                placeholder="Flipbook Name"
                value={flipbookName}
                onChange={(e) => setFlipbookName(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-600 flex-1 md:w-52 text-slate-900"
              />
              <div className="flex items-center justify-center gap-1 rounded-full border border-slate-200 bg-white px-1.5 py-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => handleCreatorZoom(-0.1)}
                  disabled={creatorZoom <= 0.5}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-300"
                  title="Zoom out"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={resetCreatorZoom}
                  className="min-w-[52px] rounded-full px-2 py-1 text-center text-[11px] font-bold tabular-nums text-slate-700 transition-colors hover:bg-slate-100"
                  title="Reset zoom"
                >
                  {Math.round(creatorZoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => handleCreatorZoom(0.1)}
                  disabled={creatorZoom >= 3}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-300"
                  title="Zoom in"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                {creatorMode === 'edit' && (
                  <button
                    onClick={() => replaceFileInputRef.current?.click()}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg text-xs font-bold transition-all"
                  >
                    Replace PDF
                  </button>
                )}
                <button 
                  onClick={saveFlipbook}
                  disabled={!flipbookName || pages.length === 0 || saving}
                  className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 shrink-0 min-w-[120px] shadow-lg shadow-blue-600/20"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{creatorMode === 'edit' ? 'Update' : 'Save'}</span>
                  )}
                </button>
              </div>
            </div>
          )}
        </header>
        <input
          type="file"
          ref={replaceFileInputRef}
          className="hidden"
          accept="application/pdf"
          onChange={handleReplacePdf}
        />
        <input
          type="file"
          ref={backgroundInputRef}
          className="hidden"
          accept="image/*"
          onChange={(e) => {
            handleBackgroundUpload(e.target.files?.[0]);
            e.currentTarget.value = '';
          }}
        />

        <main className={cn(
          "flex-1 min-h-0",
          pages.length > 0
            ? "overflow-y-auto lg:overflow-hidden"
            : cn("flex items-center justify-center overflow-y-auto", creatorSettings.backgroundImage ? "p-8 md:p-10" : "p-6")
        )}>
          <AnimatePresence mode="wait">
            {loading ? (
              <motion.div key="loading" className="flex flex-col items-center gap-4">
                <div className="w-16 h-16 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin" />
                <p className="text-blue-600 font-mono text-sm">{progress}%</p>
              </motion.div>
            ) : pages.length > 0 ? (
              <div className="min-h-full lg:h-full w-full grid grid-cols-1 lg:grid-cols-[76px_minmax(0,1fr)_360px] bg-slate-100">
                <nav className="hidden lg:flex flex-col items-center gap-2 border-r border-slate-200 bg-slate-950 px-2 py-4 text-white">
                  <button
                    type="button"
                    onClick={() => switchCreatorWorkspace('normal')}
                    className={cn(
                      "flex h-14 w-full flex-col items-center justify-center gap-1 rounded-lg text-[10px] font-bold transition-colors",
                      creatorWorkspace === 'normal' ? "bg-white text-slate-950" : "text-slate-300 hover:bg-white/10"
                    )}
                    title="Normal Edit"
                  >
                    <Settings2 className="w-4 h-4" />
                    Normal
                  </button>
                  {canEditPdfDirectly && (
                    <button
                      type="button"
                      onClick={() => switchCreatorWorkspace('text')}
                      className={cn(
                        "flex h-14 w-full flex-col items-center justify-center gap-1 rounded-lg text-[10px] font-bold transition-colors",
                        creatorWorkspace === 'text' ? "bg-emerald-400 text-slate-950" : "text-slate-300 hover:bg-white/10"
                      )}
                      title="Text Edit"
                    >
                      <TypeIcon className="w-4 h-4" />
                      Text
                    </button>
                  )}
                  <div className="mt-2 h-px w-9 bg-white/10" />
                  <button
                    type="button"
                    onClick={() => switchCreatorWorkspace('normal')}
                    className="flex h-14 w-full flex-col items-center justify-center gap-1 rounded-lg text-[10px] font-bold text-slate-300 hover:bg-white/10"
                    title="Interactive layers"
                  >
                    <MousePointer2 className="w-4 h-4" />
                    Layers
                  </button>
                </nav>
                <div ref={creatorCanvasRef} className="min-h-0 w-full overflow-auto p-4 md:p-6 lg:p-8 flex items-start justify-center bg-slate-200/70">
                  <div className="mx-auto w-fit min-w-[280px]">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white/90 px-3 py-2 shadow-sm">
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {creatorWorkspace === 'text' ? 'Text editing canvas' : 'Flipbook preview canvas'}
                        </p>
                        <p className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                          Page {currentPage + 1} / {pages.length}
                        </p>
                      </div>
                      <div className="order-last flex w-full justify-center sm:order-none sm:w-auto">
                        <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-1.5 py-1 shadow-sm">
                          <button
                            type="button"
                            onClick={handleCreatorPrev}
                            disabled={currentPage <= 0}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-300"
                            title="Previous page"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                          <span className="min-w-[74px] text-center text-[11px] font-bold tabular-nums text-slate-700">
                            {currentPage + 1} / {pages.length}
                          </span>
                          <button
                            type="button"
                            onClick={handleCreatorNext}
                            disabled={currentPage >= pages.length - 1}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-300"
                            title="Next page"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                        {creatorWorkspace === 'text' ? (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">{currentPageTextCandidates.length} detected</span>
                        ) : (
                          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-700">{creatorOverlays.length} layers</span>
                        )}
                      </div>
                    </div>
                  <HTMLFlipBook
                    key={`creator-${creatorUsePortrait ? 'single' : 'double'}-${creatorPageWidth}x${creatorPageHeight}-${pages.length}`}
                    width={creatorPageWidth}
                    height={creatorPageHeight}
                    size="fixed"
                    minWidth={creatorPageWidth}
                    maxWidth={creatorPageWidth}
                    minHeight={creatorPageHeight}
                    maxHeight={creatorPageHeight}
                    showCover={true}
                    onFlip={onFlip}
                    className="flip-book mx-auto"
                    ref={flipBookRef}
                    usePortrait={creatorUsePortrait}
                    mobileScrollSupport={true}
                    startPage={currentPage}
                    useMouseEvents={false}
                    disableFlipByClick={true}
                    flippingTime={creatorSettings.flippingTime}
                  >
                    {pages.map((page, index) => (
                      <Page key={index} number={index + 1}>
                        <div className="relative w-full h-full">
                          <img 
                            src={page.dataUrl} 
                            alt="" 
                            className="w-full h-full object-fill" 
                            style={{ imageRendering: 'high-quality' }}
                          />
                          <div 
                            className={cn(
                              "absolute inset-0",
                              overlayMode === 'draw'
                                ? "cursor-crosshair"
                                : textEditMode
                                ? "cursor-default"
                                : "pointer-events-none"
                            )}
                            onPointerDown={(e) => {
                              if (creatorWorkspace === 'text' || textEditMode) e.stopPropagation();
                              handleOverlayPointerDown(index, e);
                            }}
                            onPointerMove={(e) => handleOverlayPointerMove(index, e)}
                            onPointerUp={(e) => handleOverlayPointerUp(index, e)}
                            onClick={(e) => {
                              if (creatorWorkspace === 'text' || textEditMode) {
                                e.stopPropagation();
                                setSelectedTextEditId(null);
                              }
                            }}
                          >
                            {textEditMode && getPageTextCandidates(page, index).map((candidate) => (
                              <button
                                key={candidate.id}
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  createTextEditFromCandidate(candidate);
                                }}
                                className={cn(
                                  "absolute rounded-[2px] border bg-emerald-400/10 transition-colors hover:bg-emerald-400/25",
                                  PRICE_PATTERN.test(candidate.text)
                                    ? "border-amber-500/80"
                                    : "border-emerald-500/70"
                                )}
                                style={{
                                  left: `${candidate.x * 100}%`,
                                  top: `${candidate.y * 100}%`,
                                  width: `${candidate.w * 100}%`,
                                  height: `${candidate.h * 100}%`
                                }}
                                title={`Edit "${candidate.text}"`}
                              />
                            ))}
                            {creatorTextEdits.filter((edit) => edit.pageIndex === index).map((edit) => (
                              <FittedTextEdit
                                key={edit.id}
                                edit={edit}
                                active={selectedTextEditId === edit.id}
                                onSelect={textEditMode ? () => setSelectedTextEditId(edit.id) : undefined}
                                onResizeStart={textEditMode ? startTextEditResize : undefined}
                              />
                            ))}
                            {creatorOverlays.filter((overlay) => overlay.pageIndex === index).map((overlay) => (
                              <div
                                key={overlay.id}
                                className="absolute border-2 border-blue-500/70 bg-blue-500/10 rounded-md"
                                style={{
                                  left: `${overlay.x * 100}%`,
                                  top: `${overlay.y * 100}%`,
                                  width: `${overlay.w * 100}%`,
                                  height: `${overlay.h * 100}%`
                                }}
                              >
                                <div className="absolute -top-5 left-0 text-[10px] bg-blue-600 text-white px-1.5 py-0.5 rounded max-w-[160px] truncate">
                                  {overlay.title || overlay.type.toUpperCase()}
                                </div>
                              </div>
                            ))}
                            {overlayDraft && overlayDraft.pageIndex === index && (
                              <div
                                className="absolute border-2 border-emerald-500/70 bg-emerald-500/10 rounded-md"
                                style={{
                                  left: `${Math.min(overlayDraft.startX, overlayDraft.endX) * 100}%`,
                                  top: `${Math.min(overlayDraft.startY, overlayDraft.endY) * 100}%`,
                                  width: `${Math.abs(overlayDraft.endX - overlayDraft.startX) * 100}%`,
                                  height: `${Math.abs(overlayDraft.endY - overlayDraft.startY) * 100}%`
                                }}
                              />
                            )}
                            {creatorSettings.showLogo && (
                              <div className="absolute bottom-3 right-3 opacity-20 pointer-events-none">
                                <img src="/logo.png" alt="" className="w-10 h-10 object-contain" />
                              </div>
                            )}
                            {creatorSettings.watermarkText && (
                              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                <span className="text-3xl font-bold uppercase tracking-widest text-slate-500/20">
                                  {creatorSettings.watermarkText}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </Page>
                    ))}
                  </HTMLFlipBook>
                  </div>
                </div>

                <aside className="min-h-0 w-full overflow-y-auto border-l border-slate-200 bg-white p-4 shadow-sm lg:block">
                  <div className={cn("space-y-6", creatorWorkspace !== 'normal' && "hidden")}>
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-bold text-slate-900">Viewer Settings</h3>
                      <SlidersHorizontal className="w-4 h-4 text-slate-400" />
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">Theme</label>
                        <select
                          value={creatorSettings.theme}
                          onChange={(e) => setCreatorSettings({ ...creatorSettings, theme: e.target.value as ThemeMode })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                        >
                          <option value="light">Light</option>
                          <option value="slate">Slate</option>
                          <option value="paper">Paper</option>
                          <option value="midnight">Midnight</option>
                        </select>
                      </div>
                        <div>
                          <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">Flip Mode</label>
                          <select
                            value={creatorSettings.flipMode}
                            onChange={(e) => setCreatorSettings({ ...creatorSettings, flipMode: e.target.value as FlipMode })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                          >
                            <option value="flip">Flip</option>
                            <option value="slide">Slide</option>
                            <option value="scroll">Scroll</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">View Mode</label>
                          <select
                            value={creatorSettings.viewMode}
                            onChange={(e) => setCreatorSettings({ ...creatorSettings, viewMode: e.target.value as ViewMode })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                          >
                            <option value="auto">Auto (Device)</option>
                            <option value="single">Single Page</option>
                            <option value="double">Double Page</option>
                        </select>
                      </div>
                        <div>
                          <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">Toolbar Position</label>
                          <select
                            value={creatorSettings.toolbarPosition}
                            onChange={(e) => setCreatorSettings({ ...creatorSettings, toolbarPosition: e.target.value as ToolbarPosition })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                          >
                            <option value="top">Top</option>
                            <option value="bottom">Bottom</option>
                          </select>
                        </div>
                      <div>
                        <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">Flip Speed</label>
                        <input
                          type="range"
                          min={500}
                          max={2000}
                          step={100}
                          value={creatorSettings.flippingTime}
                          onChange={(e) => setCreatorSettings({ ...creatorSettings, flippingTime: Number(e.target.value) })}
                          className="w-full"
                        />
                        <div className="text-xs text-slate-500">{creatorSettings.flippingTime}ms</div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">Default Zoom</label>
                        <input
                          type="range"
                          min={50}
                          max={300}
                          step={5}
                          value={Math.round((creatorSettings.defaultZoom || DEFAULT_VIEWER_ZOOM) * 100)}
                          onChange={(e) => setCreatorSettings({ ...creatorSettings, defaultZoom: Number(e.target.value) / 100 })}
                          className="w-full"
                        />
                        <div className="text-xs text-slate-500">{Math.round((creatorSettings.defaultZoom || DEFAULT_VIEWER_ZOOM) * 100)}%</div>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-2">Background Photo</label>
                        {creatorSettings.backgroundImage ? (
                          <div className="space-y-2">
                            <div
                              className="h-20 rounded-lg border border-slate-200 bg-cover bg-center"
                              style={{ backgroundImage: `url(${creatorSettings.backgroundImage})` }}
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => backgroundInputRef.current?.click()}
                                className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors"
                              >
                                Replace
                              </button>
                              <button
                                type="button"
                                onClick={() => setCreatorSettings({ ...creatorSettings, backgroundImage: '' })}
                                className="px-3 py-2 rounded-lg text-xs font-bold border border-rose-100 bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => backgroundInputRef.current?.click()}
                            className="w-full px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors flex items-center justify-center gap-2"
                          >
                            <Upload className="w-4 h-4" />
                            Upload Photo
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setCreatorSettings({ ...creatorSettings, showControls: !creatorSettings.showControls })}
                          className={cn(
                            "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                            creatorSettings.showControls ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200"
                          )}
                        >
                          {creatorSettings.showControls ? <Eye className="w-4 h-4 inline-block mr-1" /> : <EyeOff className="w-4 h-4 inline-block mr-1" />}
                          All UI
                        </button>
                        <button
                          onClick={() => setCreatorSettings({ ...creatorSettings, showLogo: !creatorSettings.showLogo })}
                          className={cn(
                            "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                            creatorSettings.showLogo ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200"
                          )}
                        >
                          Logo
                        </button>
                      </div>
                        <div className={cn("grid grid-cols-2 gap-2", !creatorSettings.showControls && "opacity-60")}>
                          <button
                            disabled={!creatorSettings.showControls}
                            onClick={() => setCreatorSettings({ ...creatorSettings, showToolbar: !creatorSettings.showToolbar })}
                          className={cn(
                            "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                            creatorSettings.showToolbar ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200",
                            !creatorSettings.showControls && "cursor-not-allowed"
                          )}
                        >
                          Toolbar
                        </button>
                          <button
                            disabled={!creatorSettings.showControls}
                            onClick={() => setCreatorSettings({ ...creatorSettings, showNavigation: !creatorSettings.showNavigation })}
                            className={cn(
                              "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                              creatorSettings.showNavigation ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200",
                              !creatorSettings.showControls && "cursor-not-allowed"
                            )}
                          >
                            Navigation
                          </button>
                        </div>
                        <div
                          className={cn(
                            "grid grid-cols-2 gap-2",
                            (!creatorSettings.showControls || !creatorSettings.showNavigation) && "opacity-60"
                          )}
                        >
                          <button
                            disabled={!creatorSettings.showControls || !creatorSettings.showNavigation}
                            onClick={() => setCreatorSettings({ ...creatorSettings, showPageSlider: !creatorSettings.showPageSlider })}
                            className={cn(
                              "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                              creatorSettings.showPageSlider ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200",
                              (!creatorSettings.showControls || !creatorSettings.showNavigation) && "cursor-not-allowed"
                            )}
                          >
                            Page Slider
                          </button>
                          <button
                            disabled={!creatorSettings.showControls || !creatorSettings.showNavigation}
                            onClick={() => setCreatorSettings({ ...creatorSettings, showSideArrows: !creatorSettings.showSideArrows })}
                            className={cn(
                              "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                              creatorSettings.showSideArrows ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200",
                              (!creatorSettings.showControls || !creatorSettings.showNavigation) && "cursor-not-allowed"
                            )}
                          >
                            Side Arrows
                          </button>
                          <button
                            disabled={!creatorSettings.showControls || !creatorSettings.showNavigation}
                            onClick={() => setCreatorSettings({ ...creatorSettings, showMobileBottomNav: !creatorSettings.showMobileBottomNav })}
                            className={cn(
                              "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                              creatorSettings.showMobileBottomNav ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200",
                              (!creatorSettings.showControls || !creatorSettings.showNavigation) && "cursor-not-allowed"
                            )}
                          >
                            Mobile Bottom
                          </button>
                        </div>
                        <div
                          className={cn(
                            "grid grid-cols-2 gap-2",
                            (!creatorSettings.showControls || !creatorSettings.showToolbar) && "opacity-60"
                          )}
                        >
                          <button
                            disabled={!creatorSettings.showControls || !creatorSettings.showToolbar}
                            onClick={() => setCreatorSettings({ ...creatorSettings, showModeSelect: !creatorSettings.showModeSelect })}
                            className={cn(
                              "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                              creatorSettings.showModeSelect ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200",
                              (!creatorSettings.showControls || !creatorSettings.showToolbar) && "cursor-not-allowed"
                            )}
                          >
                            Mode
                          </button>
                          <button
                            disabled={!creatorSettings.showControls || !creatorSettings.showToolbar}
                            onClick={() => setCreatorSettings({ ...creatorSettings, showLiveViewers: !creatorSettings.showLiveViewers })}
                            className={cn(
                              "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                              creatorSettings.showLiveViewers ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200",
                              (!creatorSettings.showControls || !creatorSettings.showToolbar) && "cursor-not-allowed"
                            )}
                          >
                            Live Badge
                          </button>
                          <button
                            disabled={!creatorSettings.showControls || !creatorSettings.showToolbar}
                            onClick={() => setCreatorSettings({ ...creatorSettings, showSearch: !creatorSettings.showSearch })}
                            className={cn(
                              "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                              creatorSettings.showSearch ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200",
                              (!creatorSettings.showControls || !creatorSettings.showToolbar) && "cursor-not-allowed"
                            )}
                          >
                            Search
                          </button>
                          <button
                            disabled={!creatorSettings.showControls || !creatorSettings.showToolbar}
                            onClick={() => setCreatorSettings({ ...creatorSettings, showShare: !creatorSettings.showShare })}
                            className={cn(
                              "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                              creatorSettings.showShare ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200",
                              (!creatorSettings.showControls || !creatorSettings.showToolbar) && "cursor-not-allowed"
                            )}
                          >
                            Share
                          </button>
                          <button
                            disabled={!creatorSettings.showControls || !creatorSettings.showToolbar}
                            onClick={() => setCreatorSettings({ ...creatorSettings, showSound: !creatorSettings.showSound })}
                            className={cn(
                              "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                              creatorSettings.showSound ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200",
                              (!creatorSettings.showControls || !creatorSettings.showToolbar) && "cursor-not-allowed"
                            )}
                          >
                            Sound
                          </button>
                          <button
                            disabled={!creatorSettings.showControls || !creatorSettings.showToolbar}
                            onClick={() => setCreatorSettings({ ...creatorSettings, showZoom: !creatorSettings.showZoom })}
                            className={cn(
                              "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                              creatorSettings.showZoom ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200",
                              (!creatorSettings.showControls || !creatorSettings.showToolbar) && "cursor-not-allowed"
                            )}
                          >
                            Zoom
                          </button>
                          <button
                            disabled={!creatorSettings.showControls || !creatorSettings.showToolbar}
                            onClick={() => setCreatorSettings({ ...creatorSettings, showFullscreen: !creatorSettings.showFullscreen })}
                            className={cn(
                              "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                              creatorSettings.showFullscreen ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200",
                              (!creatorSettings.showControls || !creatorSettings.showToolbar) && "cursor-not-allowed"
                            )}
                          >
                            Fullscreen
                          </button>
                        </div>
                      <button
                        onClick={() => setCreatorSettings({ ...creatorSettings, soundEnabled: !creatorSettings.soundEnabled })}
                        className={cn(
                          "w-full px-3 py-2 rounded-lg text-xs font-bold border transition-colors flex items-center justify-center gap-2",
                          creatorSettings.soundEnabled ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200"
                        )}
                      >
                        {creatorSettings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                        Page Flip Sound
                      </button>
                      <div>
                        <label className="block text-[10px] font-mono text-slate-400 uppercase tracking-widest mb-1">Watermark Text</label>
                        <input
                          value={creatorSettings.watermarkText}
                          onChange={(e) => setCreatorSettings({ ...creatorSettings, watermarkText: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                          placeholder="Optional"
                        />
                      </div>
                    </div>
                  </div>

                  </div>

                  <div className={cn("space-y-3", (!canEditPdfDirectly || creatorWorkspace !== 'text') && "hidden")}>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Menu Text</h3>
                        <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">
                          {currentPageTextEdits.length} edits / {currentPageTextCandidates.length} detected
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white">
                          <button
                            type="button"
                            onClick={undoTextEditChange}
                            disabled={!canUndoTextEdit}
                            className="inline-flex h-9 w-9 items-center justify-center text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
                            title="Undo text edit"
                            aria-label="Undo text edit"
                          >
                            <Undo2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={redoTextEditChange}
                            disabled={!canRedoTextEdit}
                            className="inline-flex h-9 w-9 items-center justify-center border-l border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
                            title="Redo text edit"
                            aria-label="Redo text edit"
                          >
                            <Redo2 className="h-4 w-4" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setTextEditMode((active) => !active);
                            setOverlayMode('idle');
                          }}
                          className={cn(
                            "px-3 py-2 rounded-lg text-xs font-bold border transition-colors",
                            textEditMode
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-white text-slate-600 border-slate-200"
                          )}
                        >
                          {textEditMode ? 'Editing' : 'Text'}
                        </button>
                      </div>
                    </div>

                    {selectedTextEdit ? (
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 space-y-3">
                        <div>
                          <label className="block text-[10px] font-mono text-emerald-700 uppercase tracking-widest mb-1">Original</label>
                          <div className="rounded-lg border border-emerald-100 bg-white px-3 py-2 text-xs font-semibold text-slate-500 line-through">
                            {selectedTextEdit.originalText || '-'}
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-mono text-emerald-700 uppercase tracking-widest mb-1">Replacement</label>
                          <input
                            value={selectedTextEdit.text}
                            onChange={(e) => updateTextEdit(selectedTextEdit.id, { text: e.target.value })}
                            className="w-full bg-white border border-emerald-200 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:border-emerald-500"
                            style={{ fontFamily: getMenuTextCssFontFamily(selectedTextEdit.fontFamily) }}
                            autoFocus
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-mono text-emerald-700 uppercase tracking-widest mb-1">Detected Font</label>
                            <div className="h-9 rounded-lg border border-emerald-100 bg-white px-2 py-2 text-[11px] font-semibold text-slate-500 truncate">
                              {formatDetectedFont(selectedTextEdit)}
                            </div>
                          </div>
                          <div>
                            <label className="block text-[10px] font-mono text-emerald-700 uppercase tracking-widest mb-1">Detected Size</label>
                            <div className="h-9 rounded-lg border border-emerald-100 bg-white px-2 py-2 text-[11px] font-semibold text-slate-500">
                              {formatDetectedFontSize(selectedTextEdit.detectedFontSize)}
                            </div>
                          </div>
                        </div>
                        <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[10px] font-mono uppercase tracking-widest text-blue-700">AI Font Match</div>
                              <div className="truncate text-[11px] font-semibold text-blue-900">
                                {selectedTextEdit.matchReason || 'Use OCR metadata to fit font and size.'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => applyAiTextMatch(selectedTextEdit)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-2 text-[11px] font-bold text-white hover:bg-blue-700"
                              title="Match font and size from OCR"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              AI Match
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-mono text-emerald-700 uppercase tracking-widest mb-1">Font Type</label>
                            <input
                              value={fontSearch}
                              onChange={(e) => setFontSearch(e.target.value)}
                              className="mb-1 w-full bg-white border border-emerald-100 rounded-lg px-2 py-1.5 text-[11px]"
                              placeholder={fontCatalogLoading ? 'Loading fonts...' : fontCatalogSource === 'google' ? 'Search Google Fonts' : 'Search fonts'}
                            />
                            <select
                              value={selectedTextEdit.fontFamily}
                              onChange={(e) => {
                                const fontFamily = normalizeMenuTextFontFamily(e.target.value);
                                updateTextEdit(selectedTextEdit.id, { fontFamily });
                                loadGoogleFontFamilies([fontFamily]);
                              }}
                              className="w-full bg-white border border-emerald-200 rounded-lg px-2 py-2 text-xs"
                              style={{ fontFamily: getMenuTextCssFontFamily(selectedTextEdit.fontFamily) }}
                            >
                              {filteredMenuFonts.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}{option.source === 'google' ? ' - Google' : ''}
                                </option>
                              ))}
                            </select>
                            <input
                              value={selectedTextEdit.fontFamily}
                              onChange={(e) => updateTextEdit(selectedTextEdit.id, { fontFamily: normalizeMenuTextFontFamily(e.target.value) })}
                              className="mt-1 w-full bg-white border border-emerald-100 rounded-lg px-2 py-1.5 text-[11px]"
                              placeholder="Exact family name"
                              style={{ fontFamily: getMenuTextCssFontFamily(selectedTextEdit.fontFamily) }}
                            />
                            {fontCatalogWarning && (
                              <p className="mt-1 text-[10px] text-amber-700">{fontCatalogWarning}</p>
                            )}
                          </div>
                          <div>
                            <label className="block text-[10px] font-mono text-emerald-700 uppercase tracking-widest mb-1">Font Size</label>
                            <input
                              type="number"
                              min={4}
                              max={220}
                              step={1}
                              value={selectedTextEdit.fontSize || ''}
                              onChange={(e) => {
                                const value = Number(e.target.value);
                                updateTextEdit(selectedTextEdit.id, {
                                  fontSize: e.target.value && Number.isFinite(value) ? clamp(value, 4, 220) : undefined
                                });
                              }}
                              placeholder="Auto"
                              className="w-full bg-white border border-emerald-200 rounded-lg px-2 py-2 text-xs"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-mono text-emerald-700 uppercase tracking-widest mb-1">Kind</label>
                            <select
                              value={selectedTextEdit.type}
                              onChange={(e) => {
                                const type = e.target.value as MenuTextEdit['type'];
                                updateTextEdit(selectedTextEdit.id, {
                                  type,
                                  align: type === 'price' ? 'right' : selectedTextEdit.align,
                                  fontWeight: type === 'price' ? 700 : selectedTextEdit.fontWeight
                                });
                              }}
                              className="w-full bg-white border border-emerald-200 rounded-lg px-2 py-2 text-xs"
                            >
                              <option value="name">Name</option>
                              <option value="price">Price</option>
                              <option value="other">Other</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-mono text-emerald-700 uppercase tracking-widest mb-1">Align</label>
                            <select
                              value={selectedTextEdit.align}
                              onChange={(e) => updateTextEdit(selectedTextEdit.id, { align: e.target.value as MenuTextEdit['align'] })}
                              className="w-full bg-white border border-emerald-200 rounded-lg px-2 py-2 text-xs"
                            >
                              <option value="left">Left</option>
                              <option value="center">Center</option>
                              <option value="right">Right</option>
                            </select>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <label className="text-[10px] font-mono text-emerald-700 uppercase tracking-widest">
                            Text
                            <input
                              type="color"
                              value={selectedTextEdit.color}
                              onChange={(e) => updateTextEdit(selectedTextEdit.id, { color: e.target.value })}
                              className="mt-1 h-9 w-full rounded-lg border border-emerald-200 bg-white"
                            />
                          </label>
                          <label className="text-[10px] font-mono text-emerald-700 uppercase tracking-widest">
                            Patch
                            <input
                              type="color"
                              value={selectedTextEdit.backgroundColor}
                              onChange={(e) => updateTextEdit(selectedTextEdit.id, { backgroundColor: e.target.value })}
                              className="mt-1 h-9 w-full rounded-lg border border-emerald-200 bg-white"
                            />
                          </label>
                          <label className="text-[10px] font-mono text-emerald-700 uppercase tracking-widest">
                            Weight
                            <input
                              type="number"
                              min={300}
                              max={900}
                              step={100}
                              value={selectedTextEdit.fontWeight}
                              onChange={(e) => updateTextEdit(selectedTextEdit.id, { fontWeight: Number(e.target.value) || 500 })}
                              className="mt-1 h-9 w-full rounded-lg border border-emerald-200 bg-white px-2 text-xs"
                            />
                          </label>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => updateTextEdit(selectedTextEdit.id, { text: selectedTextEdit.originalText })}
                            className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                          >
                            Reset
                          </button>
                          <button
                            type="button"
                            onClick={() => removeTextEdit(selectedTextEdit.id)}
                            className="px-3 py-2 rounded-lg text-xs font-bold border border-rose-100 bg-rose-50 text-rose-600 hover:bg-rose-100"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs font-semibold text-slate-600">
                          {currentPageTextCandidates.length > 0 ? 'Detected text ready.' : 'No detected text on this page.'}
                        </p>
                      </div>
                    )}

                    {currentPageTextEdits.length > 0 && (
                      <div className="space-y-2">
                        {currentPageTextEdits.map((edit) => (
                          <button
                            key={edit.id}
                            type="button"
                            onClick={() => {
                              setTextEditMode(true);
                              setSelectedTextEditId(edit.id);
                            }}
                            className={cn(
                              "w-full text-left rounded-lg border px-3 py-2 transition-colors",
                              selectedTextEditId === edit.id
                                ? "border-emerald-300 bg-emerald-50"
                                : "border-slate-200 bg-white hover:bg-slate-50"
                            )}
                          >
                            <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">{edit.type}</div>
                            <div
                              className="text-xs font-bold text-slate-800 truncate"
                              style={{ fontFamily: getMenuTextCssFontFamily(edit.fontFamily) }}
                            >
                              {edit.text || edit.originalText}
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-400 truncate">
                              {edit.fontFamily || DEFAULT_MENU_TEXT_FONT}
                              {edit.fontSize ? ` - ${Math.round(edit.fontSize)} px` : ' - auto size'}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className={cn("border-t border-slate-100 pt-4 space-y-3", creatorWorkspace !== 'normal' && "hidden")}>
                    <h3 className="text-sm font-bold text-slate-900">Interactive Layers</h3>
                    <div className="flex items-center gap-2">
                      {(['link', 'audio', 'video'] as OverlayType[]).map((type) => (
                        <button
                          key={type}
                          onClick={() => setOverlayType(type)}
                          className={cn(
                            "flex-1 px-2 py-1.5 rounded-lg text-[10px] font-bold uppercase border",
                            overlayType === type ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200"
                          )}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                    <input
                      type="url"
                      value={overlayUrl}
                      onChange={(e) => setOverlayUrl(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                      placeholder={overlayType === 'link' ? 'https://example.com' : 'Direct media URL'}
                    />
                    <input
                      type="text"
                      value={overlayTitle}
                      onChange={(e) => setOverlayTitle(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                      placeholder="Label (optional)"
                    />
                    <button
                      onClick={() => {
                        setTextEditMode(false);
                        setOverlayMode('draw');
                      }}
                      disabled={!overlayUrl.trim()}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-2 rounded-lg text-xs"
                    >
                      Draw on Page {currentPage + 1}
                    </button>
                    {overlayMode === 'draw' && (
                      <p className="text-[10px] text-slate-500">Click and drag on the page to place the overlay.</p>
                    )}
                    <div className="space-y-2">
                      {creatorOverlays.filter((overlay) => overlay.pageIndex === currentPage).length === 0 && (
                        <p className="text-[10px] text-slate-400">No overlays on this page.</p>
                      )}
                      {creatorOverlays.filter((overlay) => overlay.pageIndex === currentPage).map((overlay) => (
                        <div key={overlay.id} className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                          <div>
                            <p className="text-xs font-bold text-slate-700">{overlay.title || overlay.type.toUpperCase()}</p>
                            <p className="text-[10px] text-slate-400 truncate max-w-[180px]">{overlay.url}</p>
                          </div>
                          <button onClick={() => removeOverlay(overlay.id)} className="text-red-500 text-xs font-bold">
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </aside>
              </div>
            ) : (
              <div 
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={triggerFileInput}
                className={cn(
                  "max-w-md w-full border-2 border-dashed rounded-3xl p-12 text-center cursor-pointer transition-all bg-white shadow-sm hover:shadow-md",
                  isDragging ? "border-blue-600 bg-blue-50" : "border-slate-200 hover:border-blue-400"
                )}
              >
                <Upload className="w-12 h-12 text-blue-600 mx-auto mb-4" />
                <h2 className="text-xl font-bold mb-2 text-slate-900">Upload PDF</h2>
                <p className="text-slate-500 text-sm mb-3">Select a file to start creating your flipbook</p>
                <p className="text-[11px] text-slate-500 mb-6">
                  Maximum PDF size: 50 MB. Larger files should be compressed first with{' '}
                  <a
                    href={ILOVEPDF_COMPRESS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-blue-600 hover:text-blue-700 underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    iLovePDF
                  </a>.
                </p>
                <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} accept="application/pdf" />
                <button className="bg-blue-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-600/20">Select File</button>
              </div>
            )}
          </AnimatePresence>
          </main>
        <AnimatePresence>
          {saving && (
            <motion.div
              key="save-progress"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/45 px-4 backdrop-blur-sm"
              role="status"
              aria-live="polite"
              aria-busy="true"
            >
              <motion.div
                initial={{ y: 16, scale: 0.98, opacity: 0 }}
                animate={{ y: 0, scale: 1, opacity: 1 }}
                exit={{ y: 12, scale: 0.98, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl"
              >
                <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <Loader2 className="h-7 w-7 animate-spin" />
                </div>
                <h2 className="text-lg font-bold text-slate-950">
                  {creatorMode === 'edit' ? 'Publishing Update' : 'Publishing Flipbook'}
                </h2>
                <p className="mt-2 min-h-[2.5rem] text-sm font-medium leading-5 text-slate-500">
                  {saveProgressMessage || 'Saving your flipbook...'}
                </p>
                <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full w-2/5 animate-[pulse_1.1s_ease-in-out_infinite] rounded-full bg-blue-600" />
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        <ToastViewport />
        {renderTransferModal()}
        {renderVersionHistoryModal()}
        {renderConfirmModal()}
        </div>
      );
    }

  if (view === 'viewer') {
    if (!currentFlipbook || !currentFlipbook.pages || currentFlipbook.pages.length === 0) {
        return <ViewerLoadingShell onBack={user ? () => setView('dashboard') : undefined} />;
      }

    const viewerThemeClass =
      viewerSettings.theme === 'midnight'
        ? 'bg-slate-900 text-slate-100'
        : viewerSettings.theme === 'paper'
        ? 'bg-[#f8f4e8] text-slate-900'
        : viewerSettings.theme === 'slate'
        ? 'bg-slate-100 text-slate-900'
        : 'bg-slate-50 text-slate-900';
    const showControls = viewerSettings.showControls;
    const showToolbar = showControls && viewerSettings.showToolbar;
    const showNavigation = showControls && viewerSettings.showNavigation;
    const showLiveViewersBadge = showToolbar && viewerSettings.showLiveViewers;
    const showPageSlider = showNavigation && viewerSettings.showPageSlider;
    const isZoomedPastDefault = isPageDragAllowedForZoom(zoom);
    const showSideArrows = showNavigation && (viewerSettings.showSideArrows || isZoomedPastDefault);
    const showMobileBottomNav = showNavigation && viewerSettings.showMobileBottomNav;
    const showModeSelect = showToolbar && viewerSettings.showModeSelect;
    const showSearchBtn = showToolbar && viewerSettings.showSearch;
    const showShareBtn = showToolbar && viewerSettings.showShare;
    const showSoundBtn = showToolbar && viewerSettings.showSound;
    const showZoomControls = showToolbar && viewerSettings.showZoom;
    const showFullscreenBtn = showToolbar && viewerSettings.showFullscreen;
    const viewerScale = zoom;
    const toolbarPosition = viewerSettings.toolbarPosition || 'top';
    const toolbarIsBottom = toolbarPosition === 'bottom';
    const hasViewerBackground = Boolean(viewerSettings.backgroundImage);
    const swipeNavigationEnabled = !isZoomedPastDefault && !isPinching;
    const viewerOverlays: OverlayItem[] = currentFlipbook?.overlays || [];
    const viewerTextEdits: MenuTextEdit[] = (currentFlipbook?.textEdits || []).map((edit: any, index: number) =>
      normalizeTextEdit({ ...edit, id: edit?.id || `viewer-text-edit-${index}` })
    );
    const viewerFitDimensions = getResponsivePageDimensions(currentFlipbook?.pages?.[0], viewerUsePortrait, viewerViewport, {
      horizontalMargin: hasViewerBackground ? (isMobile ? 24 : 96) : (isMobile ? 8 : 48),
      verticalMargin: hasViewerBackground ? (isMobile ? 24 : 96) : (isMobile ? 8 : 48),
      minPageWidth: 260,
      minPageHeight: 360,
      maxPageWidth: 1600,
      maxPageHeight: 2100
    });
    const slideFitDimensions = getResponsivePageDimensions(currentFlipbook?.pages?.[currentPage], true, viewerViewport, {
      horizontalMargin: hasViewerBackground ? (isMobile ? 24 : 96) : (isMobile ? 8 : 48),
      verticalMargin: hasViewerBackground ? (isMobile ? 24 : 96) : (isMobile ? 8 : 48),
      minPageWidth: 260,
      minPageHeight: 360,
      maxPageWidth: 1600,
      maxPageHeight: 2100
    });
    const currentPageRatio = getPageRatio(currentFlipbook?.pages?.[currentPage]);
    const viewerBackgroundStyle = viewerSettings.backgroundImage
      ? {
          backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.08), rgba(15, 23, 42, 0.08)), url(${viewerSettings.backgroundImage})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          backgroundColor: '#0f172a'
        }
      : undefined;
    const isScrollMode = viewerSettings.flipMode === 'scroll';
    const baseScrollMaxRem = hasViewerBackground ? 48 : 56;
    const scrollMaxRem = baseScrollMaxRem * viewerScale;
    const viewerContentStyle =
      isScrollMode
        ? {
            width: `${Math.round(viewerScale * 100)}%`,
            maxWidth: `${scrollMaxRem.toFixed(1)}rem`
          }
        : {
            transform: `translate3d(${viewerPan.x}px, ${viewerPan.y}px, 0px) scale(${viewerScale})`
          };

    const renderViewerOverlays = (pageIndex: number) =>
      viewerOverlays
        .filter((overlay) => overlay.pageIndex === pageIndex)
        .map((overlay) => (
          <div
            key={overlay.id}
            className="absolute rounded-md shadow-lg"
            style={{
              left: `${overlay.x * 100}%`,
              top: `${overlay.y * 100}%`,
              width: `${overlay.w * 100}%`,
              height: `${overlay.h * 100}%`
            }}
          >
            {overlay.type === 'link' ? (
              <a
                href={overlay.url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-full flex items-center justify-center rounded-md bg-blue-600/10 border border-blue-500/40 p-2"
              >
                <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wide shadow-lg shadow-blue-600/25">
                  <LinkIcon className="w-3 h-3" />
                  {overlay.title || 'Open Link'}
                </span>
              </a>
            ) : overlay.type === 'audio' ? (
              <div className="w-full h-full bg-white/90 border border-slate-200 rounded-md p-2 flex flex-col justify-between">
                <span className="text-[9px] uppercase font-mono text-slate-500">
                  {overlay.title || 'Audio'}
                </span>
                <audio controls src={overlay.url} className="w-full mt-2" />
              </div>
            ) : (
              <video controls src={overlay.url} className="w-full h-full rounded-md object-cover" />
            )}
          </div>
        ));

    const renderViewerTextEdits = (pageIndex: number) =>
      viewerTextEdits
        .filter((edit) => edit.pageIndex === pageIndex)
        .map((edit) => (
          <FittedTextEdit key={edit.id} edit={edit} />
        ));

    const isZoomedIn = isPageDragAllowedForZoom(zoom);
    const viewerMainClass =
      viewerSettings.flipMode === 'scroll'
        ? cn(
            'flex-1 basis-0 min-h-0 relative flex justify-center items-start custom-scrollbar overscroll-contain overflow-y-auto',
            isZoomedIn ? (isViewerPanning ? 'cursor-grabbing select-none overflow-x-auto' : 'cursor-grab overflow-x-auto') : 'overflow-x-hidden',
            hasViewerBackground ? 'px-5 py-6 sm:px-8 md:px-12 md:py-10' : 'px-3 py-4 sm:px-4 md:px-6 md:py-8'
          )
        : cn(
            'flex-1 basis-0 min-h-0 relative flex items-center justify-center custom-scrollbar overscroll-contain overflow-hidden',
            isZoomedIn ? (isViewerPanning ? 'cursor-grabbing select-none' : 'cursor-grab') : '',
            hasViewerBackground ? 'p-5 sm:p-8 md:p-12' : 'p-1 md:p-8'
          );

    const viewerToolbar = (
      <header className={cn(
        "shrink-0 h-12 md:h-14 flex items-center justify-between px-3 md:px-5 bg-white/90 backdrop-blur z-50",
        toolbarIsBottom ? "border-t border-slate-200" : "border-b border-slate-200 sticky top-0"
      )}>
            <div className="flex items-center gap-2 md:gap-3">
              {user && (
                <button 
                  onClick={() => setView('dashboard')} 
                  className="p-1.5 hover:bg-slate-100 rounded-full text-slate-600 transition-colors"
                  title="Back to Dashboard"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              {showLiveViewersBadge && typeof liveViewers === 'number' && (
                <span
                  className="text-xs px-2.5 py-1 rounded-full bg-slate-900 text-white border border-slate-700 shadow-sm"
                  style={{ fontFamily: SYSTEM_FONT_STACK, fontWeight: 500 }}
                >
                  Live {liveViewers}
                </span>
              )}
            </div>
            
            <div className="flex items-center gap-1.5 md:gap-2">
              {showModeSelect && (
                <select
                  value={viewerSettings.flipMode}
                  onChange={(e) => setViewerSettings({ ...viewerSettings, flipMode: e.target.value as FlipMode })}
                  className="hidden md:block text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1"
                >
                  <option value="flip">Flip</option>
                  <option value="slide">Slide</option>
                  <option value="scroll">Scroll</option>
                </select>
              )}
              {showSearchBtn && (
                <button
                  onClick={() => setIsSearchOpen(!isSearchOpen)}
                  className="p-1.5 hover:bg-slate-100 rounded-full text-slate-600 transition-colors"
                  title="Search"
                >
                  <Search className="w-4 h-4" />
                </button>
              )}
              {showShareBtn && (
                <button
                  onClick={() => openShareModal(currentFlipbook.id)}
                  className="p-1.5 hover:bg-slate-100 rounded-full text-slate-600 transition-colors"
                  title="Share"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => downloadFlipbookPdf(currentFlipbook)}
                className="p-1.5 hover:bg-slate-100 rounded-full text-slate-600 transition-colors"
                title="Download PDF"
              >
                <Download className="w-4 h-4" />
              </button>
              {user && isAdminRole(user.role) && currentFlipbook && (
                <button
                  onClick={() => openTransferModal(currentFlipbook)}
                  className="p-1.5 hover:bg-slate-100 rounded-full text-slate-600 hover:text-amber-600 transition-colors"
                  title="Transfer flipbook ownership to another email"
                >
                  <ArrowRightLeft className="w-4 h-4" />
                </button>
              )}
              {showSoundBtn && (
                <button
                  onClick={() => setViewerSettings({ ...viewerSettings, soundEnabled: !viewerSettings.soundEnabled })}
                  className="p-1.5 hover:bg-slate-100 rounded-full text-slate-600 transition-colors"
                  title="Toggle sound"
                >
                  {viewerSettings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
              )}
              {showZoomControls && (
                <div className="flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded-full border border-slate-200">
                  <button 
                    onClick={() => handleZoom(-0.1)}
                    className="p-1 hover:text-blue-600 text-slate-500 transition-colors"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button 
                    type="button"
                    onClick={() => {
                      const defaultZoom = getViewerDefaultZoom();
                      setZoom(defaultZoom);
                      setViewerPan({ x: 0, y: 0 });
                    }}
                    title="Click to reset zoom"
                    className="text-[11px] font-mono w-10 text-center text-slate-600 font-bold hover:text-blue-600 transition-colors"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button 
                    onClick={() => handleZoom(0.1)}
                    className="p-1 hover:text-blue-600 text-slate-500 transition-colors"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                </div>
              )}

              {showFullscreenBtn && (
                <button 
                  onClick={toggleFullscreen} 
                  className="p-1.5 hover:bg-slate-100 rounded-full text-slate-600 transition-colors"
                >
                  {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                </button>
              )}
            </div>
          </header>
    );

    return (
      <div
        className={cn("viewer-shell flex flex-col relative overflow-hidden", viewerThemeClass)}
        ref={containerRef}
        style={viewerBackgroundStyle}
      >
        {showToolbar && !toolbarIsBottom && viewerToolbar}

        {showPageSlider && (
          <div
            className={cn(
              "shrink-0 px-3 md:px-5 py-1 border-b border-slate-200 bg-white/70 backdrop-blur sticky z-40",
              showToolbar && !toolbarIsBottom ? "top-12 md:top-14" : "top-0"
            )}
          >
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={1}
                max={viewerPageCount}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={() => goToPage(Number(pageInput) - 1, false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    goToPage(Number(pageInput) - 1, false);
                  }
                }}
                className="w-20 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs"
              />
              <input
                type="range"
                min={1}
                max={viewerPageCount}
                value={currentPage + 1}
                onChange={(e) => goToPage(Number(e.target.value) - 1, false)}
                className="flex-1 accent-blue-600"
              />
              <span className="text-[10px] text-slate-400 font-mono uppercase tracking-widest">
                {currentPage + 1}/{viewerPageCount}
              </span>
            </div>
          </div>
        )}

        <main 
          className={viewerMainClass}
          onDoubleClick={handleViewerDoubleClick}
          onMouseDown={handleViewerMouseDown}
          onWheel={handleViewerWheel}
          onTouchStartCapture={handleTouchStartCapture}
          onTouchMoveCapture={handleTouchMoveCapture}
          onTouchEndCapture={handleTouchEndCapture}
          onTouchCancelCapture={handleTouchEndCapture}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          ref={scrollContainerRef}
          style={{
            touchAction: viewerSettings.flipMode === 'scroll' ? (isPageDragAllowedForZoom(zoom) ? 'pan-x pan-y' : 'pan-y') : 'none',
            WebkitOverflowScrolling: viewerSettings.flipMode === 'scroll' ? 'touch' : undefined,
            scrollSnapType: viewerSettings.flipMode === 'scroll' ? 'y proximity' : undefined
          }}
        >
          <audio ref={audioRef} src="/flip.mp3" preload="auto" />
          
          {showSideArrows && viewerSettings.flipMode !== 'scroll' && (
            <>
              <div className="absolute inset-y-0 left-2 md:left-4 flex items-center z-20 pointer-events-none">
                <button 
                  onClick={handlePrev}
                  className="pointer-events-auto w-10 h-10 md:w-12 md:h-12 rounded-full bg-white/95 shadow-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:text-blue-600 hover:scale-110 transition-all active:scale-95 touch-manipulation"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
              </div>
              <div className="absolute inset-y-0 right-2 md:right-4 flex items-center z-20 pointer-events-none">
                <button 
                  onClick={handleNext}
                  className="pointer-events-auto w-10 h-10 md:w-12 md:h-12 rounded-full bg-white/95 shadow-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:text-blue-600 hover:scale-110 transition-all active:scale-95 touch-manipulation"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </div>
            </>
          )}

          <div 
            ref={viewerContentRef}
            className={cn(
              "w-fit mx-auto",
              isViewerPanning ? "" : "transition-transform duration-300 ease-out",
              viewerSettings.flipMode === 'scroll'
                ? "transition-[width,max-width] origin-top"
                : "origin-center"
            )}
            style={viewerContentStyle}
          >
            {viewerSettings.flipMode === 'flip' && (
              <div className="mx-auto w-fit">
                <HTMLFlipBook
                  key={`viewer-${viewerUsePortrait ? 'single' : 'double'}-${viewerFitDimensions.pageWidth}x${viewerFitDimensions.pageHeight}-${currentFlipbook?.pages?.length || 0}`}
                  width={viewerFitDimensions.pageWidth}
                  height={viewerFitDimensions.pageHeight}
                  size="fixed"
                  minWidth={viewerFitDimensions.pageWidth}
                  maxWidth={viewerFitDimensions.pageWidth}
                  minHeight={viewerFitDimensions.pageHeight}
                  maxHeight={viewerFitDimensions.pageHeight}
                  showCover={true}
                  onFlip={onFlip}
                  onInit={syncPageFlipSettings}
                  className="flip-book mx-auto shadow-2xl rounded-lg"
                  ref={flipBookRef}
                  usePortrait={viewerUsePortrait}
                  mobileScrollSupport={true}
                  startPage={currentPage}
                  drawShadow={true}
                  flippingTime={viewerSettings.flippingTime}
                  useMouseEvents={swipeNavigationEnabled}
                  swipeDistance={swipeNavigationEnabled ? 30 : 999999}
                  disableFlipByClick={!swipeNavigationEnabled}
                  showPageCorners={swipeNavigationEnabled}
                  clickEventForward={swipeNavigationEnabled}
                >
                  {currentFlipbook?.pages.map((page: any, index: number) => (
                    <Page key={index} number={index + 1}>
                      <div className="relative w-full h-full">
                        {shouldLoadViewerPage(index) ? (() => {
                          const pageUrl = getPreloadPageUrl(page);
                          return (
                            <img
                              src={pageUrl}
                              alt="" 
                              className={cn(
                                "w-full h-full object-fill bg-white transition-opacity duration-150",
                                decodedViewerPages.has(pageUrl) ? "opacity-100" : "opacity-0"
                              )}
                              style={{ imageRendering: 'auto' }}
                              loading={Math.abs(index - currentPage) <= 1 ? 'eager' : 'lazy'}
                              decoding="async"
                              fetchPriority={Math.abs(index - currentPage) <= 1 ? 'high' : 'low'}
                              draggable={false}
                              onLoad={() => markViewerPageDecoded(pageUrl)}
                              onError={() => markViewerPageDecoded(pageUrl)}
                            />
                          );
                        })() : (
                          <div className="w-full h-full bg-slate-50" aria-hidden="true" />
                        )}
                        <div className="absolute inset-0 pointer-events-none">
                          {renderViewerTextEdits(index)}
                        </div>
                        <div className="absolute inset-0 pointer-events-none">
                          {viewerSettings.showLogo && (
                            <div className="absolute bottom-3 right-3 opacity-20">
                              <img src="/logo.png" alt="" className="w-10 h-10 object-contain" />
                            </div>
                          )}
                          {viewerSettings.watermarkText && (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className="text-3xl font-bold uppercase tracking-widest text-slate-500/20">
                                {viewerSettings.watermarkText}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="absolute inset-0 pointer-events-auto">
                          {renderViewerOverlays(index)}
                        </div>
                      </div>
                    </Page>
                  ))}
                </HTMLFlipBook>
              </div>
            )}

            {viewerSettings.flipMode === 'slide' && (
              <div className="mx-auto" style={{ width: slideFitDimensions.pageWidth }}>
                <div className="overflow-hidden rounded-xl shadow-2xl">
                  <div className="relative w-full" style={{ aspectRatio: currentPageRatio }}>
                    {(() => {
                      const pageUrl = getPreloadPageUrl(currentFlipbook.pages[currentPage]);
                      return (
                        <img
                          src={pageUrl}
                          alt=""
                          className={cn(
                            "w-full h-full object-fill bg-white transition-opacity duration-150",
                            decodedViewerPages.has(pageUrl) ? "opacity-100" : "opacity-0"
                          )}
                          loading="eager"
                          decoding="async"
                          fetchPriority="high"
                          draggable={false}
                          onLoad={() => markViewerPageDecoded(pageUrl)}
                          onError={() => markViewerPageDecoded(pageUrl)}
                        />
                      );
                    })()}
                    <div className="absolute inset-0 pointer-events-none">
                      {renderViewerTextEdits(currentPage)}
                    </div>
                    <div className="absolute inset-0 pointer-events-none">
                      {viewerSettings.showLogo && (
                        <div className="absolute bottom-3 right-3 opacity-20">
                          <img src="/logo.png" alt="" className="w-10 h-10 object-contain" />
                        </div>
                      )}
                      {viewerSettings.watermarkText && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-3xl font-bold uppercase tracking-widest text-slate-500/20">
                            {viewerSettings.watermarkText}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="absolute inset-0 pointer-events-auto">
                      {renderViewerOverlays(currentPage)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {viewerSettings.flipMode === 'scroll' && (
              <div className="w-full mx-auto space-y-4 sm:space-y-6 md:space-y-8">
                {currentFlipbook?.pages.map((page: any, index: number) => (
                  <div
                    key={index}
                    ref={(el) => (scrollPageRefs.current[index] = el)}
                    data-page-index={index}
                    className="w-full rounded-xl sm:rounded-2xl shadow-lg md:shadow-xl overflow-hidden"
                    style={{ scrollSnapAlign: 'start' }}
                  >
                    <div className="relative w-full">
                      {(() => {
                        const pageUrl = getPreloadPageUrl(page);
                        return (
                          <img
                            src={pageUrl}
                            alt=""
                            className={cn(
                              "block w-full h-auto object-contain bg-white transition-opacity duration-150",
                              decodedViewerPages.has(pageUrl) ? "opacity-100" : "opacity-0"
                            )}
                            draggable={false}
                            loading={index <= 1 ? 'eager' : 'lazy'}
                            decoding="async"
                            fetchPriority={Math.abs(index - currentPage) <= 1 ? 'high' : 'low'}
                            onLoad={() => markViewerPageDecoded(pageUrl)}
                            onError={() => markViewerPageDecoded(pageUrl)}
                          />
                        );
                      })()}
                      <div className="absolute inset-0 pointer-events-none">
                        {renderViewerTextEdits(index)}
                      </div>
                      <div className="absolute inset-0 pointer-events-none">
                        {viewerSettings.showLogo && (
                          <div className="absolute bottom-3 right-3 opacity-20">
                            <img src="/logo.png" alt="" className="w-10 h-10 object-contain" />
                          </div>
                        )}
                        {viewerSettings.watermarkText && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-3xl font-bold uppercase tracking-widest text-slate-500/20">
                              {viewerSettings.watermarkText}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="absolute inset-0 pointer-events-auto">
                        {renderViewerOverlays(index)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>

        {showMobileBottomNav && viewerSettings.flipMode !== 'scroll' && (
          <div className="viewer-mobile-bottom-nav md:hidden shrink-0 bg-white border-t border-slate-200 flex items-center justify-around px-6 z-50">
            <button 
                onClick={handlePrev}
              className="flex flex-col items-center gap-0.5 text-slate-500 active:text-blue-600"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="text-[10px] uppercase font-bold tracking-widest">Prev</span>
            </button>
            
            <div className="flex flex-col items-center">
              <span className="text-xs font-mono font-bold text-slate-900">
                {currentPage + 1} / {currentFlipbook?.pages.length}
              </span>
              <div className="w-20 h-1 bg-slate-100 rounded-full mt-1 overflow-hidden">
                <div 
                  className="h-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${((currentPage + 1) / currentFlipbook?.pages.length) * 100}%` }}
                />
              </div>
            </div>

            <button 
                onClick={handleNext}
              className="flex flex-col items-center gap-0.5 text-slate-500 active:text-blue-600"
            >
              <ChevronRight className="w-5 h-5" />
              <span className="text-[10px] uppercase font-bold tracking-widest">Next</span>
            </button>
          </div>
        )}

        {showToolbar && toolbarIsBottom && viewerToolbar}

        {showToolbar && (
          <AnimatePresence>
            {isSearchOpen && (
              <motion.div 
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className={cn(
                  "absolute right-4 w-80 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-50",
                  toolbarIsBottom ? "bottom-20" : "top-24"
                )}
              >
                <div className="flex items-center gap-2 mb-3">
                  <Search className="w-4 h-4 text-slate-400" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search text..."
                    className="flex-1 text-sm bg-transparent focus:outline-none"
                  />
                </div>
                <div className="max-h-64 overflow-y-auto space-y-2">
                  {currentFlipbook?.texts?.length ? (
                    searchResults.length > 0 ? (
                      searchResults.map((result) => (
                        <button
                          key={result.pageIndex}
                          onClick={() => {
                            goToPage(result.pageIndex);
                            setIsSearchOpen(false);
                          }}
                          className="w-full text-left p-2 rounded-lg hover:bg-slate-50 border border-slate-100"
                        >
                          <div className="text-[10px] uppercase font-mono text-slate-400">Page {result.pageIndex + 1}</div>
                          <div className="text-xs text-slate-700">{result.snippet}</div>
                        </button>
                      ))
                    ) : (
                      <p className="text-xs text-slate-400">No matches found.</p>
                    )
                  ) : (
                    <p className="text-xs text-slate-400">Search data not available for this flipbook.</p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}

        <AnimatePresence>
          {shareOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50"
            >
              <motion.div 
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl border border-slate-200"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-slate-900">Share Flipbook</h3>
                  <button onClick={closeShareModal} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <input 
                      readOnly
                      value={shareLink}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
                    />
                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText(shareLink)
                          .then(() => notify('success', "Link copied!"))
                          .catch(() => notify('error', "Failed to copy link."));
                      }}
                      className="px-3 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg"
                    >
                      Copy
                    </button>
                  </div>
                  <div className="flex items-center justify-center bg-slate-50 border border-slate-200 rounded-xl p-4">
                    {shareLoading ? (
                      <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
                    ) : shareQr ? (
                      <img src={shareQr} alt="QR code" className="w-40 h-40" />
                    ) : (
                      <span className="text-xs text-slate-400">QR unavailable</span>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        <ToastViewport />
        {renderTransferModal()}
        {renderVersionHistoryModal()}
        {renderConfirmModal()}
      </div>
    );
  }

  return null;
}
