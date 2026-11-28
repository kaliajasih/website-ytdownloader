/**
 * MediaDownloader - Express Server
 * Mendukung YouTube, TikTok, Instagram, dan Scribd PDF.
 *
 * Pengembang Website: ByFthnXcode
 * Credit Scrape YouTube: Daps / xyrcodex
 * Credit Scrape TikTok & Instagram: hostinger-bot/btch-downloader, TobyG74/tiktok-api-dl
 * Credit Scrape Scribd: ltdthanhdat/scribd-downloader, handikatriarlan/scribd-viewer
 */

import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import axios from "axios";
import {
  detectPlatform,
  isSafeDownloadUrl,
  extractVideoId,
  normalizeFormat,
  sanitizeTitle,
  scrapeY2mate,
  scrapeTubeapi,
  resolveDownloadUrlWeb,
  scrapeTikTok,
  scrapeInstagram,
  scrapeScribd,
} from "./lib/scraper-core.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "64kb" }));

// Header keamanan HTTP
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' https://i.ytimg.com https://*.tikwm.com https://*.tiktokcdn.com https://*.tiktokcdn-us.com https://*.cdninstagram.com https://*.fbcdn.net data:; media-src 'self' https: blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https:;"
  );
  next();
});

// Rate limiter berbasis IP di memori
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 20;
const ipRequestMap = new Map();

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

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "mediadownloader",
    supportedPlatforms: ["youtube", "tiktok", "instagram", "scribd"],
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.post("/api/convert", rateLimiter, async (req, res) => {
  try {
    const {
      url,
      platform: requestedPlatform = "auto",
      format: requestedFormat = "mp3",
      provider: requestedProvider = "auto",
    } = req.body || {};

    if (!url || typeof url !== "string") {
      return res.status(400).json({ error: "URL media wajib diisi." });
    }

    const trimmedUrl = url.trim();
    if (trimmedUrl.length > 500) {
      return res.status(400).json({ error: "Input URL terlalu panjang." });
    }

    const validPlatforms = ["auto", "youtube", "tiktok", "instagram", "scribd"];
    let platform = validPlatforms.includes(requestedPlatform) ? requestedPlatform : "auto";
    if (platform === "auto") {
      platform = detectPlatform(trimmedUrl);
    }

    if (!platform) {
      return res.status(400).json({
        error:
          "URL tidak dikenali. Masukkan tautan resmi YouTube, TikTok, Instagram, atau Scribd.",
      });
    }

    // 1. TikTok
    if (platform === "tiktok") {
      const fmt = requestedFormat === "mp3" ? "mp3" : "mp4";
      try {
        const result = await scrapeTikTok(trimmedUrl, fmt);
        return res.json(result);
      } catch (err) {
        const isValidation = String(err.message || "").includes("tidak valid");
        return res.status(isValidation ? 400 : 502).json({
          error: err.message || "Gagal memproses tautan TikTok.",
        });
      }
    }

    // 2. Instagram
    if (platform === "instagram") {
      try {
        const result = await scrapeInstagram(trimmedUrl);
        return res.json(result);
      } catch (err) {
        const isValidation = String(err.message || "").includes("tidak valid");
        return res.status(isValidation ? 400 : 502).json({
          error: err.message || "Gagal memproses tautan Instagram.",
        });
      }
    }

    // 3. Scribd (PDF / Word / TXT)
    if (platform === "scribd") {
      const fmt = ["pdf", "doc", "docx", "txt"].includes(String(requestedFormat).toLowerCase())
        ? String(requestedFormat).toLowerCase()
        : "pdf";
      try {
        const result = await scrapeScribd(trimmedUrl, fmt);
        return res.json(result);
      } catch (err) {
        const isValidation = String(err.message || "").includes("tidak valid");
        return res.status(isValidation ? 400 : 502).json({
          error: err.message || "Gagal memproses dokumen Scribd.",
        });
      }
    }

    // 4. YouTube
    const videoId = extractVideoId(trimmedUrl);
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return res.status(400).json({
        error:
          "URL YouTube tidak valid. Masukkan tautan video atau 11 karakter ID video yang benar.",
      });
    }

    const format = normalizeFormat(requestedFormat);
    if (!format || (format !== "mp3" && format !== "mp4")) {
      return res.status(400).json({ error: "Format YouTube tidak didukung. Pilih mp3 atau mp4." });
    }

    const validProviders = ["auto", "y2mate", "tubeapi"];
    const provider = validProviders.includes(requestedProvider) ? requestedProvider : "auto";

    let providerResult;
    const attemptedProviders = [];

    if (provider === "y2mate") {
      providerResult = await scrapeY2mate(videoId, format);
      attemptedProviders.push(providerResult.provider);
    } else if (provider === "tubeapi") {
      providerResult = await scrapeTubeapi(videoId, format);
      attemptedProviders.push(providerResult.provider);
    } else {
      try {
        providerResult = await scrapeY2mate(videoId, format);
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

    let resolved = null;
    try {
      resolved = await resolveDownloadUrlWeb(rawDownloadUrl, {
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

    const title = sanitizeTitle(providerResult.title, `YouTube Video (${videoId})`);

    return res.json({
      success: true,
      platform: "youtube",
      id: videoId,
      videoId,
      title,
      author: "YouTube",
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      duration: providerResult.duration || 0,
      format,
      provider: providerResult.provider,
      attemptedProviders,
      directUrl: resolved?.rootUrl || rawDownloadUrl,
      extraItems: [],
      resolved: {
        fileSize: resolved?.fileSize || 0,
        fileSizeHuman: resolved?.fileSizeHuman || "Tidak diketahui",
        mimeType: resolved?.mimeType || (format === "mp3" ? "audio/mpeg" : "video/mp4"),
        filename: resolved?.filename || `${title}.${format}`,
        verified: Boolean(resolved?.verified),
      },
    });
  } catch (error) {
    console.error("[server] Konversi gagal:", error);
    return res.status(500).json({
      error: "Terjadi kendala saat memproses permintaan. Silakan periksa URL dan coba beberapa saat lagi.",
    });
  }
});

// Streaming proxy unduhan aman (anti-SSRF + redirect guard)
app.get("/api/download-proxy", rateLimiter, async (req, res) => {
  const targetUrl = req.query.url;
  const rawFilename = req.query.name || "download";

  if (!targetUrl || typeof targetUrl !== "string") {
    return res.status(400).send("Parameter URL wajib disertakan.");
  }

  if (!isSafeDownloadUrl(targetUrl)) {
    return res.status(403).send("Akses ke domain unduhan tersebut tidak diizinkan.");
  }

  let safeFilename = String(rawFilename)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 150);

  if (!/\.(mp3|mp4|m4a|webm|jpg|jpeg|png|webp|pdf)$/i.test(safeFilename)) {
    safeFilename += ".bin";
  }

  const parsedHost = new URL(targetUrl).hostname.toLowerCase();
  const extraHeaders = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  };
  if (parsedHost.endsWith("docdownloader.com")) {
    extraHeaders.Referer = "https://docdownloader.com/";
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
      headers: extraHeaders,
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

app.use((req, res) => {
  res.status(404).json({ error: "Rute tidak ditemukan." });
});

app.listen(PORT, () => {
  console.log(`Server MediaDownloader berjalan di http://localhost:${PORT}`);
});
