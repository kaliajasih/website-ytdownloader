/**
 * YT Downloader - Express Server
 * Pengembang Website: ByFthnXcode
 * Credit Scrape Asli: Daps / xyrcodex
 */

import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  extractVideoId,
  normalizeFormat,
  scrapeY2mateDirect,
  scrapeTubeapi,
  resolveDownloadUrl,
} from "./ytdownloaderscrape.js";
import axios from "axios";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Security and utility middleware
app.use(express.json({ limit: "64kb" }));

// Security HTTP headers
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' https://i.ytimg.com data:; media-src 'self' https: blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https:;"
  );
  next();
});

// Simple in-memory rate limiter per IP
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 20;
const ipRequestMap = new Map();

// Periodic cleanup of rate limit map every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [ip, data] of ipRequestMap.entries()) {
    if (now - data.startTime > RATE_LIMIT_WINDOW_MS * 5) {
      ipRequestMap.delete(ip);
    }
  }
}, 5 * 60 * 1000).unref();

function rateLimiter(req, res, next) {
  const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  let record = ipRequestMap.get(ip);

  if (!record || now - record.startTime > RATE_LIMIT_WINDOW_MS) {
    record = { startTime: now, count: 1 };
    ipRequestMap.set(ip, record);
    return next();
  }

  record.count++;
  if (record.count > MAX_REQUESTS_PER_WINDOW) {
    const retryAfter = Math.ceil((record.startTime + RATE_LIMIT_WINDOW_MS - now) / 1000);
    res.setHeader("Retry-After", String(retryAfter));
    return res.status(429).json({
      error: "Batas permintaan terlampaui. Silakan tunggu beberapa saat.",
      retryAfter,
    });
  }

  next();
}

// Serve static assets
app.use(express.static(path.join(__dirname, "public")));

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "ytdownloader",
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// Safe domain allowlist for download proxying
const ALLOWED_DOWNLOAD_DOMAINS = [
  /^vps-[a-f0-9]+\.[a-z0-9-]+\.shop$/,
  /^[a-zA-Z0-9-]+\.mnmn[a-z0-9.-]+\.shop$/,
  /^[a-zA-Z0-9.-]+\.etacloud\.org$/,
  /^[a-zA-Z0-9.-]+\.workers\.dev$/,
];

function isSafeDownloadUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();

    // Block private/local IP ranges and metadata services
    if (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1" ||
      hostname === "169.254.169.254" ||
      hostname.startsWith("10.") ||
      hostname.startsWith("192.168.") ||
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname)
    ) {
      return false;
    }

    return ALLOWED_DOWNLOAD_DOMAINS.some((pattern) => pattern.test(hostname));
  } catch {
    return false;
  }
}

// Convert video endpoint
app.post("/api/convert", rateLimiter, async (req, res) => {
  try {
    const { url, format: requestedFormat = "mp3", provider: requestedProvider = "auto" } = req.body;

    if (!url || typeof url !== "string") {
      return res.status(400).json({ error: "URL YouTube atau Video ID wajib diisi." });
    }

    const trimmedUrl = url.trim();
    if (trimmedUrl.length > 500) {
      return res.status(400).json({ error: "Input URL terlalu panjang." });
    }

    const videoId = extractVideoId(trimmedUrl);
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return res.status(400).json({
        error: "URL YouTube tidak valid. Masukkan tautan video atau 11 karakter ID video yang benar.",
      });
    }

    const format = normalizeFormat(requestedFormat);
    if (!format || (format !== "mp3" && format !== "mp4")) {
      return res.status(400).json({ error: "Format tidak didukung. Pilih mp3 atau mp4." });
    }

    const validProviders = ["auto", "y2mate", "tubeapi"];
    const provider = validProviders.includes(requestedProvider) ? requestedProvider : "auto";

    let providerResult;
    const attemptedProviders = [];

    if (provider === "y2mate") {
      providerResult = await scrapeY2mateDirect(videoId, format);
      attemptedProviders.push(providerResult.provider);
    } else if (provider === "tubeapi") {
      providerResult = await scrapeTubeapi(videoId, format);
      attemptedProviders.push(providerResult.provider);
    } else {
      // Auto: try y2mate direct/fallback first, then fallback to tubeapi
      try {
        providerResult = await scrapeY2mateDirect(videoId, format);
        attemptedProviders.push(providerResult.provider);
      } catch (err) {
        console.warn(`[server] y2mate gagal: ${err.message}. Mencoba fallback ke TubeAPI.`);
        providerResult = await scrapeTubeapi(videoId, format);
        attemptedProviders.push(providerResult.provider);
      }
    }

    const rawDownloadUrl = providerResult.downloadUrl || providerResult.downloadURL;
    if (!rawDownloadUrl) {
      return res.status(502).json({ error: "Gagal mendapatkan tautan unduh dari penyedia layanan." });
    }

    // Resolve download URL to root direct URL with metadata
    let resolved = null;
    try {
      resolved = await resolveDownloadUrl(rawDownloadUrl, {
        referer: providerResult.provider.startsWith("y2mate")
          ? "https://y2mate.gs/"
          : "https://tubeapi.org/",
      });
    } catch (resolveErr) {
      console.warn(`[server] Resolve URL gagal: ${resolveErr.message}`);
      resolved = {
        rootUrl: rawDownloadUrl,
        redirectChain: [],
        fileSize: 0,
        fileSizeHuman: "Tidak diketahui",
        mimeType: format === "mp3" ? "audio/mpeg" : "video/mp4",
        filename: `${providerResult.title || videoId}.${format}`,
        verified: false,
      };
    }

    // Sanitize title for safe client response
    const sanitizedTitle = (providerResult.title || `YouTube Video (${videoId})`)
      .replace(/[^\w\s\d.,!?-]/gi, " ")
      .trim();

    return res.json({
      success: true,
      videoId,
      title: sanitizedTitle,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      duration: providerResult.duration || 0,
      format,
      provider: providerResult.provider,
      attemptedProviders,
      directUrl: resolved?.rootUrl || rawDownloadUrl,
      resolved: {
        fileSize: resolved?.fileSize || 0,
        fileSizeHuman: resolved?.fileSizeHuman || "Tidak diketahui",
        mimeType: resolved?.mimeType || (format === "mp3" ? "audio/mpeg" : "video/mp4"),
        filename: resolved?.filename || `${sanitizedTitle}.${format}`,
        verified: Boolean(resolved?.verified),
      },
    });
  } catch (error) {
    console.error("[server] Konversi gagal:", error);
    return res.status(500).json({
      error: "Terjadi kendala saat memproses video. Silakan periksa URL dan coba beberapa saat lagi.",
    });
  }
});

// Safe streaming proxy download endpoint
app.get("/api/download-proxy", rateLimiter, async (req, res) => {
  const targetUrl = req.query.url;
  const rawFilename = req.query.name || "download";

  if (!targetUrl || typeof targetUrl !== "string") {
    return res.status(400).send("Parameter URL wajib disertakan.");
  }

  if (!isSafeDownloadUrl(targetUrl)) {
    return res.status(403).send("Akses ke domain unduhan tersebut tidak diizinkan.");
  }

  // Strict filename sanitization and extension check
  let safeFilename = String(rawFilename)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 150);

  if (!/\.(mp3|mp4|m4a|webm)$/i.test(safeFilename)) {
    safeFilename += ".bin";
  }

  try {
    const upstreamRes = await axios.get(targetUrl, {
      responseType: "stream",
      timeout: 45000,
      maxRedirects: 3,
      beforeRedirect: (options, responseDetails) => {
        const nextUrl = new URL(responseDetails.headers.location, targetUrl).toString();
        if (!isSafeDownloadUrl(nextUrl)) {
          throw new Error("Pengalihan ke domain tidak aman diblokir.");
        }
      },
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });

    const contentType = upstreamRes.headers["content-type"] || "application/octet-stream";
    const contentLength = upstreamRes.headers["content-length"];

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", `attachment; filename="${safeFilename}"`);
    if (contentLength) {
      res.setHeader("Content-Length", contentLength);
    }

    upstreamRes.data.pipe(res);
  } catch (err) {
    console.error("[server] Stream unduhan gagal:", err.message);
    if (!res.headersSent) {
      res.status(502).send("Gagal mengunduh berkas dari server asal.");
    }
  }
});

// Fallback 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Rute tidak ditemukan." });
});

app.listen(PORT, () => {
  console.log(`Server YT Downloader berjalan di http://localhost:${PORT}`);
});
