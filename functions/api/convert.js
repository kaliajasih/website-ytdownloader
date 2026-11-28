/**
 * MediaDownloader - Cloudflare Pages Function: POST /api/convert
 * Mendukung YouTube, TikTok, Instagram, dan Scribd PDF.
 *
 * Pengembang Website: ByFthnXcode
 * Credit Scrape YouTube: Daps / xyrcodex
 * Credit Scrape TikTok & Instagram: hostinger-bot/btch-downloader, TobyG74/tiktok-api-dl
 * Credit Scrape Scribd: ltdthanhdat/scribd-downloader, handikatriarlan/scribd-viewer
 */

import {
  detectPlatform,
  extractVideoId,
  normalizeFormat,
  sanitizeTitle,
  scrapeY2mate,
  scrapeTubeapi,
  resolveDownloadUrlWeb,
  scrapeTikTok,
  scrapeInstagram,
  scrapeScribd,
} from "../../lib/scraper-core.js";

function jsonResp(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export async function onRequestPost(context) {
  const { request } = context;

  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResp({ error: "Format muatan JSON tidak valid." }, 400);
    }

    const {
      url,
      platform: requestedPlatform = "auto",
      format: requestedFormat = "mp3",
      provider: requestedProvider = "auto",
    } = body || {};

    if (!url || typeof url !== "string") {
      return jsonResp({ error: "URL media wajib diisi." }, 400);
    }

    const trimmedUrl = url.trim();
    if (trimmedUrl.length > 500) {
      return jsonResp({ error: "Input URL terlalu panjang." }, 400);
    }

    const validPlatforms = ["auto", "youtube", "tiktok", "instagram", "scribd"];
    let platform = validPlatforms.includes(requestedPlatform) ? requestedPlatform : "auto";
    if (platform === "auto") {
      platform = detectPlatform(trimmedUrl);
    }

    if (!platform) {
      return jsonResp(
        {
          error:
            "URL tidak dikenali. Masukkan tautan resmi YouTube, TikTok, Instagram, atau Scribd.",
        },
        400
      );
    }

    // 1. Jalur TikTok
    if (platform === "tiktok") {
      const fmt = requestedFormat === "mp3" ? "mp3" : "mp4";
      try {
        const result = await scrapeTikTok(trimmedUrl, fmt);
        return jsonResp(result, 200);
      } catch (err) {
        const isValidation = String(err.message || "").includes("tidak valid");
        return jsonResp({ error: err.message || "Gagal memproses tautan TikTok." }, isValidation ? 400 : 422);
      }
    }

    // 2. Jalur Instagram
    if (platform === "instagram") {
      try {
        const result = await scrapeInstagram(trimmedUrl);
        return jsonResp(result, 200);
      } catch (err) {
        const isValidation = String(err.message || "").includes("tidak valid");
        return jsonResp({ error: err.message || "Gagal memproses tautan Instagram." }, isValidation ? 400 : 422);
      }
    }

    // 3. Jalur Scribd (PDF / Word / TXT)
    if (platform === "scribd") {
      const fmt = ["pdf", "doc", "docx", "txt"].includes(String(requestedFormat).toLowerCase())
        ? String(requestedFormat).toLowerCase()
        : "pdf";
      try {
        const result = await scrapeScribd(trimmedUrl, fmt);
        return jsonResp(result, 200);
      } catch (err) {
        const isValidation = String(err.message || "").includes("tidak valid");
        return jsonResp({ error: err.message || "Gagal memproses dokumen Scribd." }, isValidation ? 400 : 422);
      }
    }

    // 4. Jalur YouTube
    const videoId = extractVideoId(trimmedUrl);
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return jsonResp(
        {
          error:
            "URL YouTube tidak valid. Masukkan tautan video atau 11 karakter ID video yang benar.",
        },
        400
      );
    }

    const format = normalizeFormat(requestedFormat);
    if (!format || (format !== "mp3" && format !== "mp4")) {
      return jsonResp({ error: "Format YouTube tidak didukung. Pilih mp3 atau mp4." }, 400);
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
      } catch {
        providerResult = await scrapeTubeapi(videoId, format);
        attemptedProviders.push(providerResult.provider);
      }
    }

    const rawDownloadUrl = providerResult.downloadUrl || providerResult.downloadURL;
    if (!rawDownloadUrl) {
      return jsonResp({ error: "Gagal mendapatkan tautan unduh dari penyedia layanan." }, 502);
    }

    let resolved = null;
    try {
      resolved = await resolveDownloadUrlWeb(rawDownloadUrl, {
        referer: providerResult.provider.startsWith("y2mate")
          ? "https://y2mate.gs/"
          : "https://tubeapi.org/",
      });
    } catch {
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

    return jsonResp({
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
  } catch {
    return jsonResp(
      {
        error: "Terjadi kendala saat memproses permintaan. Silakan periksa URL dan coba kembali.",
      },
      500
    );
  }
}
