/**
 * Cloudflare Pages Function: POST /api/convert
 * Pengembang Website: ByFthnXcode
 * Credit Scrape Asli: Daps / xyrcodex
 */

import {
  extractVideoId,
  normalizeFormat,
  scrapeY2mate,
  scrapeTubeapi,
  resolveDownloadUrlWeb,
} from "../../lib/scraper-core.js";

export async function onRequestPost(context) {
  const { request } = context;

  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: "Format muatan JSON tidak valid." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const { url, format: requestedFormat = "mp3", provider: requestedProvider = "auto" } = body || {};

    if (!url || typeof url !== "string") {
      return new Response(JSON.stringify({ error: "URL YouTube atau Video ID wajib diisi." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const trimmedUrl = url.trim();
    if (trimmedUrl.length > 500) {
      return new Response(JSON.stringify({ error: "Input URL terlalu panjang." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const videoId = extractVideoId(trimmedUrl);
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return new Response(
        JSON.stringify({
          error: "URL YouTube tidak valid. Masukkan tautan video atau 11 karakter ID video yang benar.",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const format = normalizeFormat(requestedFormat);
    if (!format || (format !== "mp3" && format !== "mp4")) {
      return new Response(JSON.stringify({ error: "Format tidak didukung. Pilih mp3 atau mp4." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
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
      // Jalur otomatis: coba Y2Mate dulu, fallback ke TubeAPI jika gagal
      try {
        providerResult = await scrapeY2mate(videoId, format);
        attemptedProviders.push(providerResult.provider);
      } catch (err) {
        providerResult = await scrapeTubeapi(videoId, format);
        attemptedProviders.push(providerResult.provider);
      }
    }

    const rawDownloadUrl = providerResult.downloadUrl || providerResult.downloadURL;
    if (!rawDownloadUrl) {
      return new Response(
        JSON.stringify({ error: "Gagal mendapatkan tautan unduh dari penyedia layanan." }),
        {
          status: 502,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Resolusi tautan ke URL akar (root direct URL)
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

    const sanitizedTitle = (providerResult.title || `YouTube Video (${videoId})`)
      .replace(/[^\w\s\d.,!?-]/gi, " ")
      .trim();

    return new Response(
      JSON.stringify({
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
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: "Terjadi kendala saat memproses video. Silakan periksa URL dan coba beberapa saat lagi.",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
