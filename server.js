import express from "express";
import { createServer as createViteServer } from "vite";
import mysql from "mysql2/promise";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";
import { fileURLToPath } from "url";
import sharp from "sharp";
import bcrypt from "bcrypt";
import dotenv from "dotenv";
async function loadNodemailer() {
    try {
        const mod = await import("nodemailer");
        return mod?.default || mod;
    }
    catch (err) {
        console.warn("[Email] nodemailer package is not installed yet. Run `npm install` to enable SMTP emails.");
        return null;
    }
}
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(__dirname, "config.json");
dotenv.config({ path: path.join(__dirname, ".env.local") });
dotenv.config({ path: path.join(__dirname, ".env") });
const VIEWER_PRESENCE_WINDOW_SECONDS = 30;
const ADMIN_PRESENCE_WINDOW_SECONDS = 30 * 60;
const MAX_PRESENCE_WINDOW_SECONDS = 24 * 60 * 60;
const SUPERADMIN_EMAIL = "leoivardomondi@seamlessqrcode.com";
const LOCAL_DEV_EMAIL = "local-dev@flipbook.test";
const USER_ROLES = ["user", "admin", "superadmin"];
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_SALT_ROUNDS = 12;
const DEFAULT_SEAMLESS_QRCODE_URL = "https://app.seamlessqrcode.com";
const DEFAULT_SSO_WEBSITE_ID = "flipbook";
const VERSIONS_DIR_NAME = "_versions";
const DEFAULT_MAX_VERSIONS_PER_FLIPBOOK = 10;
const DEFAULT_PRINT_SAVINGS_CURRENCY = "KES";
const DEFAULT_PRINT_COPIES_PER_UPDATE = 50;
const DEFAULT_PRINT_COST_PER_COPY = 150;
const PLAN_FLIPBOOK_LIMITS = {
    basic: 2,
    standard: 6,
    premium: 12
};
let pool = null;
const presenceMap = new Map();
const pageBackfillJobs = new Set();
const ssoAudit = [];
const MAX_SSO_AUDIT = 50;
const pendingSsoLogins = new Map();
const SSO_LOGIN_TTL_MS = 5 * 60 * 1000;
const PAGE_VARIANT_WIDTHS = [720, 1080, 1440, 1920];
const PAGE_IMAGE_QUALITY = 82;
const NVIDIA_OCR_DEFAULT_MODEL = "nvidia/nemotron-ocr-v1";
const NVIDIA_OCR_DEFAULT_ENDPOINT = "https://ai.api.nvidia.com/v1/cv/nvidia/nemotron-ocr-v1";
const NVIDIA_OCR_TIMEOUT_MS = 60_000;
const NVIDIA_OCR_MAX_IMAGES = 24;
const NVIDIA_OCR_DIRECT_IMAGE_BASE64_LIMIT = 180_000;
const NVIDIA_OCR_MERGE_LEVELS = ["word", "sentence", "paragraph"];
const GOOGLE_FONTS_API_URL = "https://www.googleapis.com/webfonts/v1/webfonts";
const GOOGLE_FONTS_CACHE_MS = 6 * 60 * 60 * 1000;
const FALLBACK_FONT_CATALOG = [
    "Arial",
    "Helvetica",
    "Verdana",
    "Times New Roman",
    "Georgia",
    "Courier New",
    "Impact",
    "Roboto",
    "Open Sans",
    "Montserrat",
    "Lato",
    "Poppins",
    "Oswald",
    "Raleway",
    "Playfair Display",
    "Bebas Neue",
    "Anton",
    "Inter",
    "Nunito",
    "Merriweather",
    "Source Sans 3",
    "Source Serif 4"
].map((family) => ({
    family,
    category: family.includes("Times") || family.includes("Georgia") || family.includes("Serif") || family.includes("Merriweather") || family.includes("Playfair")
        ? "serif"
        : family.includes("Courier")
            ? "monospace"
            : "sans-serif",
    source: family === "Arial" || family === "Helvetica" || family === "Verdana" || family === "Times New Roman" || family === "Georgia" || family === "Courier New" || family === "Impact"
        ? "system"
        : "google"
}));
let googleFontsCache = null;
function maskEmail(email) {
    if (!email)
        return "";
    const [name, domain] = email.split("@");
    if (!domain)
        return email;
    const prefix = name.slice(0, 2);
    return `${prefix}${"*".repeat(Math.max(0, name.length - 2))}@${domain}`;
}
function pushSsoAudit(entry) {
    ssoAudit.push(entry);
    if (ssoAudit.length > MAX_SSO_AUDIT) {
        ssoAudit.shift();
    }
}
function prunePendingSsoLogins() {
    const now = Date.now();
    for (const [token, session] of pendingSsoLogins.entries()) {
        if (now - session.createdAt > SSO_LOGIN_TTL_MS) {
            pendingSsoLogins.delete(token);
        }
    }
}
function clampPresenceWindowSeconds(value, fallbackSeconds) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed))
        return fallbackSeconds;
    return Math.max(5, Math.min(MAX_PRESENCE_WINDOW_SECONDS, Math.round(parsed)));
}
function normalizeBooleanFlag(value, fallback = false) {
    if (typeof value === "boolean")
        return value;
    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        if (["1", "true", "yes", "on"].includes(normalized))
            return true;
        if (["0", "false", "no", "off"].includes(normalized))
            return false;
    }
    return fallback;
}
function maskSecret(value) {
    const secret = (value || "").trim();
    if (!secret)
        return "";
    if (secret.length <= 8)
        return `${secret.slice(0, 2)}...`;
    return `${secret.slice(0, 4)}...${secret.slice(-4)}`;
}
function applySecretUpdate(config, key, value, clearFlag) {
    if (normalizeBooleanFlag(clearFlag)) {
        config[key] = "";
        return;
    }
    if (typeof value === "string" && value.trim()) {
        config[key] = value.trim();
    }
}
function getConfigString(config, key, fallback = "") {
    return typeof config?.[key] === "string" ? config[key] : fallback;
}
function getPublicSsoLoginConfig(config) {
    const providerUrl = (getConfigString(config, "biolinksUrl") ||
        process.env.SEAMLESS_QRCODE_URL ||
        DEFAULT_SEAMLESS_QRCODE_URL).trim().replace(/\/+$/, "");
    const websiteId = (getConfigString(config, "ssoWebsiteId") ||
        process.env.SEAMLESS_QRCODE_WEBSITE_ID ||
        DEFAULT_SSO_WEBSITE_ID).trim() || DEFAULT_SSO_WEBSITE_ID;
    const redirect = (getConfigString(config, "ssoRedirect", "dashboard").trim() || "dashboard");
    const explicitLoginUrl = getConfigString(config, "ssoLoginUrl").trim();
    const loginUrl = explicitLoginUrl ||
        `${providerUrl}/sso/switch?to=${encodeURIComponent(websiteId)}&redirect=${encodeURIComponent(redirect)}`;
    return {
        enabled: true,
        configured: normalizeBooleanFlag(config?.ssoEnabled, false),
        loginUrl,
        providerUrl,
        websiteId,
        redirect
    };
}
function getNvidiaOcrConfig() {
    const config = loadConfig() || {};
    const endpointFromConfig = typeof config.nvidiaOcrEndpoint === "string" ? config.nvidiaOcrEndpoint.trim() : "";
    const endpointFromEnv = process.env.NVIDIA_OCR_ENDPOINT?.trim() ||
        process.env.NVIDIA_NIM_OCR_ENDPOINT?.trim() ||
        "";
    const endpoint = (endpointFromEnv || endpointFromConfig || NVIDIA_OCR_DEFAULT_ENDPOINT).replace(/\/+$/, "");
    const apiKey = process.env.NVIDIA_OCR_API_KEY?.trim() ||
        process.env.NVIDIA_NIM_API_KEY?.trim() ||
        process.env.NVIDIA_API_KEY?.trim() ||
        (typeof config.nvidiaOcrApiKey === "string" ? config.nvidiaOcrApiKey.trim() : "");
    const model = process.env.NVIDIA_OCR_MODEL?.trim() ||
        (typeof config.nvidiaOcrModel === "string" ? config.nvidiaOcrModel.trim() : "") ||
        NVIDIA_OCR_DEFAULT_MODEL;
    const hasExplicitEndpoint = Boolean(endpointFromEnv || endpointFromConfig);
    const enabledByEnv = process.env.NVIDIA_OCR_ENABLED !== undefined
        ? normalizeBooleanFlag(process.env.NVIDIA_OCR_ENABLED)
        : undefined;
    const enabledByConfig = config.nvidiaOcrEnabled !== undefined
        ? normalizeBooleanFlag(config.nvidiaOcrEnabled)
        : undefined;
    const enabled = enabledByEnv ?? enabledByConfig ?? hasExplicitEndpoint;
    return {
        enabled,
        endpoint,
        apiKey,
        hasApiKey: Boolean(apiKey),
        model
    };
}
function normalizeOcrMergeLevel(value) {
    return NVIDIA_OCR_MERGE_LEVELS.includes(value)
        ? value
        : "word";
}
function clampNumber(value, min, max) {
    return Math.min(Math.max(value, min), max);
}
function isSupportedOcrDataUrl(value) {
    return typeof value === "string" && /^data:image\/(?:png|jpe?g);base64,[a-z0-9+/=\r\n]+$/i.test(value);
}
function getDataUrlBase64Length(dataUrl) {
    const commaIndex = dataUrl.indexOf(",");
    return commaIndex >= 0 ? dataUrl.slice(commaIndex + 1).replace(/\s/g, "").length : 0;
}
function isHostedNvidiaOcrEndpoint(endpoint) {
    return /^https:\/\/ai\.api\.nvidia\.com\/v1\/cv\//i.test(endpoint);
}
function getNvidiaOcrInvokeUrl(endpoint) {
    const normalized = endpoint.replace(/\/+$/, "");
    if (/\/v1\/infer$/i.test(normalized) || /\/v1\/cv\/[^/]+\/[^/]+$/i.test(normalized)) {
        return normalized;
    }
    return `${normalized}/v1/infer`;
}
async function prepareHostedNvidiaOcrPage(page, index) {
    if (getDataUrlBase64Length(page.dataUrl) <= NVIDIA_OCR_DIRECT_IMAGE_BASE64_LIMIT) {
        return page;
    }
    const decoded = decodeDataUrlImage(page.dataUrl);
    const metadata = await sharp(decoded.buffer).metadata();
    const sourceWidth = Math.max(1, metadata.width || Number(page.width) || 1600);
    const candidateWidths = Array.from(new Set([Math.min(sourceWidth, 1600), 1400, 1200, 1000, 850, 720, 600, 480, 360]
        .map((width) => Math.round(width))
        .filter((width) => width > 0 && width <= sourceWidth)));
    const candidateQualities = [82, 74, 66, 58, 50, 42, 34, 28];
    for (const width of candidateWidths) {
        for (const quality of candidateQualities) {
            const { data, info } = await sharp(decoded.buffer)
                .rotate()
                .resize({ width, withoutEnlargement: true })
                .jpeg({ quality, mozjpeg: true })
                .toBuffer({ resolveWithObject: true });
            const encoded = data.toString("base64");
            if (encoded.length <= NVIDIA_OCR_DIRECT_IMAGE_BASE64_LIMIT) {
                return {
                    ...page,
                    dataUrl: `data:image/jpeg;base64,${encoded}`,
                    width: info.width,
                    height: info.height
                };
            }
        }
    }
    const error = new Error(`Page ${index + 1} is too large for NVIDIA hosted OCR direct upload. Use a local NIM endpoint or NVIDIA's NVCF assets API for this image.`);
    error.statusCode = 413;
    throw error;
}
function normalizeOcrCoordinate(value, dimension) {
    const numberValue = Number(value);
    if (!Number.isFinite(numberValue))
        return 0;
    if (numberValue > 1 && dimension && dimension > 1) {
        return clampNumber(numberValue / dimension, 0, 1);
    }
    return clampNumber(numberValue, 0, 1);
}
function normalizeNvidiaOcrDetection(detection, page) {
    const prediction = detection?.text_prediction || {};
    const text = typeof prediction.text === "string" ? prediction.text.trim() : "";
    if (!text)
        return null;
    const rawPoints = Array.isArray(detection?.bounding_box?.points)
        ? detection.bounding_box.points
        : [];
    if (rawPoints.length === 0)
        return null;
    const polygon = rawPoints.map((point) => ({
        x: normalizeOcrCoordinate(point?.x, page?.width),
        y: normalizeOcrCoordinate(point?.y, page?.height)
    }));
    const xs = polygon.map((point) => point.x);
    const ys = polygon.map((point) => point.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);
    return {
        text,
        confidence: Number.isFinite(Number(prediction.confidence)) ? Number(prediction.confidence) : null,
        x: minX,
        y: minY,
        w: Math.max(0, maxX - minX),
        h: Math.max(0, maxY - minY),
        polygon,
        source: "nvidia-nemotron-ocr-v1"
    };
}
async function getFontCatalog(query = "", limit = 600) {
    const config = loadConfig() || {};
    const apiKey = (getConfigString(config, "googleFontsApiKey") || process.env.GOOGLE_FONTS_API_KEY || "").trim();
    const googleEnabled = config.googleFontsEnabled !== undefined
        ? normalizeBooleanFlag(config.googleFontsEnabled)
        : Boolean(apiKey);
    const normalizedQuery = query.trim().toLowerCase();
    const maxItems = clampNumber(Number(limit) || 600, 20, 1500);
    let fonts = FALLBACK_FONT_CATALOG;
    let source = "fallback";
    let warning = "";
    if (googleEnabled && apiKey) {
        try {
            const now = Date.now();
            if (!googleFontsCache || googleFontsCache.apiKey !== apiKey || now - googleFontsCache.fetchedAt > GOOGLE_FONTS_CACHE_MS) {
                const response = await fetch(`${GOOGLE_FONTS_API_URL}?sort=popularity&key=${encodeURIComponent(apiKey)}`);
                const payload = await response.json().catch(() => null);
                if (!response.ok) {
                    throw new Error(payload?.error?.message || `Google Fonts request failed with status ${response.status}`);
                }
                const items = Array.isArray(payload?.items) ? payload.items : [];
                googleFontsCache = {
                    apiKey,
                    fetchedAt: now,
                    fonts: items
                        .map((item) => {
                        const family = typeof item?.family === "string" ? item.family.trim() : "";
                        if (!family)
                            return null;
                        return {
                            family,
                            category: typeof item?.category === "string" ? item.category : undefined,
                            variants: Array.isArray(item?.variants) ? item.variants.slice(0, 16) : undefined,
                            source: "google"
                        };
                    })
                        .filter(Boolean)
                };
            }
            fonts = [
                ...FALLBACK_FONT_CATALOG,
                ...googleFontsCache.fonts.filter((font) => !FALLBACK_FONT_CATALOG.some((fallback) => fallback.family.toLowerCase() === font.family.toLowerCase()))
            ];
            source = "google";
        }
        catch (err) {
            warning = err?.message || "Google Fonts catalog could not be loaded.";
        }
    }
    const filtered = normalizedQuery
        ? fonts.filter((font) => font.family.toLowerCase().includes(normalizedQuery))
        : fonts;
    return {
        source,
        warning,
        hasGoogleFontsApiKey: Boolean(apiKey),
        googleFontsEnabled: googleEnabled,
        adobeFontsProjectId: getConfigString(config, "adobeFontsProjectId") || process.env.ADOBE_FONTS_PROJECT_ID || "",
        fonts: filtered.slice(0, maxItems),
        total: filtered.length
    };
}
async function runNvidiaOcr(pages, mergeLevel) {
    const ocrConfig = getNvidiaOcrConfig();
    if (!ocrConfig.enabled) {
        const error = new Error("NVIDIA OCR is not configured");
        error.statusCode = 503;
        throw error;
    }
    const invokeUrl = getNvidiaOcrInvokeUrl(ocrConfig.endpoint);
    const hostedEndpoint = isHostedNvidiaOcrEndpoint(invokeUrl);
    if (hostedEndpoint && !ocrConfig.apiKey) {
        const error = new Error("NVIDIA hosted OCR requires NVIDIA_OCR_API_KEY or NVIDIA_API_KEY.");
        error.statusCode = 503;
        throw error;
    }
    const preparedPages = hostedEndpoint
        ? await Promise.all(pages.map((page, index) => prepareHostedNvidiaOcrPage(page, index)))
        : pages;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), NVIDIA_OCR_TIMEOUT_MS);
    try {
        const response = await fetch(invokeUrl, {
            method: "POST",
            headers: {
                accept: "application/json",
                "Content-Type": "application/json",
                ...(ocrConfig.apiKey ? { Authorization: `Bearer ${ocrConfig.apiKey}` } : {})
            },
            body: JSON.stringify({
                input: preparedPages.map((page) => ({
                    type: "image_url",
                    url: page.dataUrl
                })),
                merge_levels: preparedPages.map(() => mergeLevel)
            }),
            signal: controller.signal
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
            const message = payload?.error ||
                payload?.detail ||
                `NVIDIA OCR request failed with status ${response.status}`;
            const error = new Error(message);
            error.statusCode = response.status;
            throw error;
        }
        const resultPages = Array.isArray(payload?.data) ? payload.data : [];
        return {
            model: ocrConfig.model,
            mergeLevel,
            pages: preparedPages.map((page, index) => {
                const result = resultPages.find((item) => Number(item?.index) === index) || resultPages[index] || {};
                const detections = Array.isArray(result?.text_detections)
                    ? result.text_detections
                        .map((detection) => normalizeNvidiaOcrDetection(detection, page))
                        .filter(Boolean)
                    : [];
                return {
                    index,
                    text: detections.map((detection) => detection.text).join(" "),
                    detections
                };
            }),
            usage: payload?.usage || null
        };
    }
    finally {
        clearTimeout(timeout);
    }
}
function decodeDataUrlImage(dataUrl) {
    const match = dataUrl.match(/^data:image\/([a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
        throw new Error("Invalid page image data");
    }
    return {
        extension: match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase(),
        buffer: Buffer.from(match[2], "base64")
    };
}
async function createOptimizedVariants(bookDir, index, buffer, widthHint, heightHint) {
    const image = sharp(buffer, { limitInputPixels: false }).rotate();
    const metadata = await image.metadata();
    const sourceWidth = Number(widthHint) || metadata.width || null;
    const sourceHeight = Number(heightHint) || metadata.height || null;
    const variants = [];
    const sourceResizeWidth = sourceWidth ? Math.max(1, Math.round(sourceWidth)) : null;
    const widths = PAGE_VARIANT_WIDTHS.filter((width) => !sourceResizeWidth || width < sourceResizeWidth);
    const targetWidths = [...widths, sourceResizeWidth || PAGE_VARIANT_WIDTHS[PAGE_VARIANT_WIDTHS.length - 1]]
        .filter((width, position, all) => Number.isFinite(width) && all.indexOf(width) === position)
        .slice(0, PAGE_VARIANT_WIDTHS.length);
    for (const width of targetWidths) {
        const variantFilename = `${index}-${width}.webp`;
        const variantPath = path.join(bookDir, variantFilename);
        const output = await sharp(buffer, { limitInputPixels: false })
            .rotate()
            .resize({ width: Number(width), withoutEnlargement: true })
            .webp({ quality: PAGE_IMAGE_QUALITY, effort: 4 })
            .toBuffer({ resolveWithObject: true });
        fs.writeFileSync(variantPath, output.data);
        variants.push({
            width: output.info.width,
            height: output.info.height,
            format: "webp",
            filename: variantFilename,
            bytes: output.info.size
        });
    }
    return { sourceWidth, sourceHeight, variants };
}
async function writeOptimizedPageVariants(bookDir, index, page) {
    const { extension, buffer } = decodeDataUrlImage(String(page.dataUrl || ""));
    const originalFilename = `${index}.original.${extension === "jpg" ? "jpg" : "png"}`;
    fs.writeFileSync(path.join(bookDir, originalFilename), buffer);
    const { sourceWidth, sourceHeight, variants } = await createOptimizedVariants(bookDir, index, buffer, page.width, page.height);
    return {
        filename: variants[variants.length - 1]?.filename || originalFilename,
        width: sourceWidth,
        height: sourceHeight,
        variants
    };
}
async function writeOptimizedPageSet(bookDir, pages) {
    const pageData = [];
    for (let index = 0; index < pages.length; index++) {
        pageData.push(await writeOptimizedPageVariants(bookDir, index, pages[index]));
    }
    fs.writeFileSync(path.join(bookDir, "pages.json"), JSON.stringify(pageData));
    return pageData;
}
function replaceDirectoryContents(sourceDir, targetDir) {
    if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
    }
    for (const file of fs.readdirSync(targetDir)) {
        if (file === VERSIONS_DIR_NAME)
            continue;
        fs.rmSync(path.join(targetDir, file), { recursive: true, force: true });
    }
    for (const file of fs.readdirSync(sourceDir)) {
        if (file === VERSIONS_DIR_NAME)
            continue;
        fs.renameSync(path.join(sourceDir, file), path.join(targetDir, file));
    }
}
function copyLiveDirectoryFiles(sourceDir, destDir) {
    fs.mkdirSync(destDir, { recursive: true });
    if (!fs.existsSync(sourceDir))
        return;
    for (const entry of fs.readdirSync(sourceDir)) {
        if (entry === VERSIONS_DIR_NAME)
            continue;
        const srcPath = path.join(sourceDir, entry);
        const dstPath = path.join(destDir, entry);
        const stat = fs.statSync(srcPath);
        if (stat.isFile()) {
            fs.copyFileSync(srcPath, dstPath);
        }
    }
}
function resolveVersionDirectory(bookDir, storageSubpath) {
    if (!storageSubpath || typeof storageSubpath !== "string")
        return null;
    const resolvedBookDir = path.resolve(bookDir);
    const versionsRoot = path.resolve(path.join(resolvedBookDir, VERSIONS_DIR_NAME));
    const resolvedTarget = path.resolve(path.join(resolvedBookDir, storageSubpath));
    if (!resolvedTarget.startsWith(versionsRoot + path.sep)) {
        return null;
    }
    return resolvedTarget;
}
function getCacheVersionToken(value) {
    if (!value)
        return "";
    const ts = new Date(value).getTime();
    return Number.isFinite(ts) ? String(ts) : "";
}
function getMaxVersionsPerFlipbook(config) {
    const raw = config?.maxVersionsPerFlipbook;
    if (raw === undefined || raw === null || raw === "")
        return DEFAULT_MAX_VERSIONS_PER_FLIPBOOK;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0)
        return DEFAULT_MAX_VERSIONS_PER_FLIPBOOK;
    return Math.floor(parsed);
}
async function archiveCurrentFlipbookVersion(db, config, flipbookRow, options = {}) {
    if (!config?.storagePath || !flipbookRow?.id)
        return null;
    const flipbookId = String(flipbookRow.id);
    const bookDir = path.join(config.storagePath, flipbookId);
    const [maxRows] = await db.execute("SELECT COALESCE(MAX(version_number), 0) AS max_version FROM flipbook_versions WHERE flipbook_id = ?", [flipbookId]);
    const versionNumber = Number(maxRows?.[0]?.max_version || 0) + 1;
    const folderName = `v-${versionNumber}-${Date.now()}`;
    const storageSubpath = `${VERSIONS_DIR_NAME}/${folderName}`;
    const versionDir = resolveVersionDirectory(bookDir, storageSubpath);
    if (!versionDir)
        return null;
    copyLiveDirectoryFiles(bookDir, versionDir);
    let pageCount = 0;
    try {
        const parsedPages = JSON.parse(flipbookRow.pages_json || "[]");
        pageCount = Array.isArray(parsedPages) ? parsedPages.length : 0;
    }
    catch {
        pageCount = 0;
    }
    const [insertResult] = await db.execute(`INSERT INTO flipbook_versions
      (flipbook_id, version_number, name, page_count, storage_subpath, pages_json, settings_json, overlays_json, texts_json, ocr_json, text_edits_json, change_note, created_by_user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
        flipbookId,
        versionNumber,
        flipbookRow.name || "Untitled Flipbook",
        pageCount,
        storageSubpath,
        flipbookRow.pages_json || "[]",
        flipbookRow.settings_json || "{}",
        flipbookRow.overlays_json || "[]",
        flipbookRow.texts_json || "[]",
        flipbookRow.ocr_json || "[]",
        flipbookRow.text_edits_json || "[]",
        options.changeNote || "Previous copy before replacement",
        options.createdByUserId || null
    ]);
    // Enforce retention limit if > 0
    const maxVersions = getMaxVersionsPerFlipbook(config);
    if (maxVersions > 0) {
        const [oldVersions] = await db.execute(`SELECT id, storage_subpath
       FROM flipbook_versions
       WHERE flipbook_id = ?
       ORDER BY version_number DESC
       LIMIT 1000 OFFSET ${maxVersions}`, [flipbookId]);
        for (const oldVer of oldVersions || []) {
            try {
                const oldDir = resolveVersionDirectory(bookDir, oldVer.storage_subpath);
                if (oldDir && fs.existsSync(oldDir)) {
                    fs.rmSync(oldDir, { recursive: true, force: true });
                }
                await db.execute("DELETE FROM flipbook_versions WHERE id = ?", [oldVer.id]);
            }
            catch (pruneErr) {
                console.warn(`[Versions] Failed to prune old version ${oldVer.id}:`, pruneErr);
            }
        }
    }
    return {
        id: Number(insertResult?.insertId || 0),
        versionNumber,
        storageSubpath
    };
}
function getPrintSavingsSettings(config) {
    const currency = getConfigString(config, "printSavingsCurrency", DEFAULT_PRINT_SAVINGS_CURRENCY).trim().toUpperCase() || DEFAULT_PRINT_SAVINGS_CURRENCY;
    const rawCopies = Number(config?.printCopiesPerUpdate);
    const copiesPerUpdate = Number.isFinite(rawCopies) && rawCopies > 0 ? Math.floor(rawCopies) : DEFAULT_PRINT_COPIES_PER_UPDATE;
    const rawCost = Number(config?.printCostPerCopy);
    const costPerCopy = Number.isFinite(rawCost) && rawCost >= 0 ? rawCost : DEFAULT_PRINT_COST_PER_COPY;
    return {
        currency,
        copiesPerUpdate,
        costPerCopy
    };
}
function getSmtpSettings(config) {
    const host = (getConfigString(config, "smtpHost") || process.env.SMTP_HOST || "").trim();
    const rawPort = config?.smtpPort ?? process.env.SMTP_PORT;
    const port = Number.isFinite(Number(rawPort)) && Number(rawPort) > 0 ? Number(rawPort) : 587;
    const secure = config?.smtpSecure !== undefined
        ? normalizeBooleanFlag(config.smtpSecure)
        : port === 465;
    const user = (getConfigString(config, "smtpUser") || process.env.SMTP_USER || "").trim();
    const pass = (getConfigString(config, "smtpPass") || process.env.SMTP_PASS || "").trim();
    const fromName = (getConfigString(config, "smtpFromName") || process.env.SMTP_FROM_NAME || "Seamless Flipbook").trim();
    const fromEmail = (getConfigString(config, "smtpFromEmail") || process.env.SMTP_FROM_EMAIL || user).trim();
    const enabled = config?.smtpEnabled !== undefined
        ? normalizeBooleanFlag(config.smtpEnabled)
        : Boolean(host && fromEmail);
    const replacementEmailEnabled = config?.replacementEmailEnabled !== undefined
        ? normalizeBooleanFlag(config.replacementEmailEnabled)
        : true;
    return {
        enabled,
        replacementEmailEnabled,
        host,
        port,
        secure,
        user,
        pass,
        fromName,
        fromEmail
    };
}
function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
function formatMoneyAmount(amount, currency) {
    const rounded = Math.round(amount);
    return `${currency} ${rounded.toLocaleString("en-US")}`;
}
function buildReplacementAnalysisEmail(params) {
    const { recipientName, flipbookName, newPageCount, flipbookReplacementCount, accountTotalReplacements, accountTotalFlipbooks, accountTotalViews, replacementsThisMonth, archivedVersionNumber, liveUrl, currency, copiesPerUpdate, costPerCopy, isTest } = params;
    const totalCopiesAvoided = accountTotalReplacements * copiesPerUpdate;
    const totalCostSaved = totalCopiesAvoided * costPerCopy;
    const thisUpdateCostSaved = copiesPerUpdate * costPerCopy;
    const formattedTotalSaved = formatMoneyAmount(totalCostSaved, currency);
    const formattedThisUpdateSaved = formatMoneyAmount(thisUpdateCostSaved, currency);
    const safeName = escapeHtml(recipientName || "there");
    const safeFlipbookName = escapeHtml(flipbookName || "Your Flipbook");
    const safeLiveUrl = escapeHtml(liveUrl);
    const subject = `${isTest ? "[Test] " : ""}Flipbook Replaced: "${flipbookName}" — ${accountTotalReplacements} Digital Replacement${accountTotalReplacements === 1 ? "" : "s"} & Printing Savings`;
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#0f172a,#1e293b);padding:26px 28px;color:#ffffff;">
              <p style="margin:0 0 6px 0;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#38bdf8;font-weight:700;">
                ${isTest ? "Test Replacement Report" : "Flipbook Replacement Confirmation"}
              </p>
              <h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:700;color:#ffffff;">
                You replaced "${safeFlipbookName}"
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;">
              <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#334155;">
                Hi ${safeName},
              </p>
              <p style="margin:0 0 18px 0;font-size:15px;line-height:1.6;color:#334155;">
                Your flipbook <strong>${safeFlipbookName}</strong>${newPageCount > 0 ? ` (${newPageCount} ${newPageCount === 1 ? "page" : "pages"})` : ""} has been updated live. Your existing QR code and share link now point directly to the new version—no reprinting required.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;margin:0 0 20px 0;">
                <tr>
                  <td style="padding:18px 20px;">
                    <p style="margin:0 0 6px 0;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#15803d;font-weight:700;">
                      Account Replacement &amp; Printing Savings Analysis
                    </p>
                    <p style="margin:0;font-size:14px;line-height:1.6;color:#14532d;">
                      You have now replaced flipbooks/menus <strong>${accountTotalReplacements} ${accountTotalReplacements === 1 ? "time" : "times"}</strong> across your account${flipbookReplacementCount > 0 ? ` (including <strong>${flipbookReplacementCount} ${flipbookReplacementCount === 1 ? "time" : "times"}</strong> on <em>${safeFlipbookName}</em>)` : ""}.
                      If these updates had been printed instead (estimated at ${copiesPerUpdate.toLocaleString("en-US")} copies per update at ${formatMoneyAmount(costPerCopy, currency)}/copy), you have avoided printing roughly <strong>${totalCopiesAvoided.toLocaleString("en-US")} copies</strong> and saved an estimated <strong>${formattedTotalSaved}</strong> in printing expenses—saving about <strong>${formattedThisUpdateSaved}</strong> from today's update alone!
                    </p>
                  </td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px 0;">
                <tr>
                  <td width="50%" style="padding:0 6px 10px 0;">
                    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;">
                      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:#64748b;font-weight:600;">Total Account Replacements</div>
                      <div style="font-size:22px;font-weight:800;color:#0f172a;margin-top:4px;">${accountTotalReplacements.toLocaleString("en-US")}</div>
                      <div style="font-size:11px;color:#64748b;margin-top:2px;">${replacementsThisMonth} in the last 30 days</div>
                    </div>
                  </td>
                  <td width="50%" style="padding:0 0 10px 6px;">
                    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;">
                      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:#64748b;font-weight:600;">Estimated Print Savings</div>
                      <div style="font-size:22px;font-weight:800;color:#15803d;margin-top:4px;">${formattedTotalSaved}</div>
                      <div style="font-size:11px;color:#64748b;margin-top:2px;">~${totalCopiesAvoided.toLocaleString("en-US")} printed copies avoided</div>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td width="50%" style="padding:0 6px 0 0;">
                    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;">
                      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:#64748b;font-weight:600;">Active Flipbooks</div>
                      <div style="font-size:18px;font-weight:700;color:#0f172a;margin-top:4px;">${accountTotalFlipbooks.toLocaleString("en-US")}</div>
                    </div>
                  </td>
                  <td width="50%" style="padding:0 0 0 6px;">
                    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;">
                      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:#64748b;font-weight:600;">Total Digital Views</div>
                      <div style="font-size:18px;font-weight:700;color:#0f172a;margin-top:4px;">${accountTotalViews.toLocaleString("en-US")}</div>
                    </div>
                  </td>
                </tr>
              </table>

              ${archivedVersionNumber ? `
              <p style="margin:0 0 22px 0;font-size:13px;line-height:1.5;color:#475569;background:#f1f5f9;border-radius:10px;padding:12px 14px;">
                <strong>Previous copy saved:</strong> Your previous version was automatically backed up as <strong>Version #${archivedVersionNumber}</strong> in Version History. You can switch back to it anytime from your dashboard.
              </p>
              ` : ""}

              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="border-radius:10px;background:#2563eb;">
                    <a href="${safeLiveUrl}" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
                      View Live Flipbook
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
              Savings estimates are based on ${copiesPerUpdate.toLocaleString("en-US")} printed copies per update at ${formatMoneyAmount(costPerCopy, currency)} per copy.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();
    const text = [
        `Hi ${recipientName || "there"},`,
        ``,
        `You have just replaced "${flipbookName}"${newPageCount > 0 ? ` (${newPageCount} pages)` : ""}. Your existing QR code and share link updated automatically.`,
        ``,
        `Account Replacement & Printing Savings Analysis:`,
        `- This flipbook replaced: ${flipbookReplacementCount} time(s)`,
        `- Total replacements across your account: ${accountTotalReplacements} time(s) (${replacementsThisMonth} in the last 30 days)`,
        `- Estimated printed copies avoided: ~${totalCopiesAvoided.toLocaleString("en-US")} copies`,
        `- Estimated printing cost saved: ${formattedTotalSaved} (~${formattedThisUpdateSaved} saved from this update alone)`,
        `- Active flipbooks: ${accountTotalFlipbooks} | Total digital views: ${accountTotalViews.toLocaleString("en-US")}`,
        archivedVersionNumber ? `- Previous copy saved: Version #${archivedVersionNumber} is backed up in Version History so you can restore it anytime.` : "",
        ``,
        `View live flipbook: ${liveUrl}`
    ].filter(Boolean).join("\n");
    return { subject, html, text };
}
async function sendReplacementAnalysisEmail(db, config, params) {
    const smtp = getSmtpSettings(config);
    if (!smtp.enabled || !smtp.replacementEmailEnabled || !smtp.host || !smtp.fromEmail) {
        return { skipped: true, reason: "SMTP or replacement emails disabled" };
    }
    const recipientEmail = (params.ownerEmail || "").trim();
    if (!recipientEmail || !recipientEmail.includes("@")) {
        return { skipped: true, reason: "Missing recipient email" };
    }
    try {
        const [accountStatsRows] = await db.execute(`SELECT
        COUNT(*) AS total_flipbooks,
        COALESCE(SUM(replacement_count), 0) AS total_replacements,
        COALESCE(SUM(view_count), 0) AS total_views
       FROM flipbooks
       WHERE user_id = ?`, [params.ownerId]);
        const [bookRows] = await db.execute("SELECT COALESCE(replacement_count, 0) AS replacement_count FROM flipbooks WHERE id = ?", [params.flipbookId]);
        const [monthRows] = await db.execute(`SELECT COUNT(*) AS count
       FROM flipbook_replacement_events r
       JOIN flipbooks f ON f.id = r.flipbook_id
       WHERE f.user_id = ? AND r.replaced_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)`, [params.ownerId]);
        const savings = getPrintSavingsSettings(config);
        const flipbookReplacementCount = Math.max(1, Number(bookRows?.[0]?.replacement_count || 1));
        const accountTotalReplacements = Math.max(flipbookReplacementCount, Number(accountStatsRows?.[0]?.total_replacements || flipbookReplacementCount));
        const accountTotalFlipbooks = Math.max(1, Number(accountStatsRows?.[0]?.total_flipbooks || 1));
        const accountTotalViews = Number(accountStatsRows?.[0]?.total_views || 0);
        const replacementsThisMonth = Math.max(1, Number(monthRows?.[0]?.count || 1));
        const liveUrl = `${params.baseUrl.replace(/\/+$/, "")}/v/${params.flipbookId}`;
        const emailContent = buildReplacementAnalysisEmail({
            recipientName: params.ownerName || recipientEmail.split("@")[0],
            flipbookId: params.flipbookId,
            flipbookName: params.flipbookName,
            newPageCount: params.newPageCount,
            flipbookReplacementCount,
            accountTotalReplacements,
            accountTotalFlipbooks,
            accountTotalViews,
            replacementsThisMonth,
            archivedVersionNumber: params.archivedVersionNumber,
            liveUrl,
            currency: savings.currency,
            copiesPerUpdate: savings.copiesPerUpdate,
            costPerCopy: savings.costPerCopy
        });
        const mailer = await loadNodemailer();
        if (!mailer) {
            throw new Error("nodemailer package is not installed on the server. Run `npm install` and restart the app.");
        }
        const transporter = mailer.createTransport({
            host: smtp.host,
            port: smtp.port,
            secure: smtp.secure,
            auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined
        });
        await transporter.sendMail({
            from: smtp.fromName ? `"${smtp.fromName.replace(/"/g, "")}" <${smtp.fromEmail}>` : smtp.fromEmail,
            to: recipientEmail,
            subject: emailContent.subject,
            text: emailContent.text,
            html: emailContent.html
        });
        await db.execute(`INSERT INTO flipbook_email_logs (flipbook_id, user_id, recipient_email, subject, status)
       VALUES (?, ?, ?, ?, 'sent')`, [params.flipbookId, params.ownerId, recipientEmail, emailContent.subject]).catch(() => { });
        console.log(`[Email] Replacement analysis email sent to ${recipientEmail} for flipbook ${params.flipbookId}`);
        return { sent: true };
    }
    catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        console.warn(`[Email] Failed to send replacement analysis email to ${recipientEmail}:`, errMsg);
        await db.execute(`INSERT INTO flipbook_email_logs (flipbook_id, user_id, recipient_email, subject, status, error_message)
       VALUES (?, ?, ?, ?, 'failed', ?)`, [params.flipbookId, params.ownerId, recipientEmail, `Flipbook Replaced: ${params.flipbookName}`, errMsg]).catch(() => { });
        return { sent: false, error: errMsg };
    }
}
async function backfillStoredPageVariants(bookDir, pages) {
    let changed = false;
    const nextPages = [];
    for (let index = 0; index < pages.length; index++) {
        const page = pages[index] || {};
        if (Array.isArray(page.variants) && page.variants.length > 0) {
            nextPages.push(page);
            continue;
        }
        const sourcePath = page.filename && fs.existsSync(path.join(bookDir, page.filename))
            ? path.join(bookDir, page.filename)
            : pickStoredPageFile(bookDir, String(index));
        if (!sourcePath || !fs.existsSync(sourcePath)) {
            nextPages.push(page);
            continue;
        }
        try {
            const buffer = fs.readFileSync(sourcePath);
            const { sourceWidth, sourceHeight, variants } = await createOptimizedVariants(bookDir, index, buffer, page.width, page.height);
            nextPages.push({
                ...page,
                filename: variants[variants.length - 1]?.filename || page.filename,
                width: page.width || sourceWidth,
                height: page.height || sourceHeight,
                variants
            });
            changed = true;
        }
        catch (err) {
            console.warn(`[Storage] Failed to optimize page ${index} in ${bookDir}:`, err);
            nextPages.push(page);
        }
    }
    if (changed) {
        fs.writeFileSync(path.join(bookDir, "pages.json"), JSON.stringify(nextPages));
    }
    return { pages: nextPages, changed };
}
function scheduleStoredPageBackfill(bookId, bookDir, pages, db) {
    const needsBackfill = pages.some((page) => !Array.isArray(page?.variants) || page.variants.length === 0);
    if (!needsBackfill || pageBackfillJobs.has(bookId))
        return;
    pageBackfillJobs.add(bookId);
    setTimeout(() => {
        backfillStoredPageVariants(bookDir, pages)
            .then(async (backfilled) => {
            if (!backfilled.changed)
                return;
            await db.execute("UPDATE flipbooks SET pages_json = ?, updated_at = updated_at WHERE id = ?", [
                JSON.stringify(backfilled.pages),
                bookId
            ]);
        })
            .catch((err) => {
            console.warn(`[Storage] Background page optimization failed for ${bookId}:`, err);
        })
            .finally(() => {
            pageBackfillJobs.delete(bookId);
        });
    }, 0);
}
function pickStoredPageFile(bookDir, page, requestedWidth) {
    const pageIndex = Number.parseInt(page, 10);
    const width = Number(requestedWidth);
    const metadataPath = path.join(bookDir, "pages.json");
    if (Number.isInteger(pageIndex) && fs.existsSync(metadataPath)) {
        try {
            const pages = JSON.parse(fs.readFileSync(metadataPath, "utf-8"));
            const pageMeta = pages[pageIndex];
            const variants = Array.isArray(pageMeta?.variants) ? [...pageMeta.variants] : [];
            if (variants.length > 0) {
                variants.sort((a, b) => a.width - b.width);
                const selected = Number.isFinite(width)
                    ? variants.find((variant) => variant.width >= width) || variants[variants.length - 1]
                    : variants[variants.length - 1];
                const selectedPath = path.join(bookDir, selected.filename);
                if (fs.existsSync(selectedPath))
                    return selectedPath;
            }
            if (pageMeta?.filename) {
                const originalPath = path.join(bookDir, pageMeta.filename);
                if (fs.existsSync(originalPath))
                    return originalPath;
            }
        }
        catch (err) {
            console.warn(`[Storage] Failed to read page metadata for ${bookDir}:`, err);
        }
    }
    const pagePath = path.join(bookDir, `${page}`);
    return [".webp", ".jpg", ".jpeg", ".png"]
        .map((ext) => `${pagePath}${ext}`)
        .find((candidate) => fs.existsSync(candidate));
}
function escapePdfText(value) {
    return value.replace(/[\\()]/g, "\\$&").replace(/[\r\n]+/g, " ");
}
function formatPdfNumber(value) {
    if (!Number.isFinite(value))
        return "0";
    return Number(value.toFixed(3)).toString();
}
function parseHexColor(value, fallback) {
    if (typeof value !== "string")
        return fallback;
    const normalized = value.trim().replace(/^#/, "");
    const expanded = normalized.length === 3
        ? normalized.split("").map((char) => `${char}${char}`).join("")
        : normalized;
    if (!/^[0-9a-f]{6}$/i.test(expanded))
        return fallback;
    return [
        parseInt(expanded.slice(0, 2), 16) / 255,
        parseInt(expanded.slice(2, 4), 16) / 255,
        parseInt(expanded.slice(4, 6), 16) / 255
    ];
}
function estimatePdfTextWidth(text, fontSize, fontFamily) {
    const family = (fontFamily || "").toLowerCase();
    const widthFactor = family.includes("courier") || family.includes("mono")
        ? 0.6
        : family.includes("times") || family.includes("georgia") || family.includes("serif")
            ? 0.5
            : family.includes("impact")
                ? 0.62
                : 0.54;
    return text.length * fontSize * widthFactor;
}
function getPdfTextEditFontResource(edit) {
    const family = (edit.fontFamily || "").toLowerCase();
    const fontWeight = Number(edit.fontWeight) || (edit.type === "price" ? 700 : 500);
    if (family.includes("courier") || family.includes("mono")) {
        return fontWeight >= 700 ? "F6" : "F5";
    }
    if (family.includes("times") || family.includes("georgia") || family.includes("serif")) {
        return fontWeight >= 700 ? "F4" : "F3";
    }
    return fontWeight >= 700 ? "F2" : "F1";
}
function buildPdfTextEditCommands(edits, pageIndex, width, height) {
    const pageEdits = edits.filter((edit) => edit.pageIndex === pageIndex && edit.text?.trim());
    if (pageEdits.length === 0)
        return "";
    const commands = [];
    for (const edit of pageEdits) {
        const x = clampNumber(Number(edit.x) || 0, 0, 1) * width;
        const yTop = clampNumber(Number(edit.y) || 0, 0, 1) * height;
        const boxWidth = clampNumber(Number(edit.w) || 0, 0, 1) * width;
        const boxHeight = clampNumber(Number(edit.h) || 0, 0, 1) * height;
        if (boxWidth <= 1 || boxHeight <= 1)
            continue;
        const y = height - yTop - boxHeight;
        const background = parseHexColor(edit.backgroundColor || "#ffffff", [1, 1, 1]);
        const color = parseHexColor(edit.color || "#111827", [0.067, 0.094, 0.153]);
        const text = edit.text.trim();
        const padding = Math.max(1.5, Math.min(boxWidth, boxHeight) * 0.08);
        const fittedFontSize = Math.max(4, Math.min(boxHeight * 0.72, (boxWidth - padding * 2) / Math.max(1, text.length * 0.54)));
        const explicitFontSize = Number(edit.fontSize);
        const sourcePageHeight = Number(edit.sourcePageHeight);
        const scaledFontSize = Number.isFinite(explicitFontSize) && explicitFontSize > 0
            ? sourcePageHeight > 0
                ? explicitFontSize * height / sourcePageHeight
                : explicitFontSize
            : 0;
        const fontSize = scaledFontSize > 0
            ? Math.max(4, Math.min(scaledFontSize, boxHeight * 0.92))
            : fittedFontSize;
        const textWidth = estimatePdfTextWidth(text, fontSize, edit.fontFamily);
        const align = edit.align || (edit.type === "price" ? "right" : "left");
        const textX = align === "right"
            ? x + boxWidth - padding - textWidth
            : align === "center"
                ? x + (boxWidth - textWidth) / 2
                : x + padding;
        const textY = y + Math.max(fontSize * 0.28, (boxHeight - fontSize) / 2);
        const fontResource = getPdfTextEditFontResource(edit);
        commands.push([
            "q",
            `${formatPdfNumber(background[0])} ${formatPdfNumber(background[1])} ${formatPdfNumber(background[2])} rg`,
            `${formatPdfNumber(x)} ${formatPdfNumber(y)} ${formatPdfNumber(boxWidth)} ${formatPdfNumber(boxHeight)} re f`,
            "Q",
            "BT",
            `/${fontResource} ${formatPdfNumber(fontSize)} Tf`,
            `${formatPdfNumber(color[0])} ${formatPdfNumber(color[1])} ${formatPdfNumber(color[2])} rg`,
            `${formatPdfNumber(textX)} ${formatPdfNumber(textY)} Td`,
            `(${escapePdfText(text)}) Tj`,
            "ET"
        ].join("\n"));
    }
    return commands.length ? `${commands.join("\n")}\n` : "";
}
function sanitizeDownloadFilename(value) {
    const clean = (value || "flipbook").trim().replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "");
    return `${clean || "flipbook"}.pdf`;
}
function pickPdfSourcePageFile(bookDir, index) {
    const originalBase = path.join(bookDir, `${index}.original`);
    const original = [".jpg", ".jpeg", ".png", ".webp"]
        .map((ext) => `${originalBase}${ext}`)
        .find((candidate) => fs.existsSync(candidate));
    return original || pickStoredPageFile(bookDir, String(index));
}
async function createDownloadPdf(bookDir, pages, title, textEdits = []) {
    const objects = [Buffer.alloc(0)];
    const pageObjectNumbers = [];
    objects[1] = Buffer.from("<< /Type /Catalog /Pages 2 0 R >>", "binary");
    objects[2] = Buffer.alloc(0);
    for (let index = 0; index < pages.length; index++) {
        const sourcePath = pickPdfSourcePageFile(bookDir, index);
        if (!sourcePath)
            continue;
        const image = await sharp(sourcePath, { limitInputPixels: false })
            .rotate()
            .flatten({ background: "#ffffff" })
            .resize({ width: 1440, withoutEnlargement: true })
            .jpeg({ quality: 92, mozjpeg: true })
            .toBuffer({ resolveWithObject: true });
        const width = image.info.width;
        const height = image.info.height;
        const imageObjectNumber = objects.length;
        objects.push(Buffer.concat([
            Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.data.length} >>\nstream\n`, "binary"),
            image.data,
            Buffer.from("\nendstream", "binary")
        ]));
        const content = Buffer.from(`q\n${width} 0 0 ${height} 0 0 cm\n/Im${index} Do\nQ\n${buildPdfTextEditCommands(textEdits, index, width, height)}`, "binary");
        const contentObjectNumber = objects.length;
        objects.push(Buffer.concat([
            Buffer.from(`<< /Length ${content.length} >>\nstream\n`, "binary"),
            content,
            Buffer.from("endstream", "binary")
        ]));
        const pageObjectNumber = objects.length;
        objects.push(Buffer.from(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im${index} ${imageObjectNumber} 0 R >> /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> /F2 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> /F3 << /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >> /F4 << /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >> /F5 << /Type /Font /Subtype /Type1 /BaseFont /Courier >> /F6 << /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >> >> >> /Contents ${contentObjectNumber} 0 R >>`, "binary"));
        pageObjectNumbers.push(pageObjectNumber);
    }
    if (pageObjectNumbers.length === 0) {
        throw new Error("No pages available for PDF download");
    }
    objects[2] = Buffer.from(`<< /Type /Pages /Count ${pageObjectNumbers.length} /Kids [${pageObjectNumbers.map((num) => `${num} 0 R`).join(" ")}] >>`, "binary");
    const chunks = [Buffer.from(`%PDF-1.4\n% ${escapePdfText(title)}\n`, "binary")];
    const offsets = [0];
    let byteOffset = chunks[0].length;
    for (let objectNumber = 1; objectNumber < objects.length; objectNumber++) {
        offsets[objectNumber] = byteOffset;
        const objectHeader = Buffer.from(`${objectNumber} 0 obj\n`, "binary");
        const objectFooter = Buffer.from("\nendobj\n", "binary");
        chunks.push(objectHeader, objects[objectNumber], objectFooter);
        byteOffset += objectHeader.length + objects[objectNumber].length + objectFooter.length;
    }
    const xrefOffset = byteOffset;
    const xrefRows = [
        `xref\n0 ${objects.length}`,
        "0000000000 65535 f ",
        ...offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n `)
    ].join("\n");
    const trailer = `\ntrailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    chunks.push(Buffer.from(xrefRows + trailer, "binary"));
    return Buffer.concat(chunks);
}
function prunePresence(bookId, windowMs = VIEWER_PRESENCE_WINDOW_SECONDS * 1000) {
    const bookMap = presenceMap.get(bookId);
    if (!bookMap)
        return 0;
    const now = Date.now();
    for (const [viewerId, lastSeen] of bookMap.entries()) {
        if (now - lastSeen > windowMs) {
            bookMap.delete(viewerId);
        }
    }
    if (bookMap.size === 0) {
        presenceMap.delete(bookId);
    }
    return bookMap.size;
}
function touchPresence(bookId, viewerId, windowMs = VIEWER_PRESENCE_WINDOW_SECONDS * 1000) {
    let bookMap = presenceMap.get(bookId);
    if (!bookMap) {
        bookMap = new Map();
        presenceMap.set(bookId, bookMap);
    }
    bookMap.set(viewerId, Date.now());
    return prunePresence(bookId, windowMs);
}
function snapshotPresence(windowMs = VIEWER_PRESENCE_WINDOW_SECONDS * 1000) {
    const snapshot = {};
    for (const bookId of presenceMap.keys()) {
        snapshot[bookId] = prunePresence(bookId, windowMs);
    }
    return snapshot;
}
function toDateKey(date) {
    return date.toISOString().slice(0, 10);
}
function buildTrailingDates(days) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dates = [];
    for (let offset = days - 1; offset >= 0; offset -= 1) {
        const current = new Date(today);
        current.setDate(today.getDate() - offset);
        dates.push(toDateKey(current));
    }
    return dates;
}
function formatFlipbookName(name, maxLength = 24) {
    const trimmed = (name || "Untitled flipbook").trim();
    if (trimmed.length <= maxLength)
        return trimmed;
    return `${trimmed.slice(0, maxLength - 3)}...`;
}
function normalizeOptionalString(value) {
    if (typeof value !== "string")
        return null;
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
}
function normalizeEmail(value) {
    if (typeof value !== "string")
        return null;
    const trimmed = value.trim().toLowerCase();
    return trimmed && trimmed.includes("@") ? trimmed : null;
}
function normalizePassword(value) {
    return typeof value === "string" ? value : "";
}
function isBcryptHash(value) {
    return typeof value === "string" && /^\$2[aby]\$/.test(value);
}
async function hashAccountPassword(password) {
    return bcrypt.hash(password, PASSWORD_SALT_ROUNDS);
}
async function verifyAccountPassword(password, storedPassword) {
    if (!password || !isBcryptHash(storedPassword))
        return false;
    return bcrypt.compare(password, storedPassword);
}
function parseExplicitPlanLimit(value) {
    if (value === undefined || value === null || value === "" || typeof value === "boolean") {
        return { provided: false, limit: null };
    }
    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        if (!normalized)
            return { provided: false, limit: null };
        if (normalized === "unlimited" || normalized === "infinite" || normalized === "infinity" || normalized === "∞") {
            return { provided: true, limit: null };
        }
    }
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
        return { provided: false, limit: null };
    }
    if (parsed < 0) {
        return { provided: true, limit: null };
    }
    return { provided: true, limit: Math.floor(parsed) };
}
function resolveFirstExplicitPlanLimit(candidates) {
    for (const candidate of candidates) {
        const result = parseExplicitPlanLimit(candidate);
        if (result.provided)
            return result;
    }
    return { provided: false, limit: null };
}
function normalizePlanLimit(value) {
    return parseExplicitPlanLimit(value).limit;
}
function normalizeOptionalBooleanFlag(value) {
    if (value === undefined || value === null || value === "")
        return null;
    if (typeof value === "boolean")
        return value;
    if (typeof value === "number")
        return value !== 0;
    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        if (["1", "true", "yes", "on"].includes(normalized))
            return true;
        if (["0", "false", "no", "off"].includes(normalized))
            return false;
    }
    return null;
}
function parseSsoEntitlements(value) {
    if (!value)
        return {};
    if (typeof value === "string") {
        const trimmed = value.trim();
        if (!trimmed)
            return {};
        try {
            const parsed = JSON.parse(trimmed);
            return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
        }
        catch {
            return {};
        }
    }
    return typeof value === "object" && !Array.isArray(value) ? value : {};
}
function inferFlipbooksLimitFromPlanName(planName) {
    const normalized = (planName || "").trim().toLowerCase();
    if (!normalized)
        return null;
    for (const [planKey, limit] of Object.entries(PLAN_FLIPBOOK_LIMITS)) {
        if (normalized.includes(planKey))
            return limit;
    }
    return null;
}
function serializeEntitlements(entitlements) {
    return Object.keys(entitlements).length > 0 ? JSON.stringify(entitlements) : null;
}
function hasPlanPayload(body) {
    if (!body || typeof body !== "object")
        return false;
    const keys = [
        "planId",
        "plan_id",
        "planName",
        "plan_name",
        "plan",
        "limits",
        "plan_settings",
        "planSettings",
        "flipbooks_limit",
        "flipbooksLimit",
        "flipbook_limit",
        "flipbookLimit",
        "plan_flipbooks_limit",
        "maxFlipbooks",
        "max_flipbooks",
        "max_flipbook",
        "maxFlipbook",
        "edit_pdf_directly",
        "editPdfDirectly",
        "flipbook_entitlements",
        "flipbookEntitlements"
    ];
    return keys.some((key) => body[key] !== undefined);
}
function extractSsoPlan(body) {
    const plan = parseSsoEntitlements(body?.plan);
    const planSettings = parseSsoEntitlements(plan?.settings ?? plan?.plan_settings);
    const bodyPlanSettings = parseSsoEntitlements(body?.plan_settings ?? body?.planSettings);
    const limits = parseSsoEntitlements(body?.limits);
    const entitlements = parseSsoEntitlements(body?.flipbook_entitlements ?? body?.flipbookEntitlements);
    const entitlementLimits = parseSsoEntitlements(entitlements?.limits);
    const entitlementFeatures = parseSsoEntitlements(entitlements?.features);
    const planId = normalizeOptionalString(body?.planId) || normalizeOptionalString(body?.plan_id) || normalizeOptionalString(plan?.id);
    const planName = normalizeOptionalString(body?.planName) || normalizeOptionalString(body?.plan_name) || normalizeOptionalString(plan?.name);
    const planLevelLimit = resolveFirstExplicitPlanLimit([
        planSettings?.flipbooks_limit,
        planSettings?.flipbooksLimit,
        planSettings?.flipbook_limit,
        planSettings?.flipbookLimit,
        plan?.flipbooks_limit,
        plan?.flipbooksLimit,
        plan?.flipbook_limit,
        plan?.flipbookLimit,
        plan?.maxFlipbooks,
        plan?.max_flipbooks,
        body?.plan_flipbooks_limit
    ]);
    const directOrUserLimit = resolveFirstExplicitPlanLimit([
        body?.flipbooks_limit,
        body?.flipbooksLimit,
        body?.flipbook_limit,
        body?.flipbookLimit,
        entitlements?.flipbooks_limit,
        entitlements?.flipbooksLimit,
        entitlements?.flipbook_limit,
        entitlements?.flipbookLimit,
        entitlementLimits?.flipbooks_limit,
        entitlementLimits?.flipbooksLimit,
        entitlementLimits?.flipbook_limit,
        entitlementLimits?.flipbookLimit,
        entitlementLimits?.flipbooks,
        entitlementLimits?.flipbook,
        entitlementLimits?.max_flipbooks,
        entitlementLimits?.maxFlipbooks,
        body?.maxFlipbooks,
        body?.max_flipbooks,
        body?.maxFlipbook,
        body?.max_flipbook,
        bodyPlanSettings?.flipbooks_limit,
        bodyPlanSettings?.flipbooksLimit,
        bodyPlanSettings?.flipbook_limit,
        bodyPlanSettings?.flipbookLimit,
        limits?.flipbooks_limit,
        limits?.flipbooksLimit,
        limits?.flipbook_limit,
        limits?.flipbookLimit,
        limits?.flipbooks,
        limits?.flipbook,
        limits?.maxFlipbooks,
        limits?.max_flipbooks
    ]);
    // If user-level cached plan_settings had 0 (e.g. PHP (int) null === 0 before the plan setting existed)
    // while the plan object itself specifies a non-zero or unlimited allowance, prefer the plan-level allowance.
    const explicitLimit = directOrUserLimit.provided && directOrUserLimit.limit === 0 && planLevelLimit.provided && planLevelLimit.limit !== 0
        ? planLevelLimit
        : directOrUserLimit.provided
            ? directOrUserLimit
            : planLevelLimit;
    const flipbooksLimit = explicitLimit.provided
        ? explicitLimit.limit
        : inferFlipbooksLimitFromPlanName(planName);
    const editPdfDirectly = normalizeOptionalBooleanFlag(body?.edit_pdf_directly) ??
        normalizeOptionalBooleanFlag(body?.editPdfDirectly) ??
        normalizeOptionalBooleanFlag(entitlements?.edit_pdf_directly) ??
        normalizeOptionalBooleanFlag(entitlements?.editPdfDirectly) ??
        normalizeOptionalBooleanFlag(entitlementFeatures?.edit_pdf_directly) ??
        normalizeOptionalBooleanFlag(entitlementFeatures?.editPdfDirectly) ??
        normalizeOptionalBooleanFlag(planSettings?.edit_pdf_directly) ??
        normalizeOptionalBooleanFlag(planSettings?.editPdfDirectly) ??
        normalizeOptionalBooleanFlag(bodyPlanSettings?.edit_pdf_directly) ??
        normalizeOptionalBooleanFlag(bodyPlanSettings?.editPdfDirectly) ??
        false;
    return {
        planId,
        planName,
        flipbooksLimit,
        maxFlipbooks: flipbooksLimit,
        hasExplicitLimit: explicitLimit.provided,
        editPdfDirectly,
        entitlementsJson: serializeEntitlements(entitlements)
    };
}
function userFlipbooksLimit(user) {
    const limit = user?.flipbooks_limit ?? user?.max_flipbooks ?? null;
    if (limit === null || limit === undefined || limit === "")
        return null;
    const parsed = Number(limit);
    if (!Number.isFinite(parsed) || parsed < 0)
        return null;
    return Math.floor(parsed);
}
const seamlessPlanRefreshLastRun = new Map();
const SEAMLESS_PLAN_REFRESH_COOLDOWN_MS = 60 * 1000;
async function tryRefreshUserPlanFromSeamlessQrCode(db, user, force = false) {
    if (!user || user.auth_source !== "seamlessqrcode" || !user.external_user_id) {
        return user;
    }
    const config = loadConfig();
    const baseUrl = (getConfigString(config, "biolinksUrl") || process.env.SEAMLESS_QRCODE_URL || "").trim().replace(/\/+$/, "");
    const apiKey = (getConfigString(config, "biolinksApiKey") || "").trim();
    if (!baseUrl || !apiKey) {
        return user;
    }
    const now = Date.now();
    const lastAttempt = seamlessPlanRefreshLastRun.get(Number(user.id)) || 0;
    if (!force && now - lastAttempt < SEAMLESS_PLAN_REFRESH_COOLDOWN_MS) {
        return user;
    }
    seamlessPlanRefreshLastRun.set(Number(user.id), now);
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        let remoteUser = null;
        try {
            const res = await fetch(`${baseUrl}/admin-api/users/${encodeURIComponent(String(user.external_user_id))}`, {
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    Accept: "application/json"
                },
                signal: controller.signal
            });
            if (res.ok) {
                const json = await res.json().catch(() => null);
                remoteUser = json?.data && typeof json.data === "object" ? json.data : json;
            }
        }
        finally {
            clearTimeout(timer);
        }
        if (!remoteUser || typeof remoteUser !== "object") {
            return user;
        }
        const extracted = extractSsoPlan(remoteUser);
        if (!extracted.hasExplicitLimit && !extracted.planName && !extracted.planId) {
            return user;
        }
        const nextPlanId = extracted.planId ?? user.external_plan_id ?? null;
        const nextPlanName = extracted.planName ?? user.external_plan_name ?? null;
        const nextLimit = extracted.hasExplicitLimit ? extracted.flipbooksLimit : userFlipbooksLimit(user);
        const hasRemoteEditFlag = remoteUser?.edit_pdf_directly !== undefined ||
            remoteUser?.plan_settings?.edit_pdf_directly !== undefined ||
            remoteUser?.plan?.settings?.edit_pdf_directly !== undefined;
        const nextEditPdf = hasRemoteEditFlag ? (extracted.editPdfDirectly ? 1 : 0) : (user.edit_pdf_directly ? 1 : 0);
        if ((user.external_plan_id || null) !== nextPlanId ||
            (user.external_plan_name || null) !== nextPlanName ||
            userFlipbooksLimit(user) !== nextLimit ||
            Boolean(user.edit_pdf_directly) !== Boolean(nextEditPdf)) {
            await db.execute(`UPDATE users
         SET external_plan_id = ?, external_plan_name = ?, flipbooks_limit = ?, max_flipbooks = ?, edit_pdf_directly = ?, plan_synced_at = NOW()
         WHERE id = ?`, [nextPlanId, nextPlanName, nextLimit, nextLimit, nextEditPdf, user.id]);
            return {
                ...user,
                external_plan_id: nextPlanId,
                external_plan_name: nextPlanName,
                flipbooks_limit: nextLimit,
                max_flipbooks: nextLimit,
                edit_pdf_directly: nextEditPdf
            };
        }
    }
    catch (err) {
        // Non-fatal: fall back cleanly to local DB row
    }
    return user;
}
function isUserRole(value) {
    return typeof value === "string" && USER_ROLES.includes(value);
}
function isAdminRole(role) {
    return role === "admin" || role === "superadmin";
}
async function getActorUser(connection, actorUserId) {
    const parsedActorUserId = Number(actorUserId);
    if (!Number.isInteger(parsedActorUserId) || parsedActorUserId <= 0)
        return null;
    const [rows] = await connection.execute("SELECT id, email, role, suspended_at FROM users WHERE id = ?", [parsedActorUserId]);
    return rows[0] || null;
}
async function getInitialAdminRole(connection) {
    const [rows] = await connection.execute("SELECT COUNT(*) AS count FROM users WHERE role IN ('admin', 'superadmin')");
    const adminCount = Number(rows?.[0]?.count || 0);
    return adminCount === 0 ? "superadmin" : "user";
}
async function createAdminNotification(connection, notification) {
    try {
        await connection.execute(`INSERT INTO admin_notifications
        (type, title, message, entity_type, entity_id, actor_user_id)
       VALUES (?, ?, ?, ?, ?, ?)`, [
            notification.type || "info",
            notification.title,
            notification.message,
            notification.entityType || null,
            notification.entityId == null ? null : String(notification.entityId),
            notification.actorUserId || null
        ]);
    }
    catch (err) {
        console.warn("[Notifications] Failed to create admin notification:", err);
    }
}
function parseTextEditsForStats(value) {
    if (Array.isArray(value))
        return value;
    if (typeof value !== "string" || !value.trim())
        return [];
    try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
    }
    catch {
        return [];
    }
}
function normalizeTextEditsForComparison(edits) {
    return parseTextEditsForStats(edits)
        .map((edit) => ({
        pageIndex: Number(edit?.pageIndex) || 0,
        originalText: String(edit?.originalText || ""),
        text: String(edit?.text || ""),
        x: Number(edit?.x) || 0,
        y: Number(edit?.y) || 0,
        w: Number(edit?.w) || 0,
        h: Number(edit?.h) || 0,
        fontFamily: String(edit?.fontFamily || ""),
        fontSize: Number(edit?.fontSize) || 0,
        fontWeight: Number(edit?.fontWeight) || 0,
        align: String(edit?.align || ""),
        color: String(edit?.color || ""),
        backgroundColor: String(edit?.backgroundColor || "")
    }))
        .sort((a, b) => a.pageIndex - b.pageIndex ||
        a.originalText.localeCompare(b.originalText) ||
        a.x - b.x ||
        a.y - b.y);
}
function haveTextEditsChanged(previousEdits, nextEdits) {
    return JSON.stringify(normalizeTextEditsForComparison(previousEdits)) !==
        JSON.stringify(normalizeTextEditsForComparison(nextEdits));
}
async function recordTextEditSession(connection, flipbookId, userId, textEdits) {
    const edits = parseTextEditsForStats(textEdits);
    if (edits.length === 0)
        return;
    const pageCounts = new Map();
    for (const edit of edits) {
        const pageIndex = Number(edit?.pageIndex);
        if (!Number.isInteger(pageIndex) || pageIndex < 0)
            continue;
        pageCounts.set(pageIndex, (pageCounts.get(pageIndex) || 0) + 1);
    }
    if (pageCounts.size === 0)
        return;
    const sessionId = randomUUID();
    for (const [pageIndex, editCount] of pageCounts.entries()) {
        await connection.execute(`INSERT INTO flipbook_text_edit_sessions
        (session_id, flipbook_id, user_id, page_index, edit_count)
       VALUES (?, ?, ?, ?, ?)`, [sessionId, flipbookId, userId || null, pageIndex, editCount]);
    }
}
function isLocalRequest(req) {
    const host = (req.hostname || "").toLowerCase();
    const remoteAddress = req.socket.remoteAddress || "";
    return (host === "localhost" ||
        host === "127.0.0.1" ||
        host === "::1" ||
        remoteAddress === "127.0.0.1" ||
        remoteAddress === "::1" ||
        remoteAddress === "::ffff:127.0.0.1");
}
async function getPool() {
    if (pool)
        return pool;
    if (!fs.existsSync(CONFIG_PATH))
        return null;
    const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
    pool = mysql.createPool({
        host: config.host,
        user: config.user,
        password: config.password,
        database: config.database,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
    });
    await initDatabase(pool);
    return pool;
}
async function initDatabase(connection) {
    await connection.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(255) UNIQUE,
      password VARCHAR(255),
      name VARCHAR(255),
      role VARCHAR(50) DEFAULT 'user',
      auth_source VARCHAR(50) NULL,
      external_plan_id VARCHAR(255) NULL,
      external_plan_name VARCHAR(255) NULL,
      flipbooks_limit INT NULL,
      max_flipbooks INT NULL,
      edit_pdf_directly TINYINT(1) DEFAULT 0,
      flipbook_entitlements_json LONGTEXT NULL,
      plan_synced_at DATETIME NULL,
      suspended_at DATETIME NULL,
      suspended_by INT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
    // Migration: Ensure role column exists for existing installations
    try {
        await connection.execute("ALTER TABLE users ADD COLUMN role VARCHAR(50) DEFAULT 'user'");
    }
    catch (e) {
        // Column already exists or other error we can ignore during init
    }
    try {
        await connection.execute("UPDATE users SET role = 'superadmin' WHERE LOWER(TRIM(email)) = ? AND role <> 'superadmin'", [SUPERADMIN_EMAIL]);
    }
    catch (e) {
        // Best-effort migration for older installs that used email-based superadmin checks
    }
    // Migration: ensure created_at exists for existing installations
    try {
        await connection.execute("ALTER TABLE users ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP");
    }
    catch (e) {
        // Column already exists or other error we can ignore during init
    }
    try {
        await connection.execute("ALTER TABLE users ADD COLUMN external_user_id VARCHAR(255) NULL");
    }
    catch (e) {
        // Column already exists or other error we can ignore during init
    }
    try {
        await connection.execute("CREATE INDEX idx_users_external_user_id ON users (external_user_id)");
    }
    catch (e) {
        // Index already exists
    }
    try {
        await connection.execute("ALTER TABLE users ADD COLUMN auth_source VARCHAR(50) NULL");
    }
    catch (e) {
        // Column already exists or other error we can ignore during init
    }
    try {
        await connection.execute("ALTER TABLE users ADD COLUMN external_plan_id VARCHAR(255) NULL");
    }
    catch (e) {
        // Column already exists or other error we can ignore during init
    }
    try {
        await connection.execute("ALTER TABLE users ADD COLUMN external_plan_name VARCHAR(255) NULL");
    }
    catch (e) {
        // Column already exists or other error we can ignore during init
    }
    try {
        await connection.execute("ALTER TABLE users ADD COLUMN flipbooks_limit INT NULL");
    }
    catch (e) {
        // Column already exists or other error we can ignore during init
    }
    try {
        await connection.execute("ALTER TABLE users ADD COLUMN max_flipbooks INT NULL");
    }
    catch (e) {
        // Column already exists or other error we can ignore during init
    }
    try {
        await connection.execute("ALTER TABLE users ADD COLUMN edit_pdf_directly TINYINT(1) DEFAULT 0");
    }
    catch (e) {
        // Column already exists or other error we can ignore during init
    }
    try {
        await connection.execute("ALTER TABLE users ADD COLUMN flipbook_entitlements_json LONGTEXT NULL");
    }
    catch (e) {
        // Column already exists or other error we can ignore during init
    }
    try {
        await connection.execute("UPDATE users SET flipbooks_limit = max_flipbooks WHERE flipbooks_limit IS NULL AND max_flipbooks IS NOT NULL");
    }
    catch (e) {
        // Best-effort backfill for installations that already synced max_flipbooks
    }
    try {
        await connection.execute("ALTER TABLE users ADD COLUMN plan_synced_at DATETIME NULL");
    }
    catch (e) {
        // Column already exists or other error we can ignore during init
    }
    try {
        await connection.execute("ALTER TABLE users ADD COLUMN suspended_at DATETIME NULL");
    }
    catch (e) {
        // Column already exists or other error we can ignore during init
    }
    try {
        await connection.execute("ALTER TABLE users ADD COLUMN suspended_by INT NULL");
    }
    catch (e) {
        // Column already exists or other error we can ignore during init
    }
    await connection.execute(`
    CREATE TABLE IF NOT EXISTS flipbooks (
      id VARCHAR(255) PRIMARY KEY,
      user_id INT,
      name VARCHAR(255),
      pages_json LONGTEXT,
      settings_json LONGTEXT,
      overlays_json LONGTEXT,
      texts_json LONGTEXT,
      ocr_json LONGTEXT,
      text_edits_json LONGTEXT,
      view_count INT DEFAULT 0,
      total_view_time BIGINT DEFAULT 0,
      total_pages_viewed INT DEFAULT 0,
      completed_count INT DEFAULT 0,
      replacement_count INT DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      content_updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);
    // Migration: ensure new columns exist for existing installations
    const migrations = [
        "ALTER TABLE flipbooks ADD COLUMN settings_json LONGTEXT",
        "ALTER TABLE flipbooks ADD COLUMN overlays_json LONGTEXT",
        "ALTER TABLE flipbooks ADD COLUMN texts_json LONGTEXT",
        "ALTER TABLE flipbooks ADD COLUMN ocr_json LONGTEXT",
        "ALTER TABLE flipbooks ADD COLUMN text_edits_json LONGTEXT",
        "ALTER TABLE flipbooks ADD COLUMN view_count INT DEFAULT 0",
        "ALTER TABLE flipbooks ADD COLUMN total_view_time BIGINT DEFAULT 0",
        "ALTER TABLE flipbooks ADD COLUMN total_pages_viewed INT DEFAULT 0",
        "ALTER TABLE flipbooks ADD COLUMN completed_count INT DEFAULT 0",
        "ALTER TABLE flipbooks ADD COLUMN replacement_count INT DEFAULT 0",
        "ALTER TABLE flipbooks ADD COLUMN content_updated_at DATETIME NULL"
    ];
    for (const migration of migrations) {
        try {
            await connection.execute(migration);
        }
        catch (e) {
            // Column already exists or other error we can ignore during init
        }
    }
    try {
        await connection.execute(`
      UPDATE flipbooks f
      SET content_updated_at = COALESCE(
        content_updated_at,
        (SELECT MAX(r.replaced_at) FROM flipbook_replacement_events r WHERE r.flipbook_id = f.id),
        created_at,
        NOW()
      )
      WHERE content_updated_at IS NULL
    `);
    }
    catch (e) {
        // Older installations without the column will be handled by the migration above on next init
    }
    await connection.execute(`
    CREATE TABLE IF NOT EXISTS flipbook_view_events (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      flipbook_id VARCHAR(255) NOT NULL,
      viewed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      duration_ms BIGINT DEFAULT 0,
      pages_viewed INT DEFAULT 0,
      completed TINYINT(1) DEFAULT 0,
      INDEX idx_flipbook_view_events_viewed_at (viewed_at),
      INDEX idx_flipbook_view_events_flipbook_id (flipbook_id),
      CONSTRAINT fk_flipbook_view_events_flipbook
        FOREIGN KEY (flipbook_id) REFERENCES flipbooks(id)
        ON DELETE CASCADE
    )
  `);
    await connection.execute(`
    CREATE TABLE IF NOT EXISTS flipbook_replacement_events (
      id INT AUTO_INCREMENT PRIMARY KEY,
      flipbook_id VARCHAR(255),
      replaced_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(flipbook_id) REFERENCES flipbooks(id) ON DELETE CASCADE
    )
  `);
    try {
        await connection.execute(`
      CREATE TABLE IF NOT EXISTS flipbook_versions (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        flipbook_id VARCHAR(255) NOT NULL,
        version_number INT NOT NULL,
        name VARCHAR(255),
        page_count INT DEFAULT 0,
        storage_subpath VARCHAR(255) NOT NULL,
        pages_json LONGTEXT,
        settings_json LONGTEXT,
        overlays_json LONGTEXT,
        texts_json LONGTEXT,
        ocr_json LONGTEXT,
        text_edits_json LONGTEXT,
        change_note VARCHAR(255) NULL,
        created_by_user_id INT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_flipbook_versions_lookup (flipbook_id(191), version_number),
        INDEX idx_flipbook_versions_created_at (flipbook_id(191), created_at),
        CONSTRAINT fk_flipbook_versions_flipbook
          FOREIGN KEY (flipbook_id) REFERENCES flipbooks(id)
          ON DELETE CASCADE
      )
    `);
    }
    catch (verErr) {
        console.warn("[DB] Creating flipbook_versions without FK fallback:", verErr);
        try {
            await connection.execute(`
        CREATE TABLE IF NOT EXISTS flipbook_versions (
          id BIGINT AUTO_INCREMENT PRIMARY KEY,
          flipbook_id VARCHAR(255) NOT NULL,
          version_number INT NOT NULL,
          name VARCHAR(255),
          page_count INT DEFAULT 0,
          storage_subpath VARCHAR(255) NOT NULL,
          pages_json LONGTEXT,
          settings_json LONGTEXT,
          overlays_json LONGTEXT,
          texts_json LONGTEXT,
          ocr_json LONGTEXT,
          text_edits_json LONGTEXT,
          change_note VARCHAR(255) NULL,
          created_by_user_id INT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_flipbook_versions_lookup (flipbook_id(191), version_number)
        )
      `);
        }
        catch (fallbackErr) {
            console.warn("[DB] Failed to create flipbook_versions table:", fallbackErr);
        }
    }
    try {
        await connection.execute(`
      CREATE TABLE IF NOT EXISTS flipbook_email_logs (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        flipbook_id VARCHAR(255) NULL,
        user_id INT NULL,
        recipient_email VARCHAR(255) NOT NULL,
        subject VARCHAR(255) NOT NULL,
        status VARCHAR(32) NOT NULL,
        error_message TEXT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_flipbook_email_logs_user (user_id, created_at)
      )
    `);
    }
    catch (emailLogErr) {
        console.warn("[DB] Failed to create flipbook_email_logs table:", emailLogErr);
    }
    await connection.execute(`
    CREATE TABLE IF NOT EXISTS admin_notifications (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      type VARCHAR(20) DEFAULT 'info',
      title VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      entity_type VARCHAR(50) NULL,
      entity_id VARCHAR(255) NULL,
      actor_user_id INT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      read_at DATETIME NULL,
      INDEX idx_admin_notifications_created_at (created_at),
      INDEX idx_admin_notifications_read_at (read_at),
      INDEX idx_admin_notifications_entity (entity_type, entity_id)
    )
  `);
    await connection.execute(`
    CREATE TABLE IF NOT EXISTS flipbook_text_edit_sessions (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      session_id VARCHAR(64) NOT NULL,
      flipbook_id VARCHAR(255) NOT NULL,
      user_id INT NULL,
      page_index INT NOT NULL,
      edit_count INT DEFAULT 0,
      saved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_text_edit_sessions_saved_at (saved_at),
      INDEX idx_text_edit_sessions_flipbook_page (flipbook_id, page_index),
      INDEX idx_text_edit_sessions_user_id (user_id),
      CONSTRAINT fk_text_edit_sessions_flipbook
        FOREIGN KEY (flipbook_id) REFERENCES flipbooks(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_text_edit_sessions_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE SET NULL
    )
  `);
}
// Helper: Load config and ensure appApiKey exists
function loadConfig() {
    if (!fs.existsSync(CONFIG_PATH)) {
        return null;
    }
    let config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
    // Auto-generate appApiKey if missing
    if (!config.appApiKey) {
        config.appApiKey = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
    }
    return config;
}
// Middleware: Require API key for admin routes
const requireAdminApiKey = (req, res, next) => {
    const config = loadConfig();
    if (!config) {
        return res.status(500).json({ error: "App not configured" });
    }
    const apiKey = req.header("x-app-api-key");
    if (!apiKey || apiKey !== config.appApiKey) {
        return res.status(401).json({ error: "Unauthorized: Invalid or missing API key" });
    }
    next();
};
async function startServer() {
    const app = express();
    const PORT = process.env.PORT || 3000;
    app.use(express.json({ limit: '200mb' }));
    app.use(express.urlencoded({ limit: '200mb', extended: true }));
    // Simple health check for cPanel/Passenger
    app.get("/api/health", (req, res) => {
        res.status(200).json({ status: "OK", timestamp: new Date().toISOString() });
    });
    // DIAGNOSTIC ROUTE: Use this to find the real paths on your server
    app.get("/api/debug-paths", (req, res) => {
        const dPath = path.join(__dirname, "dist");
        const iPath = path.join(dPath, "index.html");
        res.json({
            __dirname,
            cwd: process.cwd(),
            expectedDistPath: dPath,
            distExists: fs.existsSync(dPath),
            indexExists: fs.existsSync(iPath),
            nodeVersion: process.version,
            env: process.env.NODE_ENV
        });
    });
    // Middleware to check if configured
    app.use(async (req, res, next) => {
        const isApiRoute = req.path.startsWith('/api');
        const isSetupRoute = req.path.startsWith('/api/setup');
        const isHealthRoute = req.path === '/api/health';
        const isDebugRoute = req.path === '/api/debug-paths';
        const isConfigured = fs.existsSync(CONFIG_PATH);
        if (!isConfigured && isApiRoute && !isSetupRoute && !isHealthRoute && !isDebugRoute) {
            return res.status(403).json({ error: "App not configured", needsSetup: true });
        }
        next();
    });
    // Setup Routes
    app.get("/api/setup/status", (req, res) => {
        res.json({ configured: fs.existsSync(CONFIG_PATH) });
    });
    app.get("/api/auth/sso-login-url", (req, res) => {
        const config = loadConfig();
        if (!config) {
            return res.status(404).json({ error: "App not configured", enabled: false });
        }
        res.json(getPublicSsoLoginConfig(config));
    });
    app.get("/api/ocr/nvidia/status", (req, res) => {
        const ocrConfig = getNvidiaOcrConfig();
        res.json({
            enabled: ocrConfig.enabled,
            endpoint: ocrConfig.enabled ? ocrConfig.endpoint : null,
            model: ocrConfig.model,
            hasApiKey: ocrConfig.hasApiKey,
            mergeLevels: NVIDIA_OCR_MERGE_LEVELS
        });
    });
    app.post("/api/ocr/nvidia", async (req, res) => {
        const rawPages = Array.isArray(req.body?.pages)
            ? req.body.pages
            : Array.isArray(req.body?.images)
                ? req.body.images.map((dataUrl) => ({ dataUrl }))
                : [];
        const pages = rawPages
            .slice(0, NVIDIA_OCR_MAX_IMAGES)
            .map((page) => ({
            dataUrl: typeof page === "string" ? page : page?.dataUrl,
            width: typeof page === "string" ? null : Number(page?.width) || null,
            height: typeof page === "string" ? null : Number(page?.height) || null
        }))
            .filter((page) => isSupportedOcrDataUrl(page.dataUrl));
        if (pages.length === 0) {
            return res.status(400).json({
                error: "At least one PNG or JPEG data URL is required for NVIDIA OCR."
            });
        }
        try {
            const mergeLevel = normalizeOcrMergeLevel(req.body?.mergeLevel || req.body?.merge_level);
            const result = await runNvidiaOcr(pages, mergeLevel);
            res.json({
                ...result,
                truncated: rawPages.length > pages.length,
                maxImages: NVIDIA_OCR_MAX_IMAGES
            });
        }
        catch (err) {
            const statusCode = Number(err?.statusCode) || (err?.name === "AbortError" ? 504 : 502);
            const message = err?.name === "AbortError"
                ? "NVIDIA OCR request timed out."
                : err?.message || "NVIDIA OCR request failed.";
            res.status(statusCode).json({ error: message, model: getNvidiaOcrConfig().model });
        }
    });
    app.get("/api/fonts/catalog", async (req, res) => {
        try {
            const catalog = await getFontCatalog(typeof req.query.q === "string" ? req.query.q : "", Number(req.query.limit) || 600);
            res.json(catalog);
        }
        catch (err) {
            res.status(500).json({
                error: err?.message || "Font catalog could not be loaded.",
                fonts: FALLBACK_FONT_CATALOG
            });
        }
    });
    app.post("/api/setup/install", async (req, res) => {
        if (fs.existsSync(CONFIG_PATH)) {
            return res.status(400).json({ error: "App already configured" });
        }
        const { host, user, password, database, storagePath, ssoEnabled, ssoWebsiteId, biolinksUrl, biolinksApiKey, appApiKey } = req.body;
        try {
            // Test connection
            const testPool = mysql.createPool({ host, user, password, database });
            await testPool.getConnection();
            // Init tables
            await initDatabase(testPool);
            await testPool.end();
            // Ensure storage directory exists
            if (storagePath && !fs.existsSync(storagePath)) {
                fs.mkdirSync(storagePath, { recursive: true });
            }
            // Save config
            const config = {
                host,
                user,
                password,
                database,
                storagePath: storagePath || path.join(__dirname, "storage"),
                ssoEnabled: !!ssoEnabled,
                ssoWebsiteId: typeof ssoWebsiteId === "string" && ssoWebsiteId.trim() ? ssoWebsiteId.trim() : DEFAULT_SSO_WEBSITE_ID,
                biolinksUrl: biolinksUrl || '',
                biolinksApiKey: biolinksApiKey || '',
                appApiKey: appApiKey || Math.random().toString(36).substring(2, 15)
            };
            fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
            res.json({ success: true });
            pool = null;
        }
        catch (err) {
            res.status(500).json({ error: "Database connection failed: " + err.message });
        }
    });
    // Auth Routes
    // 66biolinks SSO Login Endpoint
    // Called by 66biolinks when a user clicks the link to access this flipbook
    app.post("/admin-api/sso/login", async (req, res) => {
        if (!fs.existsSync(CONFIG_PATH)) {
            return res.status(400).json({ errors: [{ title: "App not configured" }] });
        }
        const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
        const db = await getPool();
        try {
            // Validate API key from Authorization header
            const authHeader = req.header("Authorization");
            const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
            if (!token || token !== config.appApiKey) {
                console.warn("[SSO] Invalid API key attempt from", req.ip);
                pushSsoAudit({
                    ts: Date.now(),
                    status: "invalid_key",
                    error: "Invalid API key",
                    sourceIp: req.ip
                });
                return res.status(401).json({
                    errors: [{ title: "Unauthorized: Invalid API key" }]
                });
            }
            // Extract user data from form data
            const rawEmail = req.body?.email;
            const name = req.body?.name || "";
            const redirect = req.body?.redirect || "/dashboard";
            const externalUserId = normalizeOptionalString(req.body?.user_id ?? req.body?.userId ?? req.body?.id ?? req.body?.external_id ?? req.body?.external_user_id);
            const oldEmail = normalizeOptionalString(req.body?.old_email ?? req.body?.oldEmail)?.toLowerCase().trim();
            const { planId, planName, flipbooksLimit, maxFlipbooks, editPdfDirectly, entitlementsJson } = extractSsoPlan(req.body);
            if (!rawEmail || typeof rawEmail !== "string") {
                pushSsoAudit({
                    ts: Date.now(),
                    status: "missing_email",
                    error: "Email is required",
                    sourceIp: req.ip
                });
                return res.status(400).json({
                    errors: [{ title: "Email is required" }]
                });
            }
            const email = rawEmail.toLowerCase().trim();
            // Check if user exists:
            // 1. First by external_user_id (allows email changes in app.seamlessqrcode.com to automatically update)
            // 2. Next by old_email (if provided during email migration)
            // 3. Finally by current email
            let user = null;
            if (externalUserId) {
                const [rows] = await db.execute("SELECT id, email, name, role, auth_source, external_user_id, external_plan_id, external_plan_name, flipbooks_limit, max_flipbooks, edit_pdf_directly, flipbook_entitlements_json, suspended_at FROM users WHERE external_user_id = ?", [externalUserId]);
                if (rows && rows.length > 0) {
                    user = rows[0];
                }
            }
            if (!user && oldEmail) {
                const [rows] = await db.execute("SELECT id, email, name, role, auth_source, external_user_id, external_plan_id, external_plan_name, flipbooks_limit, max_flipbooks, edit_pdf_directly, flipbook_entitlements_json, suspended_at FROM users WHERE LOWER(TRIM(email)) = ?", [oldEmail]);
                if (rows && rows.length > 0) {
                    user = rows[0];
                }
            }
            if (!user) {
                const [rows] = await db.execute("SELECT id, email, name, role, auth_source, external_user_id, external_plan_id, external_plan_name, flipbooks_limit, max_flipbooks, edit_pdf_directly, flipbook_entitlements_json, suspended_at FROM users WHERE LOWER(TRIM(email)) = ?", [email]);
                if (rows && rows.length > 0) {
                    user = rows[0];
                }
            }
            if (!user) {
                // Create new user from SSO
                const role = await getInitialAdminRole(db);
                const [result] = await db.execute(`INSERT INTO users (
            email, password, name, role, auth_source, external_user_id, external_plan_id, external_plan_name, flipbooks_limit, max_flipbooks, edit_pdf_directly, flipbook_entitlements_json, plan_synced_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`, [
                    email,
                    "SSO_USER_" + Math.random().toString(36).substring(2, 15),
                    name || "",
                    role,
                    "seamlessqrcode",
                    externalUserId || null,
                    planId,
                    planName,
                    flipbooksLimit,
                    maxFlipbooks,
                    editPdfDirectly ? 1 : 0,
                    entitlementsJson
                ]);
                user = {
                    id: result.insertId,
                    email,
                    name: name || "",
                    role,
                    auth_source: "seamlessqrcode",
                    external_user_id: externalUserId || null,
                    external_plan_id: planId,
                    external_plan_name: planName,
                    flipbooks_limit: flipbooksLimit,
                    max_flipbooks: maxFlipbooks,
                    edit_pdf_directly: editPdfDirectly ? 1 : 0,
                    flipbook_entitlements_json: entitlementsJson
                };
                await createAdminNotification(db, {
                    type: "info",
                    title: "New user created",
                    message: `${email} was created through Seamless QR Code SSO.`,
                    entityType: "user",
                    entityId: result.insertId
                });
                console.log("[SSO] Created new user:", email, externalUserId ? `(Seamless QR Code ID: ${externalUserId})` : "");
            }
            else {
                if (user.suspended_at) {
                    return res.status(403).json({ errors: [{ title: "This account has been suspended" }] });
                }
                // AUTO-SYNC EMAIL: If user's email was changed in app.seamlessqrcode.com, update in flipbook
                if (user.email.toLowerCase().trim() !== email) {
                    const prevEmail = user.email;
                    await db.execute("UPDATE users SET email = ?, plan_synced_at = NOW() WHERE id = ?", [email, user.id]);
                    await createAdminNotification(db, {
                        type: "info",
                        title: "User email updated",
                        message: `User email automatically updated from ${prevEmail} to ${email} via Seamless QR Code sync.`,
                        entityType: "user",
                        entityId: user.id
                    });
                    console.log(`[SSO] User email updated for #${user.id}: ${prevEmail} -> ${email}`);
                    user.email = email;
                }
                // Link external_user_id if not yet associated
                if (externalUserId && user.external_user_id !== externalUserId) {
                    await db.execute("UPDATE users SET external_user_id = ? WHERE id = ?", [externalUserId, user.id]);
                    user.external_user_id = externalUserId;
                }
                // Keep SSO-linked plan metadata in sync with Seamless QR Code.
                const nextName = name || user.name || "";
                const needsUpdate = nextName !== (user.name || "") ||
                    user.auth_source !== "seamlessqrcode" ||
                    (user.external_plan_id || null) !== planId ||
                    (user.external_plan_name || null) !== planName ||
                    (user.flipbooks_limit ?? null) !== flipbooksLimit ||
                    (user.max_flipbooks ?? null) !== maxFlipbooks ||
                    Boolean(user.edit_pdf_directly) !== editPdfDirectly ||
                    (user.flipbook_entitlements_json || null) !== entitlementsJson;
                if (needsUpdate) {
                    await db.execute(`UPDATE users
             SET name = ?, auth_source = ?, external_plan_id = ?, external_plan_name = ?, flipbooks_limit = ?, max_flipbooks = ?, edit_pdf_directly = ?, flipbook_entitlements_json = ?, plan_synced_at = NOW()
             WHERE id = ?`, [nextName, "seamlessqrcode", planId, planName, flipbooksLimit, maxFlipbooks, editPdfDirectly ? 1 : 0, entitlementsJson, user.id]);
                    user.name = nextName;
                    user.auth_source = "seamlessqrcode";
                    user.external_plan_id = planId;
                    user.external_plan_name = planName;
                    user.flipbooks_limit = flipbooksLimit;
                    user.max_flipbooks = maxFlipbooks;
                    user.edit_pdf_directly = editPdfDirectly ? 1 : 0;
                    user.flipbook_entitlements_json = entitlementsJson;
                }
                console.log("[SSO] Authenticated existing user:", email);
            }
            console.log(`[SSO] Plan payload for ${email}: plan="${planName || planId || "none"}", explicitLimit=${flipbooksLimit === null ? "unlimited/null" : flipbooksLimit}, bodyKeys=[${Object.keys(req.body || {}).join(",")}]`);
            // Record successful SSO
            pushSsoAudit({
                ts: Date.now(),
                status: "success",
                emailMasked: maskEmail(email),
                externalId: String(user.id),
                planName: user.external_plan_name || null,
                flipbooksLimit: userFlipbooksLimit(user),
                sourceIp: req.ip
            });
            // Create a short-lived one-time token so the browser only logs in after
            // the server verifies the request originated from Seamless QR Code.
            prunePendingSsoLogins();
            const ssoToken = randomUUID();
            pendingSsoLogins.set(ssoToken, {
                createdAt: Date.now(),
                provider: "seamlessqrcode",
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    role: user.role,
                    authSource: user.auth_source || null,
                    planId: user.external_plan_id || null,
                    planName: user.external_plan_name || null,
                    maxFlipbooks: userFlipbooksLimit(user),
                    flipbooksLimit: userFlipbooksLimit(user),
                    editPdfDirectly: Boolean(user.edit_pdf_directly)
                }
            });
            // Create redirect URL with user data encoded
            // Use actual request origin instead of hardcoded localhost
            const protocol = req.protocol || (req.get('x-forwarded-proto') || 'http');
            const host = req.get('host') || `localhost:${PORT}`;
            const baseUrl = `${protocol}://${host}`;
            const redirectUrl = new URL(redirect, baseUrl);
            redirectUrl.searchParams.set("sso", ssoToken);
            // Return in 66biolinks expected format
            res.json({
                data: {
                    url: redirectUrl.toString()
                }
            });
        }
        catch (err) {
            pushSsoAudit({
                ts: Date.now(),
                status: "error",
                error: err?.message || "SSO login failed",
                sourceIp: req.ip
            });
            console.error("[SSO] Login error:", err);
            res.status(500).json({
                errors: [{ title: "SSO login failed: " + err.message }]
            });
        }
    });
    app.get("/api/admin/sso-audit", (req, res) => {
        if (!fs.existsSync(CONFIG_PATH)) {
            return res.status(400).json({ error: "App not configured" });
        }
        const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
        const apiKey = req.header("x-app-api-key");
        if (!apiKey || apiKey !== config.appApiKey) {
            return res.status(401).json({ error: "Unauthorized" });
        }
        const rawLimit = parseInt(req.query.limit || "50", 10);
        const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), MAX_SSO_AUDIT) : MAX_SSO_AUDIT;
        const entries = ssoAudit.slice(-limit).reverse();
        res.json({ entries });
    });
    app.post("/api/auth/sso", async (req, res) => {
        const token = req.body?.token;
        if (!token || typeof token !== "string") {
            pushSsoAudit({
                ts: Date.now(),
                status: "missing_token",
                error: "SSO token is required",
                sourceIp: req.ip
            });
            return res.status(400).json({ error: "SSO token is required" });
        }
        prunePendingSsoLogins();
        const session = pendingSsoLogins.get(token);
        if (!session) {
            pushSsoAudit({
                ts: Date.now(),
                status: "invalid",
                tokenLen: token.length,
                tokenPrefix: token.slice(0, 8),
                error: "Invalid or expired SSO token",
                sourceIp: req.ip
            });
            return res.status(401).json({ error: "Invalid or expired SSO token" });
        }
        pendingSsoLogins.delete(token);
        res.json({
            ...session.user,
            authSource: session.provider,
            ssoVerified: true
        });
    });
    app.get("/api/auth/me", async (req, res) => {
        const rawUserId = Number(req.query.userId);
        if (!Number.isInteger(rawUserId) || rawUserId <= 0) {
            return res.status(400).json({ error: "Valid userId is required" });
        }
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const [rows] = await db.execute(`SELECT id, email, name, role, auth_source, external_user_id, external_plan_id, external_plan_name,
                flipbooks_limit, max_flipbooks, edit_pdf_directly, suspended_at, plan_synced_at
         FROM users
         WHERE id = ?
         LIMIT 1`, [rawUserId]);
            let user = rows?.[0];
            if (!user) {
                return res.status(404).json({ error: "User not found" });
            }
            if (user.suspended_at) {
                return res.status(403).json({ error: "This account has been suspended", suspendedAt: user.suspended_at });
            }
            user = await tryRefreshUserPlanFromSeamlessQrCode(db, user, req.query.force === "1");
            const limit = userFlipbooksLimit(user);
            res.json({
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                authSource: user.auth_source || null,
                planId: user.external_plan_id || null,
                planName: user.external_plan_name || null,
                maxFlipbooks: limit,
                flipbooksLimit: limit,
                editPdfDirectly: Boolean(user.edit_pdf_directly),
                planSyncedAt: user.plan_synced_at || null
            });
        }
        catch (err) {
            console.error("GET /api/auth/me - Error:", err);
            res.status(500).json({ error: "Failed to load user profile" });
        }
    });
    app.post("/api/auth/local", async (req, res) => {
        if (!isLocalRequest(req)) {
            return res.status(403).json({ error: "Local development login is only available on localhost." });
        }
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected. Complete local setup first." });
        const email = LOCAL_DEV_EMAIL;
        const name = "Local Developer";
        try {
            const [rows] = await db.execute("SELECT id, email, name, role, auth_source, external_plan_id, external_plan_name, flipbooks_limit, max_flipbooks, edit_pdf_directly, suspended_at FROM users WHERE email = ?", [email]);
            let user = rows[0];
            if (!user) {
                const [result] = await db.execute("INSERT INTO users (email, password, name, role, auth_source, edit_pdf_directly) VALUES (?, ?, ?, ?, ?, ?)", [email, "LOCAL_DEV_ONLY", name, "superadmin", "local_dev", 1]);
                user = {
                    id: result.insertId,
                    email,
                    name,
                    role: "superadmin",
                    auth_source: "local_dev",
                    external_plan_id: null,
                    external_plan_name: null,
                    flipbooks_limit: null,
                    max_flipbooks: null,
                    edit_pdf_directly: 1,
                    suspended_at: null
                };
                await createAdminNotification(db, {
                    type: "info",
                    title: "New local development user",
                    message: `${email} was created as a local superadmin.`,
                    entityType: "user",
                    entityId: result.insertId
                });
            }
            else {
                await db.execute(`UPDATE users
           SET role = 'superadmin',
               auth_source = 'local_dev',
               name = IFNULL(NULLIF(name, ''), ?),
               edit_pdf_directly = 1,
               suspended_at = NULL,
               suspended_by = NULL
           WHERE id = ?`, [name, user.id]);
                user = {
                    ...user,
                    name: user.name || name,
                    role: "superadmin",
                    auth_source: "local_dev",
                    edit_pdf_directly: 1,
                    suspended_at: null
                };
            }
            if (user.suspended_at) {
                return res.status(403).json({ error: "This account has been suspended" });
            }
            res.json({
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                authSource: user.auth_source || "local_dev",
                localDev: true,
                planId: user.external_plan_id || null,
                planName: user.external_plan_name || null,
                maxFlipbooks: userFlipbooksLimit(user),
                flipbooksLimit: userFlipbooksLimit(user),
                editPdfDirectly: Boolean(user.edit_pdf_directly)
            });
        }
        catch (err) {
            console.error("Local development login failed:", err);
            res.status(500).json({ error: "Local development login failed" });
        }
    });
    app.post("/api/auth/register", async (req, res) => {
        res.status(410).json({ error: "Direct registration is disabled. Use API SSO login." });
    });
    app.post("/api/auth/login", async (req, res) => {
        res.status(410).json({
            error: "Password login is disabled. Use Seamless QR Code SSO."
        });
    });
    // System Check Route
    app.get("/api/system/status", async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.json({ status: "needs_setup" });
        try {
            const [userRows] = await db.execute("SELECT COUNT(*) as count FROM users");
            const [flipRows] = await db.execute("SELECT COUNT(*) as count FROM flipbooks");
            res.json({
                status: "online",
                database: "connected",
                users: userRows[0].count,
                flipbooks: flipRows[0].count,
                environment: process.env.NODE_ENV || "development",
                uptime: process.uptime(),
                memory: process.memoryUsage()
            });
        }
        catch (err) {
            res.status(500).json({ status: "error", error: err.message });
        }
    });
    // Admin Routes
    app.get("/api/admin/api-key", (req, res) => {
        const config = loadConfig();
        if (!config) {
            return res.status(500).json({ error: "Config not found" });
        }
        res.json({ apiKey: config.appApiKey });
    });
    app.get("/api/admin/app-config", requireAdminApiKey, (req, res) => {
        const config = loadConfig();
        if (!config) {
            return res.status(500).json({ error: "Config not found" });
        }
        const smtp = getSmtpSettings(config);
        const savings = getPrintSavingsSettings(config);
        res.json({
            ssoEnabled: Boolean(config.ssoEnabled),
            ssoSwitchLinksEnabled: Boolean(config.ssoSwitchLinksEnabled),
            ssoWebsiteId: getConfigString(config, "ssoWebsiteId", DEFAULT_SSO_WEBSITE_ID),
            biolinksUrl: config.biolinksUrl,
            biolinksApiKey: config.biolinksApiKey,
            appApiKey: config.appApiKey,
            googleFontsEnabled: config.googleFontsEnabled !== undefined ? normalizeBooleanFlag(config.googleFontsEnabled) : Boolean(config.googleFontsApiKey || process.env.GOOGLE_FONTS_API_KEY),
            googleFontsApiKeySet: Boolean(getConfigString(config, "googleFontsApiKey").trim() || process.env.GOOGLE_FONTS_API_KEY),
            googleFontsApiKeyMasked: maskSecret(getConfigString(config, "googleFontsApiKey") || process.env.GOOGLE_FONTS_API_KEY),
            adobeFontsProjectId: getConfigString(config, "adobeFontsProjectId") || process.env.ADOBE_FONTS_PROJECT_ID || "",
            nvidiaOcrEnabled: config.nvidiaOcrEnabled !== undefined ? normalizeBooleanFlag(config.nvidiaOcrEnabled) : getNvidiaOcrConfig().enabled,
            nvidiaOcrEndpoint: getConfigString(config, "nvidiaOcrEndpoint", NVIDIA_OCR_DEFAULT_ENDPOINT),
            nvidiaOcrModel: getConfigString(config, "nvidiaOcrModel", NVIDIA_OCR_DEFAULT_MODEL),
            nvidiaOcrApiKeySet: Boolean(getConfigString(config, "nvidiaOcrApiKey").trim() || process.env.NVIDIA_OCR_API_KEY || process.env.NVIDIA_API_KEY),
            nvidiaOcrApiKeyMasked: maskSecret(getConfigString(config, "nvidiaOcrApiKey")),
            maxVersionsPerFlipbook: getMaxVersionsPerFlipbook(config),
            smtpEnabled: smtp.enabled,
            replacementEmailEnabled: smtp.replacementEmailEnabled,
            smtpHost: smtp.host,
            smtpPort: smtp.port,
            smtpSecure: smtp.secure,
            smtpUser: smtp.user,
            smtpPassSet: Boolean(getConfigString(config, "smtpPass").trim() || process.env.SMTP_PASS),
            smtpPassMasked: maskSecret(getConfigString(config, "smtpPass") || process.env.SMTP_PASS),
            smtpFromName: smtp.fromName,
            smtpFromEmail: smtp.fromEmail,
            printSavingsCurrency: savings.currency,
            printCopiesPerUpdate: savings.copiesPerUpdate,
            printCostPerCopy: savings.costPerCopy
        });
    });
    app.post("/api/admin/app-config", requireAdminApiKey, async (req, res) => {
        const { ssoEnabled, ssoSwitchLinksEnabled, ssoWebsiteId, biolinksUrl, biolinksApiKey, googleFontsEnabled, googleFontsApiKey, clearGoogleFontsApiKey, adobeFontsProjectId, nvidiaOcrEnabled, nvidiaOcrEndpoint, nvidiaOcrModel, nvidiaOcrApiKey, clearNvidiaOcrApiKey, maxVersionsPerFlipbook, smtpEnabled, replacementEmailEnabled, smtpHost, smtpPort, smtpSecure, smtpUser, smtpPass, clearSmtpPass, smtpFromName, smtpFromEmail, printSavingsCurrency, printCopiesPerUpdate, printCostPerCopy, actorUserId } = req.body;
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const actorUser = await getActorUser(db, actorUserId);
        if (!actorUser || actorUser.role !== "superadmin" || actorUser.suspended_at) {
            return res.status(403).json({ error: "Only an active superadmin can update app configuration" });
        }
        const config = loadConfig();
        if (!config) {
            return res.status(500).json({ error: "Config not found" });
        }
        config.ssoEnabled = ssoEnabled !== undefined ? ssoEnabled : config.ssoEnabled;
        config.ssoSwitchLinksEnabled = ssoSwitchLinksEnabled !== undefined ? ssoSwitchLinksEnabled : config.ssoSwitchLinksEnabled;
        if (typeof ssoWebsiteId === "string" && ssoWebsiteId.trim())
            config.ssoWebsiteId = ssoWebsiteId.trim();
        config.biolinksUrl = biolinksUrl || config.biolinksUrl;
        config.biolinksApiKey = biolinksApiKey || config.biolinksApiKey;
        if (googleFontsEnabled !== undefined)
            config.googleFontsEnabled = normalizeBooleanFlag(googleFontsEnabled);
        applySecretUpdate(config, "googleFontsApiKey", googleFontsApiKey, clearGoogleFontsApiKey);
        if (typeof adobeFontsProjectId === "string")
            config.adobeFontsProjectId = adobeFontsProjectId.trim();
        if (nvidiaOcrEnabled !== undefined)
            config.nvidiaOcrEnabled = normalizeBooleanFlag(nvidiaOcrEnabled);
        if (typeof nvidiaOcrEndpoint === "string" && nvidiaOcrEndpoint.trim())
            config.nvidiaOcrEndpoint = nvidiaOcrEndpoint.trim();
        if (typeof nvidiaOcrModel === "string" && nvidiaOcrModel.trim())
            config.nvidiaOcrModel = nvidiaOcrModel.trim();
        applySecretUpdate(config, "nvidiaOcrApiKey", nvidiaOcrApiKey, clearNvidiaOcrApiKey);
        if (maxVersionsPerFlipbook !== undefined && maxVersionsPerFlipbook !== "") {
            const parsedMax = Number(maxVersionsPerFlipbook);
            if (Number.isFinite(parsedMax) && parsedMax >= 0) {
                config.maxVersionsPerFlipbook = Math.floor(parsedMax);
            }
        }
        if (smtpEnabled !== undefined)
            config.smtpEnabled = normalizeBooleanFlag(smtpEnabled);
        if (replacementEmailEnabled !== undefined)
            config.replacementEmailEnabled = normalizeBooleanFlag(replacementEmailEnabled);
        if (typeof smtpHost === "string")
            config.smtpHost = smtpHost.trim();
        if (smtpPort !== undefined && smtpPort !== "") {
            const parsedPort = Number(smtpPort);
            if (Number.isFinite(parsedPort) && parsedPort > 0)
                config.smtpPort = Math.floor(parsedPort);
        }
        if (smtpSecure !== undefined)
            config.smtpSecure = normalizeBooleanFlag(smtpSecure);
        if (typeof smtpUser === "string")
            config.smtpUser = smtpUser.trim();
        applySecretUpdate(config, "smtpPass", smtpPass, clearSmtpPass);
        if (typeof smtpFromName === "string")
            config.smtpFromName = smtpFromName.trim();
        if (typeof smtpFromEmail === "string")
            config.smtpFromEmail = smtpFromEmail.trim();
        if (typeof printSavingsCurrency === "string" && printSavingsCurrency.trim()) {
            config.printSavingsCurrency = printSavingsCurrency.trim().toUpperCase().slice(0, 10);
        }
        if (printCopiesPerUpdate !== undefined && printCopiesPerUpdate !== "") {
            const parsedCopies = Number(printCopiesPerUpdate);
            if (Number.isFinite(parsedCopies) && parsedCopies > 0)
                config.printCopiesPerUpdate = Math.floor(parsedCopies);
        }
        if (printCostPerCopy !== undefined && printCostPerCopy !== "") {
            const parsedCost = Number(printCostPerCopy);
            if (Number.isFinite(parsedCost) && parsedCost >= 0)
                config.printCostPerCopy = parsedCost;
        }
        googleFontsCache = null;
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
        res.json({ success: true });
    });
    app.post("/api/admin/test-email", requireAdminApiKey, async (req, res) => {
        const { actorUserId, toEmail } = req.body || {};
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const actorUser = await getActorUser(db, actorUserId);
        if (!actorUser || !isAdminRole(actorUser.role) || actorUser.suspended_at) {
            return res.status(403).json({ error: "Only an active admin can send a test email" });
        }
        const config = loadConfig();
        if (!config)
            return res.status(500).json({ error: "Config not found" });
        const smtp = getSmtpSettings(config);
        if (!smtp.host || !smtp.fromEmail) {
            return res.status(400).json({ error: "Please save your SMTP Host and From Email before sending a test email." });
        }
        const recipient = (typeof toEmail === "string" && toEmail.trim() ? toEmail.trim() : actorUser.email || "").trim();
        if (!recipient || !recipient.includes("@")) {
            return res.status(400).json({ error: "A valid recipient email is required" });
        }
        try {
            const savings = getPrintSavingsSettings(config);
            const protocol = req.headers["x-forwarded-proto"] || req.protocol || "https";
            const host = req.get("host") || "localhost:3000";
            const baseUrl = `${protocol}://${host}`;
            const sample = buildReplacementAnalysisEmail({
                recipientName: actorUser.email.split("@")[0],
                flipbookId: "sample-menu",
                flipbookName: "Food Menu",
                newPageCount: 8,
                flipbookReplacementCount: 6,
                accountTotalReplacements: 20,
                accountTotalFlipbooks: 3,
                accountTotalViews: 1480,
                replacementsThisMonth: 5,
                archivedVersionNumber: 5,
                liveUrl: `${baseUrl}/`,
                currency: savings.currency,
                copiesPerUpdate: savings.copiesPerUpdate,
                costPerCopy: savings.costPerCopy,
                isTest: true
            });
            const mailer = await loadNodemailer();
            if (!mailer) {
                return res.status(500).json({ error: "nodemailer package is not installed on the server. Run 'Run NPM Install' in cPanel Node.js App and restart." });
            }
            const transporter = mailer.createTransport({
                host: smtp.host,
                port: smtp.port,
                secure: smtp.secure,
                auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined
            });
            await transporter.sendMail({
                from: smtp.fromName ? `"${smtp.fromName.replace(/"/g, "")}" <${smtp.fromEmail}>` : smtp.fromEmail,
                to: recipient,
                subject: sample.subject,
                text: sample.text,
                html: sample.html
            });
            res.json({ success: true, recipient });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : "Failed to send test email";
            res.status(500).json({ error: message });
        }
    });
    app.get("/api/admin/stats", requireAdminApiKey, async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const [userCount] = await db.execute("SELECT COUNT(*) as count FROM users");
            const [flipbookCount] = await db.execute("SELECT COUNT(*) as count FROM flipbooks");
            const [viewStats] = await db.execute("SELECT COALESCE(SUM(view_count), 0) as totalViews, COALESCE(SUM(total_pages_viewed), 0) as totalPagesViewed, COALESCE(SUM(replacement_count), 0) as totalReplacements FROM flipbooks");
            const [textEditStats] = await db.execute("SELECT COUNT(DISTINCT session_id) AS totalTextEditSessions FROM flipbook_text_edit_sessions");
            res.json({
                totalUsers: userCount[0].count,
                totalFlipbooks: flipbookCount[0].count,
                totalViews: viewStats[0]?.totalViews || 0,
                totalPagesViewed: viewStats[0]?.totalPagesViewed || 0,
                totalReplacements: viewStats[0]?.totalReplacements || 0,
                totalTextEditSessions: textEditStats[0]?.totalTextEditSessions || 0
            });
        }
        catch (err) {
            res.status(500).json({ error: "Failed to fetch stats" });
        }
    });
    app.get("/api/admin/analytics", requireAdminApiKey, async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const trailingDates = buildTrailingDates(30);
            const windowStart = trailingDates[0];
            const [priorUsersResult, userGrowthRows, flipbookViewRows, replacementRows, topFlipbooksRows, textEditSessionRows, textEditPageRows] = await Promise.all([
                db.execute("SELECT COUNT(*) AS count FROM users WHERE created_at < ?", [`${windowStart} 00:00:00`]),
                db.execute(`
          SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS date_key, COUNT(*) AS count
          FROM users
          WHERE created_at >= ?
          GROUP BY DATE(created_at)
          ORDER BY DATE(created_at)
        `, [`${windowStart} 00:00:00`]),
                db.execute(`
          SELECT DATE_FORMAT(viewed_at, '%Y-%m-%d') AS date_key, COUNT(*) AS views
          FROM flipbook_view_events
          WHERE viewed_at >= ?
          GROUP BY DATE(viewed_at)
          ORDER BY DATE(viewed_at)
        `, [`${windowStart} 00:00:00`]),
                db.execute(`
          SELECT DATE_FORMAT(replaced_at, '%Y-%m-%d') AS date_key, COUNT(*) AS replacements
          FROM flipbook_replacement_events
          WHERE replaced_at >= ?
          GROUP BY DATE(replaced_at)
          ORDER BY DATE(replaced_at)
        `, [`${windowStart} 00:00:00`]),
                db.execute(`
          SELECT
            f.id,
            f.name,
            COUNT(v.id) AS views,
            COALESCE(r.replacements, 0) AS replacements
          FROM flipbooks f
          JOIN flipbook_view_events v ON v.flipbook_id = f.id AND v.viewed_at >= ?
          LEFT JOIN (
            SELECT flipbook_id, COUNT(*) AS replacements
            FROM flipbook_replacement_events
            WHERE replaced_at >= ?
            GROUP BY flipbook_id
          ) r ON r.flipbook_id = f.id
          GROUP BY f.id, f.name, r.replacements
          ORDER BY views DESC, MAX(v.viewed_at) DESC
          LIMIT 10
        `, [`${windowStart} 00:00:00`, `${windowStart} 00:00:00`]),
                db.execute(`
          SELECT DATE_FORMAT(saved_at, '%Y-%m-%d') AS date_key, COUNT(DISTINCT session_id) AS sessions
          FROM flipbook_text_edit_sessions
          WHERE saved_at >= ?
          GROUP BY DATE(saved_at)
          ORDER BY DATE(saved_at)
        `, [`${windowStart} 00:00:00`]),
                db.execute(`
          SELECT
            s.flipbook_id,
            f.name AS flipbook_name,
            s.page_index,
            s.user_id,
            COALESCE(u.email, 'Deleted user') AS user_email,
            COUNT(*) AS sessions,
            SUM(s.edit_count) AS saved_edits,
            MAX(s.saved_at) AS last_saved_at
          FROM flipbook_text_edit_sessions s
          JOIN flipbooks f ON f.id = s.flipbook_id
          LEFT JOIN users u ON u.id = s.user_id
          WHERE s.saved_at >= ?
          GROUP BY s.flipbook_id, f.name, s.page_index, s.user_id, u.email
          ORDER BY sessions DESC, last_saved_at DESC
          LIMIT 50
        `, [`${windowStart} 00:00:00`])
            ]);
            const priorUsers = Number(priorUsersResult?.[0]?.[0]?.count || 0);
            const userGrowthMap = new Map();
            for (const row of userGrowthRows[0] || []) {
                userGrowthMap.set(String(row.date_key), Number(row.count || 0));
            }
            const userGrowth = [];
            let runningUserCount = priorUsers;
            for (const date of trailingDates) {
                runningUserCount += userGrowthMap.get(date) || 0;
                userGrowth.push({ date, count: runningUserCount });
            }
            const flipbookViewsMap = new Map();
            for (const row of flipbookViewRows[0] || []) {
                flipbookViewsMap.set(String(row.date_key), Number(row.views || 0));
            }
            const flipbookViews = trailingDates.map((date) => ({
                date,
                views: flipbookViewsMap.get(date) || 0
            }));
            const replacementMap = new Map();
            for (const row of replacementRows[0] || []) {
                replacementMap.set(String(row.date_key), Number(row.replacements || 0));
            }
            const replacements = trailingDates.map((date) => ({
                date,
                replacements: replacementMap.get(date) || 0
            }));
            const topFlipbooks = (topFlipbooksRows[0] || []).map((row) => ({
                id: row.id,
                name: formatFlipbookName(row.name),
                views: Number(row.views || 0),
                replacements: Number(row.replacements || 0)
            }));
            const textEditSessionMap = new Map();
            for (const row of textEditSessionRows[0] || []) {
                textEditSessionMap.set(String(row.date_key), Number(row.sessions || 0));
            }
            const textEditSessions = trailingDates.map((date) => ({
                date,
                sessions: textEditSessionMap.get(date) || 0
            }));
            const textEditPageStats = (textEditPageRows[0] || []).map((row) => ({
                flipbookId: row.flipbook_id,
                flipbookName: formatFlipbookName(row.flipbook_name),
                pageIndex: Number(row.page_index || 0),
                pageNumber: Number(row.page_index || 0) + 1,
                userId: row.user_id ? Number(row.user_id) : null,
                userEmail: row.user_email || "Deleted user",
                sessions: Number(row.sessions || 0),
                savedEdits: Number(row.saved_edits || 0),
                lastSavedAt: row.last_saved_at
            }));
            res.json({
                userGrowth,
                flipbookViews,
                replacements,
                topFlipbooks,
                textEditSessions,
                textEditPageStats
            });
        }
        catch (err) {
            console.error("GET /api/admin/analytics - Error:", err);
            res.status(500).json({ error: "Failed to fetch analytics" });
        }
    });
    app.get("/api/admin/users", requireAdminApiKey, async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const [rows] = await db.execute(`
        SELECT
          u.id,
          u.email,
          u.name,
          u.role,
          u.auth_source,
          u.external_user_id,
          u.external_plan_id,
          u.external_plan_name,
          u.flipbooks_limit,
          u.max_flipbooks,
          u.edit_pdf_directly,
          u.suspended_at,
          u.suspended_by,
          u.created_at,
          CASE WHEN u.password LIKE '$2%' THEN 1 ELSE 0 END AS has_password,
          COUNT(f.id) as flipbook_count
        FROM users u
        LEFT JOIN flipbooks f ON f.user_id = u.id
        GROUP BY u.id
        ORDER BY u.created_at DESC
      `);
            res.json(rows);
        }
        catch (err) {
            res.status(500).json({ error: "Failed to fetch users" });
        }
    });
    app.post("/api/admin/users", requireAdminApiKey, async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const actorUserId = Number(req.body?.actorUserId);
        const email = normalizeEmail(req.body?.email);
        const password = normalizePassword(req.body?.password);
        const name = normalizeOptionalString(req.body?.name) || "";
        const requestedRole = isUserRole(req.body?.role) ? req.body.role : "user";
        if (!email) {
            return res.status(400).json({ error: "A valid email address is required" });
        }
        if (password.length < PASSWORD_MIN_LENGTH) {
            return res.status(400).json({ error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters` });
        }
        try {
            const actorUser = await getActorUser(db, actorUserId);
            if (!actorUser || !isAdminRole(actorUser.role) || actorUser.suspended_at) {
                return res.status(403).json({ error: "Only active admins can create users" });
            }
            if (isAdminRole(requestedRole) && actorUser.role !== "superadmin") {
                return res.status(403).json({ error: "Only the superadmin can create admin accounts" });
            }
            const [existingRows] = await db.execute("SELECT id FROM users WHERE LOWER(TRIM(email)) = ? LIMIT 1", [email]);
            if (existingRows[0]) {
                return res.status(409).json({ error: "A user with this email already exists" });
            }
            const passwordHash = await hashAccountPassword(password);
            const [result] = await db.execute("INSERT INTO users (email, password, name, role, auth_source) VALUES (?, ?, ?, ?, ?)", [email, passwordHash, name, requestedRole, "admin_created"]);
            await createAdminNotification(db, {
                type: "info",
                title: "New user created",
                message: `${email} was created by ${actorUser.email}.`,
                entityType: "user",
                entityId: result.insertId,
                actorUserId: actorUser.id
            });
            res.status(201).json({
                id: result.insertId,
                email,
                name,
                role: requestedRole,
                auth_source: "admin_created",
                suspended_at: null,
                suspended_by: null,
                created_at: new Date().toISOString(),
                has_password: 1,
                flipbook_count: 0
            });
        }
        catch (err) {
            console.error("POST /api/admin/users - Error:", err);
            res.status(500).json({ error: "Failed to create user" });
        }
    });
    app.get("/api/admin/flipbooks", requireAdminApiKey, async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const [rows] = await db.execute(`
        SELECT
          f.id,
          f.name,
          f.created_at,
          f.updated_at,
          COALESCE(f.view_count, 0) AS view_count,
          COALESCE(f.total_pages_viewed, 0) AS total_pages_viewed,
          COALESCE(f.completed_count, 0) AS completed_count,
          COALESCE(f.replacement_count, 0) AS replacement_count,
          (SELECT COUNT(*) FROM flipbook_versions v WHERE v.flipbook_id = f.id) AS version_count,
          u.email as owner_email,
          u.name as owner_name,
          u.id as owner_id
        FROM flipbooks f
        JOIN users u ON f.user_id = u.id
        ORDER BY f.created_at DESC
      `);
            res.json(rows);
        }
        catch (err) {
            res.status(500).json({ error: "Failed to fetch all flipbooks" });
        }
    });
    const handleFlipbookTransfer = async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const flipbookId = req.params.id;
        const actorUserId = Number(req.body?.actorUserId);
        const targetEmail = normalizeEmail(req.body?.targetEmail);
        if (!flipbookId) {
            return res.status(400).json({ error: "Flipbook ID is required" });
        }
        if (!Number.isInteger(actorUserId) || actorUserId <= 0) {
            return res.status(400).json({ error: "Valid acting admin user is required" });
        }
        if (!targetEmail || !targetEmail.includes("@")) {
            return res.status(400).json({ error: "Valid target user email is required" });
        }
        try {
            const actorUser = await getActorUser(db, actorUserId);
            if (!actorUser || !isAdminRole(actorUser.role) || actorUser.suspended_at) {
                return res.status(403).json({ error: "Only active admins and superadmins can transfer flipbooks" });
            }
            const [flipbookRows] = await db.execute(`SELECT f.id, f.name, f.user_id, u.email AS current_owner_email
         FROM flipbooks f
         JOIN users u ON f.user_id = u.id
         WHERE f.id = ?`, [flipbookId]);
            const flipbook = flipbookRows[0];
            if (!flipbook) {
                return res.status(404).json({ error: "Flipbook not found" });
            }
            const [userRows] = await db.execute(`SELECT id, email, role, suspended_at, flipbooks_limit, max_flipbooks
         FROM users
         WHERE LOWER(email) = LOWER(?)`, [targetEmail]);
            let targetUser = userRows[0];
            let newlyCreated = false;
            if (!targetUser) {
                const tempPassword = "USER_" + Math.random().toString(36).substring(2, 12);
                const passwordHash = await hashAccountPassword(tempPassword);
                const [insertRes] = await db.execute("INSERT INTO users (email, password, name, role, auth_source) VALUES (?, ?, ?, ?, ?)", [targetEmail, passwordHash, targetEmail.split("@")[0], "user", "transfer_created"]);
                targetUser = {
                    id: insertRes.insertId,
                    email: targetEmail,
                    role: "user",
                    suspended_at: null,
                    flipbooks_limit: null,
                    max_flipbooks: null
                };
                newlyCreated = true;
            }
            if (targetUser.suspended_at) {
                return res.status(400).json({ error: `Cannot transfer flipbook to suspended user account "${targetUser.email}"` });
            }
            if (Number(targetUser.id) === Number(flipbook.user_id)) {
                return res.status(400).json({ error: `This flipbook is already owned by "${targetUser.email}"` });
            }
            const limit = userFlipbooksLimit(targetUser);
            if (limit !== null && limit > 0) {
                const [countRows] = await db.execute("SELECT COUNT(*) AS count FROM flipbooks WHERE user_id = ?", [targetUser.id]);
                const currentCount = Number(countRows?.[0]?.count || 0);
                if (currentCount >= limit) {
                    return res.status(400).json({
                        error: `Target user "${targetUser.email}" has reached their maximum flipbook limit (${limit})`
                    });
                }
            }
            await db.execute("UPDATE flipbooks SET user_id = ?, updated_at = NOW() WHERE id = ?", [targetUser.id, flipbookId]);
            await createAdminNotification(db, {
                type: "info",
                title: "Flipbook Transferred",
                message: `${actorUser.email} transferred flipbook "${flipbook.name}" from ${flipbook.current_owner_email} to ${targetUser.email}${newlyCreated ? ' (new account created)' : ''}`,
                entityType: "flipbook",
                entityId: flipbook.id,
                actorUserId: actorUser.id
            });
            res.json({
                success: true,
                flipbookId: flipbook.id,
                name: flipbook.name,
                previousOwnerEmail: flipbook.current_owner_email,
                newOwnerId: targetUser.id,
                newOwnerEmail: targetUser.email,
                newlyCreated
            });
        }
        catch (err) {
            console.error(`POST /api/admin/flipbooks/${req.params.id}/transfer - Error:`, err);
            res.status(500).json({ error: "Failed to transfer flipbook" });
        }
    };
    app.post("/api/admin/flipbooks/:id/transfer", requireAdminApiKey, handleFlipbookTransfer);
    app.post("/api/flipbooks/:id/transfer", handleFlipbookTransfer);
    app.get("/api/admin/presence", requireAdminApiKey, (req, res) => {
        const windowSeconds = clampPresenceWindowSeconds(req.query.window, ADMIN_PRESENCE_WINDOW_SECONDS);
        const snapshot = snapshotPresence(windowSeconds * 1000);
        const total = Object.values(snapshot).reduce((sum, count) => sum + count, 0);
        res.json({ windowSeconds, total, counts: snapshot });
    });
    app.get("/api/admin/notifications", requireAdminApiKey, async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const unreadOnly = normalizeBooleanFlag(req.query.unread, false);
        const limit = Math.max(1, Math.min(Number(req.query.limit) || 50, 100));
        try {
            const [rows] = await db.execute(`
          SELECT
            id,
            type,
            title,
            message,
            entity_type,
            entity_id,
            actor_user_id,
            created_at,
            read_at
          FROM admin_notifications
          ${unreadOnly ? "WHERE read_at IS NULL" : ""}
          ORDER BY created_at DESC
          LIMIT ${limit}
        `);
            res.json((rows || []).map((row) => ({
                id: row.id,
                type: row.type || "info",
                title: row.title,
                message: row.message,
                entityType: row.entity_type || null,
                entityId: row.entity_id || null,
                actorUserId: row.actor_user_id || null,
                timestamp: row.created_at,
                read: Boolean(row.read_at)
            })));
        }
        catch (err) {
            console.error("GET /api/admin/notifications - Error:", err);
            res.status(500).json({ error: "Failed to fetch notifications" });
        }
    });
    app.post("/api/admin/notifications/read", requireAdminApiKey, async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const ids = Array.isArray(req.body?.ids)
                ? req.body.ids.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)
                : [];
            if (ids.length > 0) {
                await db.query("UPDATE admin_notifications SET read_at = COALESCE(read_at, NOW()) WHERE id IN (?)", [ids]);
            }
            else {
                await db.execute("UPDATE admin_notifications SET read_at = COALESCE(read_at, NOW()) WHERE read_at IS NULL");
            }
            res.json({ success: true });
        }
        catch (err) {
            console.error("POST /api/admin/notifications/read - Error:", err);
            res.status(500).json({ error: "Failed to mark notifications as read" });
        }
    });
    app.post("/api/admin/users/:id/role", requireAdminApiKey, async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const userId = Number(req.params.id);
        const nextRole = req.body?.role;
        const actorUserId = Number(req.body?.actorUserId);
        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({ error: "Invalid user id" });
        }
        if (!Number.isInteger(actorUserId) || actorUserId <= 0) {
            return res.status(400).json({ error: "Valid acting admin user is required" });
        }
        if (!isUserRole(nextRole)) {
            return res.status(400).json({ error: "Role must be user, admin, or superadmin" });
        }
        try {
            const actorUser = await getActorUser(db, actorUserId);
            if (!actorUser || !isAdminRole(actorUser.role) || actorUser.suspended_at) {
                return res.status(403).json({ error: "Only admins can manage roles" });
            }
            if (actorUser.role !== "superadmin") {
                return res.status(403).json({ error: "Only the superadmin can change admin roles" });
            }
            const [rows] = await db.execute("SELECT id, email, role FROM users WHERE id = ?", [userId]);
            const targetUser = rows[0];
            if (!targetUser) {
                return res.status(404).json({ error: "User not found" });
            }
            if (targetUser.role === "superadmin" && nextRole !== "superadmin") {
                return res.status(400).json({ error: "The superadmin role cannot be removed" });
            }
            if (isAdminRole(targetUser.role) && !isAdminRole(nextRole)) {
                const [adminRows] = await db.execute("SELECT COUNT(*) AS count FROM users WHERE role IN ('admin', 'superadmin')");
                const adminCount = Number(adminRows?.[0]?.count || 0);
                if (adminCount <= 1) {
                    return res.status(400).json({ error: "At least one admin must remain" });
                }
            }
            await db.execute("UPDATE users SET role = ? WHERE id = ?", [nextRole, userId]);
            res.json({
                id: targetUser.id,
                email: targetUser.email,
                role: nextRole
            });
        }
        catch (err) {
            console.error(`POST /api/admin/users/${req.params.id}/role - Error:`, err);
            res.status(500).json({ error: "Failed to update user role" });
        }
    });
    app.post("/api/admin/users/:id/password", requireAdminApiKey, async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const userId = Number(req.params.id);
        const actorUserId = Number(req.body?.actorUserId);
        const password = normalizePassword(req.body?.password);
        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({ error: "Invalid user id" });
        }
        if (password.length < PASSWORD_MIN_LENGTH) {
            return res.status(400).json({ error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters` });
        }
        try {
            const actorUser = await getActorUser(db, actorUserId);
            if (!actorUser || !isAdminRole(actorUser.role) || actorUser.suspended_at) {
                return res.status(403).json({ error: "Only active admins can set passwords" });
            }
            const [rows] = await db.execute("SELECT id, email, role FROM users WHERE id = ?", [userId]);
            const targetUser = rows[0];
            if (!targetUser) {
                return res.status(404).json({ error: "User not found" });
            }
            if (isAdminRole(targetUser.role) && actorUser.role !== "superadmin") {
                return res.status(403).json({ error: "Only the superadmin can set passwords for admin accounts" });
            }
            const passwordHash = await hashAccountPassword(password);
            await db.execute("UPDATE users SET password = ? WHERE id = ?", [passwordHash, userId]);
            res.json({
                id: targetUser.id,
                email: targetUser.email,
                has_password: 1
            });
        }
        catch (err) {
            console.error(`POST /api/admin/users/${req.params.id}/password - Error:`, err);
            res.status(500).json({ error: "Failed to update user password" });
        }
    });
    app.post("/api/admin/users/:id/suspension", requireAdminApiKey, async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const userId = Number(req.params.id);
        const actorUserId = Number(req.body?.actorUserId);
        const suspended = Boolean(req.body?.suspended);
        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({ error: "Invalid user id" });
        }
        try {
            const actorUser = await getActorUser(db, actorUserId);
            if (!actorUser || !isAdminRole(actorUser.role) || actorUser.suspended_at) {
                return res.status(403).json({ error: "Only active admins can suspend users" });
            }
            const [rows] = await db.execute("SELECT id, email, role, suspended_at FROM users WHERE id = ?", [userId]);
            const targetUser = rows[0];
            if (!targetUser) {
                return res.status(404).json({ error: "User not found" });
            }
            if (targetUser.id === actorUser.id) {
                return res.status(400).json({ error: "You cannot suspend your own account" });
            }
            if (targetUser.role === "superadmin" && actorUser.role !== "superadmin") {
                return res.status(403).json({ error: "Only a superadmin can suspend another superadmin" });
            }
            if (isAdminRole(targetUser.role) && actorUser.role !== "superadmin") {
                return res.status(403).json({ error: "Only a superadmin can suspend admin accounts" });
            }
            if (suspended && isAdminRole(targetUser.role)) {
                const [adminRows] = await db.execute("SELECT COUNT(*) AS count FROM users WHERE role IN ('admin', 'superadmin') AND suspended_at IS NULL");
                const activeAdminCount = Number(adminRows?.[0]?.count || 0);
                if (activeAdminCount <= 1) {
                    return res.status(400).json({ error: "At least one active admin must remain" });
                }
            }
            if (suspended) {
                await db.execute("UPDATE users SET suspended_at = NOW(), suspended_by = ? WHERE id = ?", [actorUser.id, userId]);
                await createAdminNotification(db, {
                    type: "warning",
                    title: "User disabled",
                    message: `${targetUser.email} was disabled by ${actorUser.email}.`,
                    entityType: "user",
                    entityId: targetUser.id,
                    actorUserId: actorUser.id
                });
            }
            else {
                await db.execute("UPDATE users SET suspended_at = NULL, suspended_by = NULL WHERE id = ?", [userId]);
                await createAdminNotification(db, {
                    type: "info",
                    title: "User restored",
                    message: `${targetUser.email} was restored by ${actorUser.email}.`,
                    entityType: "user",
                    entityId: targetUser.id,
                    actorUserId: actorUser.id
                });
            }
            res.json({
                id: targetUser.id,
                email: targetUser.email,
                role: targetUser.role,
                suspended
            });
        }
        catch (err) {
            console.error(`POST /api/admin/users/${req.params.id}/suspension - Error:`, err);
            res.status(500).json({ error: "Failed to update user suspension" });
        }
    });
    app.delete("/api/admin/users/:id", requireAdminApiKey, async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const userId = Number(req.params.id);
        const actorUserId = Number(req.body?.actorUserId || req.query.actorUserId);
        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({ error: "Invalid user id" });
        }
        try {
            const actorUser = await getActorUser(db, actorUserId);
            if (!actorUser || actorUser.role !== "superadmin" || actorUser.suspended_at) {
                return res.status(403).json({ error: "Only an active superadmin can delete users" });
            }
            const [rows] = await db.execute("SELECT id, email, role FROM users WHERE id = ?", [userId]);
            const targetUser = rows[0];
            if (!targetUser) {
                return res.status(404).json({ error: "User not found" });
            }
            if (targetUser.id === actorUser.id) {
                return res.status(400).json({ error: "You cannot delete your own account" });
            }
            if (targetUser.role === "superadmin") {
                return res.status(400).json({ error: "Superadmin accounts cannot be deleted here" });
            }
            const [flipbookRows] = await db.execute("SELECT COUNT(*) AS count FROM flipbooks WHERE user_id = ?", [userId]);
            const flipbookCount = Number(flipbookRows?.[0]?.count || 0);
            if (flipbookCount > 0) {
                return res.status(400).json({
                    error: `This user owns ${flipbookCount} flipbook${flipbookCount === 1 ? "" : "s"}. Transfer or delete those flipbooks before deleting the user.`
                });
            }
            await db.execute("DELETE FROM users WHERE id = ?", [userId]);
            await createAdminNotification(db, {
                type: "warning",
                title: "User deleted",
                message: `${targetUser.email} was deleted by ${actorUser.email}.`,
                entityType: "user",
                entityId: targetUser.id,
                actorUserId: actorUser.id
            });
            res.json({ success: true, id: targetUser.id, email: targetUser.email });
        }
        catch (err) {
            console.error(`DELETE /api/admin/users/${req.params.id} - Error:`, err);
            res.status(500).json({ error: "Failed to delete user" });
        }
    });
    app.post("/api/admin/users/:id/email", requireAdminApiKey, async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const userId = Number(req.params.id);
        const actorUserId = Number(req.body?.actorUserId);
        const newEmail = normalizeOptionalString(req.body?.email)?.toLowerCase().trim();
        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({ error: "Invalid user id" });
        }
        if (!newEmail || !newEmail.includes("@")) {
            return res.status(400).json({ error: "A valid email address is required" });
        }
        try {
            const actorUser = await getActorUser(db, actorUserId);
            if (!actorUser || !isAdminRole(actorUser.role) || actorUser.suspended_at) {
                return res.status(403).json({ error: "Only admins can edit user email addresses" });
            }
            const [rows] = await db.execute("SELECT id, email, role FROM users WHERE id = ?", [userId]);
            const targetUser = rows[0];
            if (!targetUser) {
                return res.status(404).json({ error: "User not found" });
            }
            if (targetUser.email.toLowerCase().trim() === newEmail) {
                return res.json({ id: targetUser.id, email: targetUser.email, updated: false });
            }
            // Check if new email is already taken
            const [conflictRows] = await db.execute("SELECT id FROM users WHERE LOWER(TRIM(email)) = ? AND id <> ?", [newEmail, userId]);
            if (conflictRows && conflictRows.length > 0) {
                return res.status(409).json({ error: `Email ${newEmail} is already in use by another account` });
            }
            const oldEmail = targetUser.email;
            await db.execute("UPDATE users SET email = ?, plan_synced_at = NOW() WHERE id = ?", [newEmail, userId]);
            await createAdminNotification(db, {
                type: "info",
                title: "User email updated by admin",
                message: `${actorUser.email} updated user #${userId} email from ${oldEmail} to ${newEmail}.`,
                entityType: "user",
                entityId: userId,
                actorUserId: actorUser.id
            });
            console.log(`[Admin] Email updated for user #${userId}: ${oldEmail} -> ${newEmail} by ${actorUser.email}`);
            res.json({
                id: userId,
                email: newEmail,
                previousEmail: oldEmail,
                updated: true
            });
        }
        catch (err) {
            console.error(`POST /api/admin/users/${req.params.id}/email - Error:`, err);
            res.status(500).json({ error: "Failed to update user email: " + err.message });
        }
    });
    app.post("/api/admin/users/:id/plan", requireAdminApiKey, async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const userId = Number(req.params.id);
        const actorUserId = Number(req.body?.actorUserId);
        const parsedLimit = parseExplicitPlanLimit(req.body?.flipbooksLimit ?? req.body?.flipbooks_limit);
        const planName = normalizeOptionalString(req.body?.planName);
        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({ error: "Invalid user id" });
        }
        if (!parsedLimit.provided) {
            return res.status(400).json({ error: "Valid flipbooks limit (-1 for unlimited, or 0+) is required" });
        }
        try {
            const actorUser = await getActorUser(db, actorUserId);
            if (!actorUser || !isAdminRole(actorUser.role) || actorUser.suspended_at) {
                return res.status(403).json({ error: "Only active admins can update user plan limits" });
            }
            const [rows] = await db.execute("SELECT id, email, external_plan_id, external_plan_name FROM users WHERE id = ?", [userId]);
            const targetUser = rows[0];
            if (!targetUser) {
                return res.status(404).json({ error: "User not found" });
            }
            const nextPlanName = planName ?? targetUser.external_plan_name ?? null;
            const applyToAllOnPlan = normalizeBooleanFlag(req.body?.applyToAllOnPlan, false);
            let updatedUsersCount = 1;
            if (applyToAllOnPlan && (nextPlanName || targetUser.external_plan_id)) {
                if (targetUser.external_plan_id && nextPlanName) {
                    const [resAll] = await db.execute(`UPDATE users
             SET flipbooks_limit = ?, max_flipbooks = ?, external_plan_name = ?, plan_synced_at = NOW()
             WHERE external_plan_id = ? OR LOWER(TRIM(external_plan_name)) = ?`, [parsedLimit.limit, parsedLimit.limit, nextPlanName, targetUser.external_plan_id, nextPlanName.toLowerCase()]);
                    updatedUsersCount = Number(resAll?.affectedRows || 1);
                }
                else if (targetUser.external_plan_id) {
                    const [resAll] = await db.execute(`UPDATE users
             SET flipbooks_limit = ?, max_flipbooks = ?, plan_synced_at = NOW()
             WHERE external_plan_id = ?`, [parsedLimit.limit, parsedLimit.limit, targetUser.external_plan_id]);
                    updatedUsersCount = Number(resAll?.affectedRows || 1);
                }
                else if (nextPlanName) {
                    const [resAll] = await db.execute(`UPDATE users
             SET flipbooks_limit = ?, max_flipbooks = ?, external_plan_name = ?, plan_synced_at = NOW()
             WHERE LOWER(TRIM(external_plan_name)) = ?`, [parsedLimit.limit, parsedLimit.limit, nextPlanName, nextPlanName.toLowerCase()]);
                    updatedUsersCount = Number(resAll?.affectedRows || 1);
                }
            }
            else {
                await db.execute("UPDATE users SET flipbooks_limit = ?, max_flipbooks = ?, external_plan_name = ?, plan_synced_at = NOW() WHERE id = ?", [parsedLimit.limit, parsedLimit.limit, nextPlanName, userId]);
            }
            await createAdminNotification(db, {
                type: "info",
                title: "User flipbook limit updated",
                message: applyToAllOnPlan && updatedUsersCount > 1
                    ? `${actorUser.email} updated flipbook limit to ${parsedLimit.limit === null ? "Unlimited" : parsedLimit.limit} for ${updatedUsersCount} users on "${nextPlanName || targetUser.external_plan_id}".`
                    : `${actorUser.email} updated flipbook limit for ${targetUser.email} to ${parsedLimit.limit === null ? "Unlimited" : parsedLimit.limit}.`,
                entityType: "user",
                entityId: targetUser.id,
                actorUserId: actorUser.id
            });
            res.json({
                success: true,
                id: targetUser.id,
                updatedUsersCount,
                flipbooksLimit: parsedLimit.limit,
                maxFlipbooks: parsedLimit.limit,
                planName: nextPlanName
            });
        }
        catch (err) {
            console.error(`POST /api/admin/users/${req.params.id}/plan - Error:`, err);
            res.status(500).json({ error: "Failed to update user plan limit" });
        }
    });
    // Dedicated sync endpoint for email and profile changes from app.seamlessqrcode.com
    app.post(["/admin-api/sso/sync-user", "/admin-api/users/update-email", "/api/external/user-sync"], async (req, res) => {
        if (!fs.existsSync(CONFIG_PATH)) {
            return res.status(400).json({ error: "App not configured" });
        }
        const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
        const authHeader = req.header("Authorization");
        const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : (req.header("x-app-api-key") || null);
        if (!token || token !== config.appApiKey) {
            return res.status(401).json({ error: "Unauthorized: Invalid API key" });
        }
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const newEmail = normalizeOptionalString(req.body?.new_email ?? req.body?.newEmail ?? req.body?.email)?.toLowerCase().trim();
        const oldEmail = normalizeOptionalString(req.body?.old_email ?? req.body?.oldEmail)?.toLowerCase().trim();
        const externalUserId = normalizeOptionalString(req.body?.user_id ?? req.body?.userId ?? req.body?.id ?? req.body?.external_id ?? req.body?.external_user_id);
        const name = normalizeOptionalString(req.body?.name);
        if (!newEmail && !oldEmail && !externalUserId) {
            return res.status(400).json({ error: "Missing user identifiers (new_email, old_email, or user_id required)" });
        }
        try {
            let targetUser = null;
            // 1. Find by external_user_id (Seamless QR Code ID)
            if (externalUserId) {
                const [rows] = await db.execute(`SELECT id, email, name, role, auth_source, external_user_id, external_plan_id, external_plan_name,
                  flipbooks_limit, max_flipbooks, edit_pdf_directly, flipbook_entitlements_json
           FROM users WHERE external_user_id = ?`, [externalUserId]);
                targetUser = rows[0];
            }
            // 2. Find by old_email
            if (!targetUser && oldEmail) {
                const [rows] = await db.execute(`SELECT id, email, name, role, auth_source, external_user_id, external_plan_id, external_plan_name,
                  flipbooks_limit, max_flipbooks, edit_pdf_directly, flipbook_entitlements_json
           FROM users WHERE LOWER(TRIM(email)) = ?`, [oldEmail]);
                targetUser = rows[0];
            }
            // 3. Find by new_email
            if (!targetUser && newEmail) {
                const [rows] = await db.execute(`SELECT id, email, name, role, auth_source, external_user_id, external_plan_id, external_plan_name,
                  flipbooks_limit, max_flipbooks, edit_pdf_directly, flipbook_entitlements_json
           FROM users WHERE LOWER(TRIM(email)) = ?`, [newEmail]);
                targetUser = rows[0];
            }
            if (!targetUser) {
                return res.status(404).json({ error: "User not found to synchronize" });
            }
            const updates = [];
            const params = [];
            let emailChanged = false;
            let planChanged = false;
            const previousEmail = targetUser.email;
            if (newEmail && newEmail !== targetUser.email.toLowerCase().trim()) {
                const [conflict] = await db.execute("SELECT id FROM users WHERE LOWER(TRIM(email)) = ? AND id <> ?", [newEmail, targetUser.id]);
                if (conflict && conflict.length > 0) {
                    return res.status(409).json({ error: `Email ${newEmail} is already assigned to another account in flipbook` });
                }
                updates.push("email = ?");
                params.push(newEmail);
                emailChanged = true;
            }
            if (name && name !== targetUser.name) {
                updates.push("name = ?");
                params.push(name);
            }
            if (externalUserId && targetUser.external_user_id !== externalUserId) {
                updates.push("external_user_id = ?");
                params.push(externalUserId);
            }
            let syncedPlanId = targetUser.external_plan_id || null;
            let syncedPlanName = targetUser.external_plan_name || null;
            let syncedFlipbooksLimit = userFlipbooksLimit(targetUser);
            let syncedEditPdfDirectly = Boolean(targetUser.edit_pdf_directly);
            if (hasPlanPayload(req.body)) {
                const extracted = extractSsoPlan(req.body);
                const nextPlanId = extracted.planId ?? syncedPlanId;
                const nextPlanName = extracted.planName ?? syncedPlanName;
                const nextLimit = extracted.hasExplicitLimit || extracted.planName
                    ? extracted.flipbooksLimit
                    : syncedFlipbooksLimit;
                const hasEditFlag = req.body?.edit_pdf_directly !== undefined ||
                    req.body?.editPdfDirectly !== undefined ||
                    req.body?.flipbook_entitlements !== undefined ||
                    req.body?.flipbookEntitlements !== undefined ||
                    req.body?.plan?.settings?.edit_pdf_directly !== undefined;
                const nextEditPdfDirectly = hasEditFlag ? extracted.editPdfDirectly : syncedEditPdfDirectly;
                const nextEntitlementsJson = extracted.entitlementsJson ?? targetUser.flipbook_entitlements_json ?? null;
                if (targetUser.auth_source !== "seamlessqrcode" ||
                    (targetUser.external_plan_id || null) !== nextPlanId ||
                    (targetUser.external_plan_name || null) !== nextPlanName ||
                    userFlipbooksLimit(targetUser) !== nextLimit ||
                    Boolean(targetUser.edit_pdf_directly) !== nextEditPdfDirectly ||
                    (targetUser.flipbook_entitlements_json || null) !== nextEntitlementsJson) {
                    updates.push("auth_source = ?", "external_plan_id = ?", "external_plan_name = ?", "flipbooks_limit = ?", "max_flipbooks = ?", "edit_pdf_directly = ?", "flipbook_entitlements_json = ?");
                    params.push("seamlessqrcode", nextPlanId, nextPlanName, nextLimit, nextLimit, nextEditPdfDirectly ? 1 : 0, nextEntitlementsJson);
                    planChanged = true;
                }
                syncedPlanId = nextPlanId;
                syncedPlanName = nextPlanName;
                syncedFlipbooksLimit = nextLimit;
                syncedEditPdfDirectly = nextEditPdfDirectly;
            }
            if (updates.length > 0) {
                updates.push("plan_synced_at = NOW()");
                params.push(targetUser.id);
                await db.execute(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`, params);
                if (emailChanged) {
                    await createAdminNotification(db, {
                        type: "info",
                        title: "User email updated",
                        message: `User email was updated from ${previousEmail} to ${newEmail} via Seamless QR Code sync.`,
                        entityType: "user",
                        entityId: targetUser.id
                    });
                    console.log(`[Sync] Updated email for user #${targetUser.id}: ${previousEmail} -> ${newEmail}`);
                }
                if (planChanged) {
                    console.log(`[Sync] Updated plan for user #${targetUser.id}: plan=${syncedPlanName || syncedPlanId || "custom"}, flipbooks_limit=${syncedFlipbooksLimit === null ? "unlimited" : syncedFlipbooksLimit}`);
                }
            }
            res.json({
                success: true,
                message: "User synchronized successfully",
                user: {
                    id: targetUser.id,
                    email: newEmail || targetUser.email,
                    previousEmail: emailChanged ? previousEmail : undefined,
                    externalUserId: externalUserId || targetUser.external_user_id,
                    planId: syncedPlanId,
                    planName: syncedPlanName,
                    flipbooksLimit: syncedFlipbooksLimit,
                    maxFlipbooks: syncedFlipbooksLimit,
                    editPdfDirectly: syncedEditPdfDirectly
                }
            });
        }
        catch (err) {
            console.error("[Sync] User email sync error:", err);
            res.status(500).json({ error: "Failed to sync user: " + err.message });
        }
    });
    // Bulk plan limit sync endpoint when a plan's flipbook allowance changes in app.seamlessqrcode.com
    app.post(["/admin-api/sso/sync-plan", "/api/external/plan-sync"], async (req, res) => {
        if (!fs.existsSync(CONFIG_PATH)) {
            return res.status(400).json({ error: "App not configured" });
        }
        const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
        const authHeader = req.header("Authorization");
        const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : (req.header("x-app-api-key") || null);
        if (!token || token !== config.appApiKey) {
            return res.status(401).json({ error: "Unauthorized: Invalid API key" });
        }
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const extracted = extractSsoPlan(req.body);
        if (!extracted.planId && !extracted.planName) {
            return res.status(400).json({ error: "planId or planName is required" });
        }
        try {
            const updates = [
                "flipbooks_limit = ?",
                "max_flipbooks = ?",
                "plan_synced_at = NOW()"
            ];
            const updateParams = [extracted.flipbooksLimit, extracted.flipbooksLimit];
            if (extracted.planName) {
                updates.push("external_plan_name = ?");
                updateParams.push(extracted.planName);
            }
            if (req.body?.edit_pdf_directly !== undefined ||
                req.body?.editPdfDirectly !== undefined ||
                req.body?.flipbook_entitlements !== undefined ||
                req.body?.flipbookEntitlements !== undefined) {
                updates.push("edit_pdf_directly = ?");
                updateParams.push(extracted.editPdfDirectly ? 1 : 0);
            }
            if (extracted.entitlementsJson) {
                updates.push("flipbook_entitlements_json = ?");
                updateParams.push(extracted.entitlementsJson);
            }
            let whereClause = "";
            let whereParams = [];
            if (extracted.planId && extracted.planName) {
                whereClause = "WHERE external_plan_id = ? OR LOWER(TRIM(external_plan_name)) = ?";
                whereParams = [extracted.planId, extracted.planName.toLowerCase()];
            }
            else if (extracted.planId) {
                whereClause = "WHERE external_plan_id = ?";
                whereParams = [extracted.planId];
            }
            else {
                whereClause = "WHERE LOWER(TRIM(external_plan_name)) = ?";
                whereParams = [extracted.planName.toLowerCase()];
            }
            const [result] = await db.execute(`UPDATE users SET ${updates.join(", ")} ${whereClause}`, [...updateParams, ...whereParams]);
            res.json({
                success: true,
                updatedUsers: Number(result?.affectedRows || 0),
                planId: extracted.planId,
                planName: extracted.planName,
                flipbooksLimit: extracted.flipbooksLimit,
                maxFlipbooks: extracted.flipbooksLimit
            });
        }
        catch (err) {
            console.error("[Sync] Plan sync error:", err);
            res.status(500).json({ error: "Failed to sync plan: " + err.message });
        }
    });
    const hasValidAdminApiKey = (req, config) => {
        const apiKey = req.header("x-app-api-key");
        return Boolean(config?.appApiKey && apiKey && apiKey === config.appApiKey);
    };
    const isAuthorizedAdminOverride = async (req, db, config) => {
        if (!hasValidAdminApiKey(req, config))
            return false;
        const actorUserId = req.body?.actorUserId;
        if (actorUserId !== undefined && actorUserId !== null && actorUserId !== "") {
            const actorUser = await getActorUser(db, actorUserId);
            return Boolean(actorUser && isAdminRole(actorUser.role) && !actorUser.suspended_at);
        }
        return true;
    };
    app.post("/api/admin/impersonate", requireAdminApiKey, async (req, res) => {
        const { userId, actorUserId } = req.body;
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            let actingAdminId = null;
            if (actorUserId !== undefined && actorUserId !== null && actorUserId !== "") {
                const actorUser = await getActorUser(db, actorUserId);
                if (!actorUser || !isAdminRole(actorUser.role) || actorUser.suspended_at) {
                    return res.status(403).json({ error: "Only active admins can impersonate users" });
                }
                actingAdminId = actorUser.id;
            }
            const [rows] = await db.execute("SELECT * FROM users WHERE id = ?", [userId]);
            const user = rows[0];
            if (user) {
                if (user.suspended_at) {
                    return res.status(403).json({ error: "Cannot impersonate a suspended user" });
                }
                res.json({
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    role: user.role,
                    authSource: user.auth_source || null,
                    impersonated: true,
                    impersonatedByAdminId: actingAdminId,
                    planId: user.external_plan_id || null,
                    planName: user.external_plan_name || null,
                    maxFlipbooks: userFlipbooksLimit(user),
                    flipbooksLimit: userFlipbooksLimit(user),
                    editPdfDirectly: true
                });
            }
            else {
                res.status(404).json({ error: "User not found" });
            }
        }
        catch (err) {
            res.status(500).json({ error: "Impersonation failed" });
        }
    });
    // Flipbook Routes
    app.get("/api/storage/:id/versions/:versionId/:page", async (req, res) => {
        if (!fs.existsSync(CONFIG_PATH))
            return res.status(404).json({ error: "Not configured" });
        const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const { id, versionId, page } = req.params;
        const parsedVersionId = Number(versionId);
        if (!Number.isInteger(parsedVersionId) || parsedVersionId <= 0) {
            return res.status(400).send("Invalid version id");
        }
        try {
            const [rows] = await db.execute("SELECT storage_subpath FROM flipbook_versions WHERE id = ? AND flipbook_id = ? LIMIT 1", [parsedVersionId, id]);
            const versionRow = rows?.[0];
            if (!versionRow)
                return res.status(404).send("Version not found");
            const bookDir = path.join(config.storagePath, id);
            const versionDir = resolveVersionDirectory(bookDir, versionRow.storage_subpath);
            if (!versionDir)
                return res.status(404).send("Version directory not found");
            const filePath = pickStoredPageFile(versionDir, page, req.query.w);
            if (filePath) {
                res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
                res.setHeader("Vary", "Accept");
                res.sendFile(filePath);
            }
            else {
                res.status(404).send("Version page not found");
            }
        }
        catch (err) {
            res.status(500).send("Failed to load version page");
        }
    });
    app.get("/api/storage/:id/:page", async (req, res) => {
        if (!fs.existsSync(CONFIG_PATH))
            return res.status(404).json({ error: "Not configured" });
        const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
        const { id, page } = req.params;
        const bookDir = path.join(config.storagePath, id);
        const filePath = pickStoredPageFile(bookDir, page, req.query.w);
        if (filePath) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
            res.setHeader("Vary", "Accept");
            res.sendFile(filePath);
        }
        else {
            res.status(404).send("Page not found");
        }
    });
    app.post("/api/flipbooks", async (req, res) => {
        const { userId, name, pages, settings, overlays, texts, ocr, textEdits } = req.body;
        const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        if (!userId) {
            return res.status(400).json({ error: "User ID is required" });
        }
        const uId = parseInt(userId.toString());
        const id = Math.random().toString(36).substring(2, 15);
        const startTime = Date.now();
        try {
            const [userRows] = await db.execute("SELECT id, email, role, auth_source, external_plan_name, COALESCE(flipbooks_limit, max_flipbooks) AS flipbooks_limit, max_flipbooks, edit_pdf_directly FROM users WHERE id = ?", [uId]);
            const owner = userRows[0];
            if (!owner) {
                return res.status(404).json({ error: "User not found" });
            }
            const adminOverride = await isAuthorizedAdminOverride(req, db, config);
            const canEditDirectly = Boolean(owner.edit_pdf_directly) || isAdminRole(owner.role) || adminOverride;
            if (Array.isArray(textEdits) && textEdits.length > 0 && !canEditDirectly) {
                return res.status(403).json({
                    error: `Your ${owner.external_plan_name || "current"} plan does not include Edit PDF directly. Upgrade in Seamless QR Code to use direct PDF editing.`,
                    code: "EDIT_PDF_DIRECTLY_DISABLED",
                    planName: owner.external_plan_name || null,
                    editPdfDirectly: false,
                    authSource: owner.auth_source || null
                });
            }
            const maxFlipbooks = userFlipbooksLimit(owner);
            if (maxFlipbooks !== null) {
                const [countRows] = await db.execute("SELECT COUNT(*) AS count FROM flipbooks WHERE user_id = ?", [uId]);
                const currentCount = Number(countRows?.[0]?.count || 0);
                if (currentCount >= maxFlipbooks) {
                    return res.status(403).json({
                        error: `Your ${owner.external_plan_name || "current"} plan allows up to ${maxFlipbooks} flipbook${maxFlipbooks === 1 ? "" : "s"}. Upgrade in Seamless QR Code to create more flipbooks.`,
                        code: "PLAN_LIMIT_REACHED",
                        currentFlipbooks: currentCount,
                        maxFlipbooks,
                        flipbooksLimit: maxFlipbooks,
                        planName: owner.external_plan_name || null,
                        authSource: owner.auth_source || null
                    });
                }
            }
            // Create flipbook directory
            const bookDir = path.join(config.storagePath, id);
            if (!fs.existsSync(bookDir)) {
                fs.mkdirSync(bookDir, { recursive: true });
            }
            const pageData = await writeOptimizedPageSet(bookDir, pages);
            const pagesJson = JSON.stringify(pageData);
            const settingsJson = JSON.stringify(settings || {});
            const overlaysJson = JSON.stringify(overlays || []);
            const textsJson = JSON.stringify(texts || []);
            const ocrJson = JSON.stringify(ocr || []);
            const textEditsJson = JSON.stringify(textEdits || []);
            await db.execute("INSERT INTO flipbooks (id, user_id, name, pages_json, settings_json, overlays_json, texts_json, ocr_json, text_edits_json, content_updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())", [id, uId, name, pagesJson, settingsJson, overlaysJson, textsJson, ocrJson, textEditsJson]);
            await recordTextEditSession(db, id, uId, textEdits || []);
            const duration = Date.now() - startTime;
            console.log(`POST /api/flipbooks - Save successful in ${duration}ms`);
            // --- REVERSE SYNC (ChatGPT Suggestion #8) ---
            // Automatically notify Seamless Qr Code to add a block/link
            const flipbookUrl = `${req.protocol}://${req.get('host')}/view/${id}`;
            if (config.ssoEnabled && config.biolinksUrl && config.biolinksApiKey) {
                try {
                    // We notify the main SaaS about the new flipbook
                    await fetch(`${config.biolinksUrl}/api/external/sync-block`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${config.biolinksApiKey}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                            user_id: uId,
                            type: 'flipbook',
                            title: name,
                            url: flipbookUrl,
                            flipbook_id: id
                        })
                    });
                    console.log(`[Sync] Successfully notified Seamless Qr Code about flipbook ${id}`);
                }
                catch (syncErr) {
                    console.error("[Sync] Failed to notify Seamless Qr Code:", syncErr);
                }
            }
            res.json({ id, name });
        }
        catch (err) {
            console.error(`POST /api/flipbooks - Save failed:`, err);
            res.status(500).json({ error: "Failed to save flipbook" });
        }
    });
    app.get("/api/flipbooks", async (req, res) => {
        const userId = req.query.userId;
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        if (!userId) {
            return res.status(400).json({ error: "User ID is required" });
        }
        try {
            const uId = parseInt(userId.toString());
            const [flipbooks] = await db.execute(`SELECT
          f.id,
          f.name,
          f.created_at,
          COALESCE(f.content_updated_at, f.created_at) AS updated_at,
          f.view_count,
          f.total_view_time,
          f.total_pages_viewed,
          f.completed_count,
          COALESCE(f.replacement_count, 0) AS replacement_count,
          (SELECT COUNT(*) FROM flipbook_versions v WHERE v.flipbook_id = f.id) AS version_count,
          u.name AS owner_name,
          u.email AS owner_email
        FROM flipbooks f
        LEFT JOIN users u ON f.user_id = u.id
        WHERE f.user_id = ?
        ORDER BY COALESCE(f.content_updated_at, f.created_at) DESC`, [uId]);
            res.json(flipbooks.map((flipbook) => {
                const versionToken = getCacheVersionToken(flipbook.updated_at);
                return {
                    ...flipbook,
                    thumbnailUrl: `/api/storage/${flipbook.id}/0?w=360${versionToken ? `&v=${versionToken}` : ""}`
                };
            }));
        }
        catch (err) {
            console.error(`GET /api/flipbooks - Error:`, err);
            res.status(500).json({ error: "Failed to fetch flipbooks" });
        }
    });
    app.get("/api/flipbooks/:id/download", async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const [rows] = await db.execute("SELECT id, name, pages_json, text_edits_json FROM flipbooks WHERE id = ?", [req.params.id]);
            const flipbook = rows[0];
            if (!flipbook)
                return res.status(404).json({ error: "Flipbook not found" });
            const config = fs.existsSync(CONFIG_PATH) ? JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8")) : null;
            if (!config?.storagePath)
                return res.status(500).json({ error: "Storage is not configured" });
            const bookDir = path.join(config.storagePath, req.params.id);
            const pages = JSON.parse(flipbook.pages_json || "[]");
            const textEdits = flipbook.text_edits_json ? JSON.parse(flipbook.text_edits_json) : [];
            const pdf = await createDownloadPdf(bookDir, pages, flipbook.name || "Flipbook", textEdits);
            const filename = sanitizeDownloadFilename(flipbook.name);
            res.setHeader("Content-Type", "application/pdf");
            res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
            res.setHeader("Cache-Control", "no-store");
            res.send(pdf);
        }
        catch (err) {
            console.error(`GET /api/flipbooks/${req.params.id}/download - Error:`, err);
            res.status(500).json({ error: "Failed to download PDF" });
        }
    });
    app.get("/api/flipbooks/:id", async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const [rows] = await db.execute("SELECT * FROM flipbooks WHERE id = ?", [req.params.id]);
            const flipbook = rows[0];
            if (flipbook) {
                const config = fs.existsSync(CONFIG_PATH) ? JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8")) : null;
                let pagesMetadata = JSON.parse(flipbook.pages_json);
                if (config?.storagePath) {
                    const bookDir = path.join(config.storagePath, req.params.id);
                    scheduleStoredPageBackfill(req.params.id, bookDir, pagesMetadata, db);
                }
                const versionToken = getCacheVersionToken(flipbook.content_updated_at || flipbook.updated_at || flipbook.created_at);
                const versionSuffix = versionToken ? `&v=${versionToken}` : "";
                const pages = pagesMetadata.map((p, index) => {
                    const variants = Array.isArray(p.variants) ? p.variants : [];
                    const srcSet = variants
                        .filter((variant) => variant?.width)
                        .sort((a, b) => Number(a.width) - Number(b.width))
                        .map((variant) => `/api/storage/${req.params.id}/${index}?w=${variant.width}${versionSuffix} ${variant.width}w`)
                        .join(", ");
                    const fallbackWidth = variants[variants.length - 1]?.width || p.width || 1440;
                    return {
                        dataUrl: `/api/storage/${req.params.id}/${index}?w=${fallbackWidth}${versionSuffix}`,
                        srcSet,
                        sizes: "(max-width: 768px) 96vw, (max-width: 1280px) 90vw, 1200px",
                        width: p.width || null,
                        height: p.height || null
                    };
                });
                const settings = flipbook.settings_json ? JSON.parse(flipbook.settings_json) : {};
                const overlays = flipbook.overlays_json ? JSON.parse(flipbook.overlays_json) : [];
                const texts = flipbook.texts_json ? JSON.parse(flipbook.texts_json) : [];
                const ocr = flipbook.ocr_json ? JSON.parse(flipbook.ocr_json) : [];
                const textEdits = flipbook.text_edits_json ? JSON.parse(flipbook.text_edits_json) : [];
                res.json({
                    ...flipbook,
                    pages: pages,
                    settings,
                    overlays,
                    texts,
                    ocr,
                    textEdits
                });
            }
            else {
                res.status(404).json({ error: "Flipbook not found" });
            }
        }
        catch (err) {
            console.error(`GET /api/flipbooks/${req.params.id} - Error:`, err);
            res.status(500).json({ error: "Failed to fetch flipbook details" });
        }
    });
    app.post("/api/flipbooks/:id/analytics", async (req, res) => {
        const { durationMs, pagesViewed, completed, countView, sessionDurationMs, sessionPagesViewed } = req.body;
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const duration = Number(durationMs) || 0;
            const pages = Number(pagesViewed) || 0;
            const shouldCountView = countView !== false;
            const viewInc = shouldCountView ? 1 : 0;
            const completedCount = shouldCountView && completed ? 1 : 0;
            await db.execute("UPDATE flipbooks SET view_count = COALESCE(view_count, 0) + ?, total_view_time = COALESCE(total_view_time, 0) + ?, total_pages_viewed = COALESCE(total_pages_viewed, 0) + ?, completed_count = COALESCE(completed_count, 0) + ?, updated_at = updated_at WHERE id = ?", [viewInc, duration, pages, completedCount, req.params.id]);
            if (shouldCountView) {
                const eventDuration = Math.max(0, Number(sessionDurationMs) || duration);
                const eventPagesViewed = Math.max(0, Number(sessionPagesViewed) || pages);
                await db.execute("INSERT INTO flipbook_view_events (flipbook_id, duration_ms, pages_viewed, completed) VALUES (?, ?, ?, ?)", [req.params.id, eventDuration, eventPagesViewed, completed ? 1 : 0]);
            }
            res.json({ success: true });
        }
        catch (err) {
            console.error(`POST /api/flipbooks/${req.params.id}/analytics - Error:`, err);
            res.status(500).json({ error: "Failed to update analytics" });
        }
    });
    app.post("/api/flipbooks/:id/presence", (req, res) => {
        const { viewerId } = req.body || {};
        if (!viewerId) {
            return res.status(400).json({ error: "viewerId is required" });
        }
        const count = touchPresence(req.params.id, String(viewerId));
        res.json({ count, windowSeconds: VIEWER_PRESENCE_WINDOW_SECONDS });
    });
    app.get("/api/flipbooks/:id/presence", (req, res) => {
        const windowSeconds = clampPresenceWindowSeconds(req.query.window, VIEWER_PRESENCE_WINDOW_SECONDS);
        const count = prunePresence(req.params.id, windowSeconds * 1000);
        res.json({ count, windowSeconds });
    });
    app.get("/api/flipbooks/:id/analytics", async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const [rows] = await db.execute("SELECT view_count, total_view_time, total_pages_viewed, completed_count FROM flipbooks WHERE id = ?", [req.params.id]);
            const stats = rows[0];
            if (!stats)
                return res.status(404).json({ error: "Flipbook not found" });
            const viewCount = stats.view_count || 0;
            const avgViewTimeMs = viewCount ? Math.round(stats.total_view_time / viewCount) : 0;
            const avgPagesViewed = viewCount ? Number((stats.total_pages_viewed / viewCount).toFixed(1)) : 0;
            const completionRate = viewCount ? Number(((stats.completed_count / viewCount) * 100).toFixed(1)) : 0;
            res.json({
                viewCount,
                avgViewTimeMs,
                avgPagesViewed,
                completionRate
            });
        }
        catch (err) {
            console.error(`GET /api/flipbooks/${req.params.id}/analytics - Error:`, err);
            res.status(500).json({ error: "Failed to fetch analytics" });
        }
    });
    // Public stats endpoint for 66biolinks integration
    app.get("/api/stats/flipbooks", async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            // Get flipbook count
            const [flipbookCount] = await db.execute("SELECT COUNT(*) as count FROM flipbooks");
            // Get total views
            const [viewsData] = await db.execute("SELECT SUM(view_count) as total_views FROM flipbooks");
            // Get total pages viewed
            const [pagesData] = await db.execute("SELECT SUM(total_pages_viewed) as total_pages FROM flipbooks");
            // Get recent flipbooks (last 7 days)
            const [recentData] = await db.execute("SELECT COUNT(*) as count FROM flipbooks WHERE created_at > DATE_SUB(NOW(), INTERVAL 7 DAY)");
            // Get total users
            const [usersData] = await db.execute("SELECT COUNT(*) as count FROM users");
            res.json({
                flipbooks: flipbookCount[0]?.count || 0,
                total_views: viewsData[0]?.total_views || 0,
                total_pages_viewed: pagesData[0]?.total_pages || 0,
                recent_flipbooks_7d: recentData[0]?.count || 0,
                total_users: usersData[0]?.count || 0,
                timestamp: new Date().toISOString()
            });
        }
        catch (err) {
            console.error(`GET /api/stats/flipbooks - Error:`, err);
            res.status(500).json({ error: "Failed to fetch statistics" });
        }
    });
    // Per-user flipbook count endpoint for 66biolinks
    app.get("/api/stats/user-flipbooks", async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const email = req.query.email;
            if (!email || typeof email !== "string") {
                return res.status(400).json({ error: "Email parameter is required" });
            }
            // Get user
            const [users] = await db.execute("SELECT id FROM users WHERE email = ?", [email]);
            if (!users[0]) {
                return res.status(404).json({ flipbooks: 0, message: "User not found" });
            }
            const userId = users[0].id;
            // Get flipbook count for this user
            const [flipbooks] = await db.execute("SELECT COUNT(*) as count FROM flipbooks WHERE user_id = ?", [userId]);
            // Get total views for this user's flipbooks
            const [viewsData] = await db.execute("SELECT SUM(view_count) as total_views FROM flipbooks WHERE user_id = ?", [userId]);
            // Get users's flipbooks list
            const [flipbooksList] = await db.execute("SELECT id, name, view_count, created_at FROM flipbooks WHERE user_id = ? ORDER BY updated_at DESC LIMIT 10", [userId]);
            res.json({
                email,
                user_id: userId,
                flipbooks: flipbooks[0]?.count || 0,
                total_views: viewsData[0]?.total_views || 0,
                recent_flipbooks: flipbooksList,
                timestamp: new Date().toISOString()
            });
        }
        catch (err) {
            console.error(`GET /api/stats/user-flipbooks - Error:`, err);
            res.status(500).json({ error: "Failed to fetch user statistics" });
        }
    });
    app.delete("/api/flipbooks/:id", async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
            const bookDir = path.join(config.storagePath, req.params.id);
            if (fs.existsSync(bookDir)) {
                fs.rmSync(bookDir, { recursive: true, force: true });
            }
            await db.execute("DELETE FROM flipbooks WHERE id = ?", [req.params.id]);
            res.json({ success: true });
        }
        catch (err) {
            console.error(`DELETE /api/flipbooks/${req.params.id} - Delete failed:`, err);
            res.status(500).json({ error: "Failed to delete flipbook" });
        }
    });
    app.patch("/api/flipbooks/:id", async (req, res) => {
        const { name } = req.body;
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            await db.execute("UPDATE flipbooks SET name = ?, content_updated_at = NOW() WHERE id = ?", [name, req.params.id]);
            res.json({ success: true });
        }
        catch (err) {
            console.error(`PATCH /api/flipbooks/${req.params.id} - Rename failed:`, err);
            res.status(500).json({ error: "Failed to rename flipbook" });
        }
    });
    app.get("/api/flipbooks/:id/versions", async (req, res) => {
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const [bookRows] = await db.execute(`SELECT f.id, f.user_id, f.name, COALESCE(f.replacement_count, 0) AS replacement_count,
                COALESCE(f.content_updated_at, f.created_at) AS updated_at, f.pages_json
         FROM flipbooks f
         WHERE f.id = ? LIMIT 1`, [req.params.id]);
            const book = bookRows?.[0];
            if (!book)
                return res.status(404).json({ error: "Flipbook not found" });
            const [versionRows] = await db.execute(`SELECT v.id, v.flipbook_id, v.version_number, v.name, v.page_count,
                v.change_note, v.created_by_user_id, v.created_at,
                u.email AS created_by_email, u.name AS created_by_name
         FROM flipbook_versions v
         LEFT JOIN users u ON u.id = v.created_by_user_id
         WHERE v.flipbook_id = ?
         ORDER BY v.version_number DESC`, [req.params.id]);
            const [accountStatsRows] = await db.execute(`SELECT COALESCE(SUM(replacement_count), 0) AS total_replacements
         FROM flipbooks
         WHERE user_id = ?`, [book.user_id]);
            const config = loadConfig() || {};
            const savings = getPrintSavingsSettings(config);
            const accountTotalReplacements = Number(accountStatsRows?.[0]?.total_replacements || 0);
            const estimatedCopiesAvoided = accountTotalReplacements * savings.copiesPerUpdate;
            const estimatedCostSaved = estimatedCopiesAvoided * savings.costPerCopy;
            let currentPageCount = 0;
            try {
                const parsed = JSON.parse(book.pages_json || "[]");
                currentPageCount = Array.isArray(parsed) ? parsed.length : 0;
            }
            catch {
                currentPageCount = 0;
            }
            const currentVersionToken = getCacheVersionToken(book.updated_at);
            res.json({
                flipbook: {
                    id: book.id,
                    name: book.name,
                    pageCount: currentPageCount,
                    replacementCount: Number(book.replacement_count || 0),
                    updatedAt: book.updated_at,
                    thumbnailUrl: `/api/storage/${book.id}/0?w=360${currentVersionToken ? `&v=${currentVersionToken}` : ""}`
                },
                savingsSummary: {
                    accountTotalReplacements,
                    estimatedCopiesAvoided,
                    estimatedCostSaved,
                    currency: savings.currency,
                    copiesPerUpdate: savings.copiesPerUpdate,
                    costPerCopy: savings.costPerCopy
                },
                versions: (versionRows || []).map((v) => ({
                    id: v.id,
                    versionNumber: v.version_number,
                    name: v.name,
                    pageCount: Number(v.page_count || 0),
                    changeNote: v.change_note || "Previous copy",
                    createdAt: v.created_at,
                    createdByEmail: v.created_by_email || null,
                    createdByName: v.created_by_name || null,
                    thumbnailUrl: `/api/storage/${book.id}/versions/${v.id}/0?w=360`
                }))
            });
        }
        catch (err) {
            console.error(`GET /api/flipbooks/${req.params.id}/versions - Error:`, err);
            res.status(500).json({ error: "Failed to load version history" });
        }
    });
    app.post("/api/flipbooks/:id/versions/:versionId/restore", async (req, res) => {
        const { userId } = req.body || {};
        const config = loadConfig();
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        if (!config?.storagePath)
            return res.status(500).json({ error: "Storage is not configured" });
        const parsedVersionId = Number(req.params.versionId);
        if (!Number.isInteger(parsedVersionId) || parsedVersionId <= 0) {
            return res.status(400).json({ error: "Invalid version ID" });
        }
        try {
            const [bookRows] = await db.execute(`SELECT f.* FROM flipbooks f WHERE f.id = ? LIMIT 1`, [req.params.id]);
            const existingFlipbook = bookRows?.[0];
            if (!existingFlipbook) {
                return res.status(404).json({ error: "Flipbook not found" });
            }
            const adminOverride = await isAuthorizedAdminOverride(req, db, config);
            const isOwner = Number.isInteger(Number(userId)) && Number(userId) === Number(existingFlipbook.user_id);
            if (!isOwner && !adminOverride) {
                return res.status(403).json({ error: "Only the flipbook owner or an active admin can restore a previous version" });
            }
            const [versionRows] = await db.execute("SELECT * FROM flipbook_versions WHERE id = ? AND flipbook_id = ? LIMIT 1", [parsedVersionId, req.params.id]);
            const targetVersion = versionRows?.[0];
            if (!targetVersion) {
                return res.status(404).json({ error: "Version not found" });
            }
            const bookDir = path.join(config.storagePath, req.params.id);
            const versionDir = resolveVersionDirectory(bookDir, targetVersion.storage_subpath);
            if (!versionDir || !fs.existsSync(versionDir)) {
                return res.status(404).json({ error: "Archived version files are missing on disk" });
            }
            const actorId = Number.isInteger(Number(req.body?.actorUserId)) && Number(req.body?.actorUserId) > 0
                ? Number(req.body.actorUserId)
                : (Number.isInteger(Number(userId)) && Number(userId) > 0 ? Number(userId) : Number(existingFlipbook.user_id) || null);
            // Save current live copy before restoring so user can always undo a restore
            const backupVersion = await archiveCurrentFlipbookVersion(db, config, existingFlipbook, {
                changeNote: `Auto-backup before restoring Version #${targetVersion.version_number}`,
                createdByUserId: actorId
            });
            const tempDir = `${bookDir}.restore-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            fs.mkdirSync(tempDir, { recursive: true });
            try {
                copyLiveDirectoryFiles(versionDir, tempDir);
                replaceDirectoryContents(tempDir, bookDir);
            }
            finally {
                fs.rmSync(tempDir, { recursive: true, force: true });
            }
            await db.execute(`UPDATE flipbooks
         SET name = ?, pages_json = ?, settings_json = ?, overlays_json = ?, texts_json = ?, ocr_json = ?, text_edits_json = ?, content_updated_at = NOW()
         WHERE id = ?`, [
                targetVersion.name || existingFlipbook.name,
                targetVersion.pages_json || existingFlipbook.pages_json,
                targetVersion.settings_json || "{}",
                targetVersion.overlays_json || "[]",
                targetVersion.texts_json || "[]",
                targetVersion.ocr_json || "[]",
                targetVersion.text_edits_json || "[]",
                req.params.id
            ]);
            res.json({
                success: true,
                restoredVersionNumber: targetVersion.version_number,
                backupVersionNumber: backupVersion?.versionNumber || null
            });
        }
        catch (err) {
            console.error(`POST /api/flipbooks/${req.params.id}/versions/${req.params.versionId}/restore - Error:`, err);
            res.status(500).json({ error: "Failed to restore version", detail: err?.message || "Unknown error" });
        }
    });
    app.delete("/api/flipbooks/:id/versions/:versionId", async (req, res) => {
        const config = loadConfig();
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        const parsedVersionId = Number(req.params.versionId);
        if (!Number.isInteger(parsedVersionId) || parsedVersionId <= 0) {
            return res.status(400).json({ error: "Invalid version ID" });
        }
        try {
            const [bookRows] = await db.execute("SELECT id, user_id FROM flipbooks WHERE id = ? LIMIT 1", [req.params.id]);
            const existingFlipbook = bookRows?.[0];
            if (!existingFlipbook)
                return res.status(404).json({ error: "Flipbook not found" });
            const userId = req.body?.userId ?? req.query?.userId;
            const adminOverride = await isAuthorizedAdminOverride(req, db, config);
            const isOwner = Number.isInteger(Number(userId)) && Number(userId) === Number(existingFlipbook.user_id);
            if (!isOwner && !adminOverride) {
                return res.status(403).json({ error: "Not authorized to delete this version" });
            }
            const [versionRows] = await db.execute("SELECT id, storage_subpath FROM flipbook_versions WHERE id = ? AND flipbook_id = ? LIMIT 1", [parsedVersionId, req.params.id]);
            const targetVersion = versionRows?.[0];
            if (!targetVersion)
                return res.status(404).json({ error: "Version not found" });
            if (config?.storagePath) {
                const bookDir = path.join(config.storagePath, req.params.id);
                const versionDir = resolveVersionDirectory(bookDir, targetVersion.storage_subpath);
                if (versionDir && fs.existsSync(versionDir)) {
                    fs.rmSync(versionDir, { recursive: true, force: true });
                }
            }
            await db.execute("DELETE FROM flipbook_versions WHERE id = ?", [parsedVersionId]);
            res.json({ success: true });
        }
        catch (err) {
            console.error(`DELETE /api/flipbooks/${req.params.id}/versions/${req.params.versionId} - Error:`, err);
            res.status(500).json({ error: "Failed to delete archived version" });
        }
    });
    app.put("/api/flipbooks/:id", async (req, res) => {
        const { userId, name, pages, settings, overlays, texts, ocr, textEdits } = req.body;
        const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
        const db = await getPool();
        if (!db)
            return res.status(500).json({ error: "Database not connected" });
        try {
            const [existingRows] = await db.execute(`SELECT f.id, f.user_id, f.name, f.pages_json, f.settings_json, f.overlays_json,
                f.texts_json, f.ocr_json, f.text_edits_json, COALESCE(f.replacement_count, 0) AS replacement_count,
                u.role AS owner_role, u.email AS owner_email, u.name AS owner_name,
                u.auth_source, u.external_plan_name,
                COALESCE(u.flipbooks_limit, u.max_flipbooks) AS flipbooks_limit,
                u.edit_pdf_directly
         FROM flipbooks f
         LEFT JOIN users u ON u.id = f.user_id
         WHERE f.id = ?`, [req.params.id]);
            const existingFlipbook = existingRows[0];
            if (!existingFlipbook) {
                return res.status(404).json({ error: "Flipbook not found" });
            }
            const adminOverride = await isAuthorizedAdminOverride(req, db, config);
            const canEditDirectly = Boolean(existingFlipbook.edit_pdf_directly) || isAdminRole(existingFlipbook.owner_role) || adminOverride;
            if (!canEditDirectly) {
                return res.status(403).json({
                    error: `Your ${existingFlipbook.external_plan_name || "current"} plan does not include Edit PDF directly. Upgrade in Seamless QR Code to edit PDFs directly.`,
                    code: "EDIT_PDF_DIRECTLY_DISABLED",
                    planName: existingFlipbook.external_plan_name || null,
                    editPdfDirectly: false,
                    authSource: existingFlipbook.auth_source || null
                });
            }
            const settingsJson = JSON.stringify(settings || {});
            const overlaysJson = JSON.stringify(overlays || []);
            const textsJson = JSON.stringify(texts || []);
            const ocrJson = JSON.stringify(ocr || []);
            const textEditsJson = JSON.stringify(textEdits || []);
            const textEditsChanged = haveTextEditsChanged(existingFlipbook.text_edits_json, textEdits || []);
            const textEditActorId = Number.isInteger(Number(userId)) && Number(userId) > 0
                ? Number(userId)
                : Number(existingFlipbook.user_id) || null;
            const versionCreatorId = Number.isInteger(Number(req.body?.actorUserId)) && Number(req.body?.actorUserId) > 0
                ? Number(req.body.actorUserId)
                : textEditActorId;
            const shouldUpdatePages = Array.isArray(pages) &&
                pages.length > 0 &&
                pages.every((page) => typeof page?.dataUrl === 'string' && page.dataUrl.startsWith('data:image/'));
            let archivedVersionNumber = null;
            // Update files if pages provided (PDF replacement)
            if (shouldUpdatePages) {
                const bookDir = path.join(config.storagePath, req.params.id);
                // Archive previous copy before replacing files so user can roll back anytime
                try {
                    const archived = await archiveCurrentFlipbookVersion(db, config, existingFlipbook, {
                        changeNote: "Previous copy before PDF replacement",
                        createdByUserId: versionCreatorId
                    });
                    archivedVersionNumber = archived?.versionNumber ?? null;
                }
                catch (archiveErr) {
                    console.warn(`[Versions] Failed to archive previous copy for ${req.params.id}:`, archiveErr);
                }
                const tempDir = `${bookDir}.tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
                fs.mkdirSync(tempDir, { recursive: true });
                let pageData = [];
                try {
                    pageData = await writeOptimizedPageSet(tempDir, pages);
                    replaceDirectoryContents(tempDir, bookDir);
                }
                finally {
                    fs.rmSync(tempDir, { recursive: true, force: true });
                }
                const pagesJson = JSON.stringify(pageData);
                await db.execute("UPDATE flipbooks SET name = ?, pages_json = ?, settings_json = ?, overlays_json = ?, texts_json = ?, ocr_json = ?, text_edits_json = ?, replacement_count = COALESCE(replacement_count, 0) + 1, content_updated_at = NOW() WHERE id = ?", [name, pagesJson, settingsJson, overlaysJson, textsJson, ocrJson, textEditsJson, req.params.id]);
                try {
                    await db.execute("INSERT INTO flipbook_replacement_events (flipbook_id) VALUES (?)", [req.params.id]);
                }
                catch (eventErr) {
                    console.warn(`[Replacement] Failed to record replacement event for ${req.params.id}:`, eventErr);
                }
                // Send replacement confirmation & printing savings analysis email asynchronously
                const protocol = req.headers["x-forwarded-proto"] || req.protocol || "https";
                const host = req.get("host") || "localhost:3000";
                const baseUrl = process.env.APP_URL?.trim() || `${protocol}://${host}`;
                void sendReplacementAnalysisEmail(db, config, {
                    flipbookId: req.params.id,
                    flipbookName: name || existingFlipbook.name || "Your Flipbook",
                    ownerId: Number(existingFlipbook.user_id),
                    ownerEmail: existingFlipbook.owner_email,
                    ownerName: existingFlipbook.owner_name,
                    newPageCount: pageData.length,
                    archivedVersionNumber,
                    baseUrl
                });
            }
            else {
                await db.execute("UPDATE flipbooks SET name = ?, settings_json = ?, overlays_json = ?, texts_json = ?, ocr_json = ?, text_edits_json = ?, content_updated_at = NOW() WHERE id = ?", [name, settingsJson, overlaysJson, textsJson, ocrJson, textEditsJson, req.params.id]);
            }
            if (textEditsChanged) {
                await recordTextEditSession(db, req.params.id, textEditActorId, textEdits || []);
            }
            res.json({ success: true, archivedVersionNumber });
        }
        catch (err) {
            console.error(`PUT /api/flipbooks/${req.params.id} - Update failed:`, err);
            const message = err instanceof Error ? err.message : "Unknown update error";
            res.status(500).json({ error: "Failed to update flipbook", detail: message });
        }
    });
    // Vite middleware for development
    const possibleDistPaths = [
        path.join(__dirname, "dist"),
        path.join(__dirname, "public"),
        path.join(process.cwd(), "dist"),
        path.join(process.cwd(), "public")
    ];
    let distPath = possibleDistPaths.find(p => fs.existsSync(p)) || possibleDistPaths[0];
    const isProduction = process.env.NODE_ENV === "production" || fs.existsSync(distPath);
    console.log(`[Startup] NODE_ENV: ${process.env.NODE_ENV}`);
    console.log(`[Startup] Working Dir: ${process.cwd()}`);
    console.log(`[Startup] __dirname: ${__dirname}`);
    console.log(`[Startup] Selected distPath: ${distPath}`);
    console.log(`[Startup] Dist folder exists: ${fs.existsSync(distPath)}`);
    if (!isProduction) {
        console.log("[Startup] Starting in Development mode...");
        const vite = await createViteServer({
            server: { middlewareMode: true },
            appType: "spa",
        });
        app.use(vite.middlewares);
    }
    else {
        console.log("[Startup] Starting in Production mode...");
        // Serve static files
        app.use(express.static(distPath));
        // Handle all other routes by serving index.html
        app.get("*", (req, res) => {
            const indexPath = path.join(distPath, "index.html");
            if (fs.existsSync(indexPath)) {
                res.sendFile(indexPath);
            }
            else {
                // If we get here, the server is ALIVE but the files are missing
                res.status(404).send(`
          <h1>Server is Running!</h1>
          <p>But I couldn't find your website files (index.html).</p>
          <p><b>I was looking here:</b> <code>${indexPath}</code></p>
          <hr>
          <p><b>Troubleshooting:</b></p>
          <ul>
            <li>Ensure you ran <code>npm run build</code> on your computer.</li>
            <li>Ensure the <code>dist</code> folder is uploaded inside your <code>flipbook_app</code> folder.</li>
            <li>Current Working Directory: <code>${process.cwd()}</code></li>
          </ul>
        `);
            }
        });
    }
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}
startServer();
