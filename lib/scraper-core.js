/**
 * MediaDownloader - Scraper Core (Web Standard & Cloudflare Pages Functions Compatible)
 * Menggunakan Web Fetch API murni tanpa dependensi Node khusus.
 * Kompatibel dengan Cloudflare Workers, Pages Functions, dan Node.js 18+.
 *
 * Pengembang Website: ByFthnXcode
 * Credit Scrape YouTube: Daps / xyrcodex
 * Credit Scrape TikTok & Instagram: hostinger-bot/btch-downloader, TobyG74/tiktok-api-dl
 * Credit Scrape Scribd: ltdthanhdat/scribd-downloader, handikatriarlan/scribd-viewer, hvduong2k5/scribd-extension, slidesgrabber.com
 */

export const Y2MATE_HOME = "https://y2mate.gs";
export const Y2MATE_API_KEY = "y2mate_e71867d801cecbcb99e2dc040cc04cd29f1f47e02db58780712f017526a9795b";
export const Y2MATE_ENDPOINT = "etacloud.org";
export const Y2MATE_FALLBACK_WORKER = "https://fancy-sea-5d3d.holy-breeze-fec5.workers.dev";

export const TUBEAPI_HOME = "https://tubeapi.org";
export const TUBEAPI_API_KEY = "66d0abdc85f3b52ac9df11d95ebce90a";
export const TUBEAPI_INIT_WORKER = "https://royal-forest-deb8.holy-breeze-fec5.workers.dev";

export const BTCH_API_BASE = "https://backend1.tioo.eu.org";
export const TIKWM_API_BASE = "https://www.tikwm.com/api/";
export const DOCDOWNLOADER_BASE = "https://docdownloader.com";
export const SLIDESGRABBER_AJAX = "https://slidesgrabber.com/wp-admin/admin-ajax.php";

export const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
  Referer: Y2MATE_HOME + "/",
  Origin: Y2MATE_HOME,
  "Sec-Ch-Ua": '"Not_A Brand";v="8", "Chromium";v="124", "Google Chrome";v="124"',
  "Sec-Ch-Ua-Mobile": "?0",
  "Sec-Ch-Ua-Platform": '"Windows"',
  "Sec-Fetch-Dest": "empty",
  "Sec-Fetch-Mode": "cors",
  "Sec-Fetch-Site": "cross-site",
};

export const TIMEOUT_MS = 25000;
export const MAX_RETRIES = 3;
export const RETRY_DELAY_MS = 1500;
export const POLL_INTERVAL_MS = 3000;
export const POLL_MAX_ATTEMPTS = 30;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function b64encode(str) {
  if (typeof btoa === "function") {
    return btoa(unescape(encodeURIComponent(str)));
  }
  return Buffer.from(str, "utf8").toString("base64");
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return "Tidak diketahui";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(1)} ${units[i]}`;
}

export function sanitizeTitle(raw, fallback = "Media") {
  if (!raw || typeof raw !== "string") return fallback;
  const cleaned = raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[^\w\s\d.,!?()[\]-]/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);
  return cleaned || fallback;
}

// ============================================================================
// DETEKSI PLATFORM & VALIDASI DOMAIN AMAN (ANTI-SSRF)
// ============================================================================

export function detectPlatform(input) {
  if (!input || typeof input !== "string") return null;
  const s = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return "youtube";
  if (/^\d{5,15}$/.test(s)) return "scribd";
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    const host = u.hostname.toLowerCase();
    if (host === "youtu.be" || host === "youtube.com" || host.endsWith(".youtube.com")) {
      return "youtube";
    }
    if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
      return "tiktok";
    }
    if (host === "instagram.com" || host.endsWith(".instagram.com") || host === "instagr.am") {
      return "instagram";
    }
    if (host === "scribd.com" || host.endsWith(".scribd.com")) {
      return "scribd";
    }
  } catch {
    return null;
  }
  return null;
}

export const ALLOWED_DOWNLOAD_DOMAINS = [
  // YouTube providers
  /^vps-[a-f0-9]+\.[a-z0-9-]+\.shop$/,
  /^[a-zA-Z0-9-]+\.mnmn[a-z0-9.-]+\.shop$/,
  /^[a-zA-Z0-9.-]+\.etacloud\.org$/,
  /^[a-zA-Z0-9.-]+\.workers\.dev$/,
  // TikTok CDNs
  /^(?:[a-zA-Z0-9-]+\.)?tikwm\.com$/,
  /^[a-zA-Z0-9.-]+\.tiktokcdn(?:-us|-eu|-in)?\.com$/,
  /^[a-zA-Z0-9.-]+\.tiktokv\.com$/,
  /^[a-zA-Z0-9.-]+\.musical\.ly$/,
  /^[a-zA-Z0-9.-]+\.byteoversea\.com$/,
  /^[a-zA-Z0-9.-]+\.ibytedtos\.com$/,
  // Instagram CDNs
  /^[a-zA-Z0-9.-]+\.cdninstagram\.com$/,
  /^[a-zA-Z0-9.-]+\.fbcdn\.net$/,
  // Scribd & DocDownloader
  /^(?:[a-zA-Z0-9-]+\.)?docdownloader\.com$/,
  /^[a-zA-Z0-9.-]+\.scribdassets\.com$/,
];

export function isSafeDownloadUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();

    // Blokir IP privat, loopback, dan layanan metadata cloud
    if (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1" ||
      hostname === "[::1]" ||
      hostname === "0.0.0.0" ||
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

// ============================================================================
// 1. YOUTUBE SCRAPER (Credit: Daps / xyrcodex)
// ============================================================================

export function extractVideoId(input) {
  if (!input || typeof input !== "string") return null;
  const s = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  const match = s.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|live\/|shorts\/|v\/)|[?&]v=)([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

export function normalizeFormat(format) {
  if (!format) return "mp3";
  const f = String(format).toLowerCase().trim();
  if (f === "mp3" || f === "mp4") return f;
  return null;
}

export function detectMagic(uint8) {
  if (!uint8 || uint8.length < 4) return null;
  if (uint8[0] === 0x49 && uint8[1] === 0x44 && uint8[2] === 0x33) {
    return { type: "mp3", magic: "ID3", description: "MP3 audio (ID3v2 tag)" };
  }
  if (uint8[0] === 0xff && (uint8[1] & 0xe0) === 0xe0) {
    return { type: "mp3", magic: "FFFA/FFFB", description: "MP3 audio (MPEG frame sync)" };
  }
  if (
    uint8.length >= 8 &&
    uint8[4] === 0x66 && uint8[5] === 0x74 && uint8[6] === 0x79 && uint8[7] === 0x70
  ) {
    return { type: "mp4", magic: "ftyp", description: "MP4 video container" };
  }
  if (uint8[0] === 0x25 && uint8[1] === 0x50 && uint8[2] === 0x44 && uint8[3] === 0x46) {
    return { type: "pdf", magic: "%PDF", description: "PDF document" };
  }
  return null;
}

export async function fetchJsonWeb(url, opts = {}) {
  const reqHeaders = { ...HEADERS, ...(opts.headers || {}) };
  if (opts.referer !== undefined) reqHeaders.Referer = opts.referer;
  if (opts.origin !== undefined) reqHeaders.Origin = opts.origin;

  let lastError;
  const maxRetries = opts.retries ?? MAX_RETRIES;
  const timeout = opts.timeout ?? TIMEOUT_MS;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        method: opts.method || "GET",
        headers: reqHeaders,
        body: opts.body,
        signal: AbortSignal.timeout(timeout),
      });
      const data = await res.json().catch(() => null);
      return { status: res.status, data, headers: res.headers };
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        await sleep(RETRY_DELAY_MS * attempt);
      }
    }
  }
  throw new Error(`Gagal fetch JSON: ${lastError?.message}`);
}

export async function authY2mate() {
  const url = `https://eta.${Y2MATE_ENDPOINT}/api/v1/auth?api_key=${Y2MATE_API_KEY}&_=${Date.now()}`;
  const res = await fetchJsonWeb(url);
  if (res.status !== 200 || !res.data?.key) {
    throw new Error(`y2mate auth gagal (status ${res.status})`);
  }
  return { key: res.data.key, geo: res.data.geo };
}

export async function initY2mate(bearerKey) {
  const url = `https://eta.${Y2MATE_ENDPOINT}/api/v1/init?_=${Date.now()}`;
  const res = await fetchJsonWeb(url, {
    headers: { Authorization: `Bearer ${bearerKey}` },
  });
  if (res.status !== 200 || !res.data?.convertURL) {
    throw new Error(`y2mate init gagal (status ${res.status})`);
  }
  return { convertURL: res.data.convertURL };
}

export async function convertY2mate(convertURL, videoId, format) {
  const sep = convertURL.includes("?") ? "&" : "?";
  const url = `${convertURL}${sep}v=${videoId}&f=${format}&_=${Date.now()}`;
  const res = await fetchJsonWeb(url);

  if (res.status !== 200) {
    throw new Error(`y2mate convert HTTP ${res.status}`);
  }
  const d = res.data;
  if (!d || d.error > 0) {
    throw new Error(`y2mate convert error ${d?.error || "unknown"}`);
  }

  if (d.redirect === 1 && d.redirectURL) {
    return convertY2mate(d.redirectURL, videoId, format);
  }
  if (d.status === "download" && d.downloadURL) {
    return { done: true, downloadURL: d.downloadURL, title: d.title };
  }
  if (d.progressURL) {
    return {
      done: false,
      progressURL: d.progressURL,
      downloadURL: d.downloadURL,
      title: d.title,
    };
  }
  throw new Error("y2mate convert respon tidak dikenali");
}

export async function pollY2mateProgress(progressURL, initialDownloadURL) {
  const sep = progressURL.includes("?") ? "&" : "?";
  for (let i = 1; i <= POLL_MAX_ATTEMPTS; i++) {
    const url = `${progressURL}${sep}_=${Date.now()}`;
    const res = await fetchJsonWeb(url);
    if (res.status === 200 && res.data) {
      const d = res.data;
      if (d.progress >= 3 || d.status === "download") {
        return {
          downloadURL: d.downloadURL || initialDownloadURL,
          title: d.title,
        };
      }
    }
    await sleep(POLL_INTERVAL_MS);
  }
  throw new Error("y2mate timeout saat menunggu konversi");
}

export async function fallbackY2mateWorker(videoId, format) {
  const url = `${Y2MATE_FALLBACK_WORKER}/?m=i&k=${Y2MATE_API_KEY}&v=${videoId}&f=${format}&_=${Date.now()}`;
  const res = await fetchJsonWeb(url);
  if (res.status !== 200 || !res.data) {
    throw new Error(`y2mate fallback HTTP ${res.status}`);
  }
  const d = res.data;
  if (d.status === "download" && d.downloadURL) {
    return { done: true, downloadURL: d.downloadURL, title: d.title };
  }
  if (d.progressURL) {
    return {
      done: false,
      progressURL: d.progressURL,
      downloadURL: d.downloadURL,
      title: d.title,
    };
  }
  throw new Error("y2mate fallback respon tidak dikenali");
}

export async function scrapeY2mate(videoId, format) {
  try {
    const { key } = await authY2mate();
    const { convertURL } = await initY2mate(key);
    const conv = await convertY2mate(convertURL, videoId, format);
    if (conv.done) {
      return { provider: "y2mate-direct", downloadUrl: conv.downloadURL, title: conv.title };
    }
    const polled = await pollY2mateProgress(conv.progressURL, conv.downloadURL);
    return { provider: "y2mate-direct", downloadUrl: polled.downloadURL, title: polled.title || conv.title };
  } catch {
    const fb = await fallbackY2mateWorker(videoId, format);
    if (fb.done) {
      return { provider: "y2mate-fallback-worker", downloadUrl: fb.downloadURL, title: fb.title };
    }
    const polled = await pollY2mateProgress(fb.progressURL, fb.downloadURL);
    return { provider: "y2mate-fallback-worker", downloadUrl: polled.downloadURL, title: polled.title || fb.title };
  }
}

export async function initTubeapiWeb(videoId, format) {
  const url = `${TUBEAPI_INIT_WORKER}/?v=${videoId}&f=${format}&e=i&api_key=${TUBEAPI_API_KEY}&_=${Date.now()}`;
  const res = await fetchJsonWeb(url, {
    referer: TUBEAPI_HOME + "/",
    origin: TUBEAPI_HOME,
  });
  if (res.status !== 200 || !res.data?.statusUrl) {
    throw new Error(`tubeapi init HTTP ${res.status}`);
  }
  return {
    statusUrl: res.data.statusUrl,
    title: res.data.title || "",
    duration: res.data.duration || 0,
    domain: res.data.domain || "",
  };
}

export async function pollTubeapiWeb(statusUrl, defaultTitle) {
  const uB64 = b64encode(statusUrl);
  let lastTitle = defaultTitle;
  let lastDuration = 0;

  for (let i = 1; i <= POLL_MAX_ATTEMPTS; i++) {
    const url = `${TUBEAPI_INIT_WORKER}/?u=${encodeURIComponent(uB64)}&e=p&api_key=${TUBEAPI_API_KEY}&_=${Date.now()}`;
    const res = await fetchJsonWeb(url, {
      referer: TUBEAPI_HOME + "/",
      origin: TUBEAPI_HOME,
    });
    if (res.status === 200 && res.data) {
      const d = res.data;
      if (d.title) lastTitle = d.title;
      if (d.duration) lastDuration = d.duration;
      if (d.status === "completed" && d.downloadUrl) {
        return {
          downloadUrl: d.downloadUrl,
          title: lastTitle,
          duration: lastDuration,
        };
      }
      if (d.status === "fail") {
        throw new Error("tubeapi konversi gagal pada server upstream");
      }
    }
    await sleep(POLL_INTERVAL_MS);
  }
  throw new Error("tubeapi timeout saat menunggu konversi");
}

export async function scrapeTubeapi(videoId, format) {
  const init = await initTubeapiWeb(videoId, format);
  const polled = await pollTubeapiWeb(init.statusUrl, init.title);
  return {
    provider: "tubeapi",
    downloadUrl: polled.downloadUrl,
    title: polled.title || init.title,
    duration: polled.duration || init.duration,
    domain: init.domain,
  };
}

export async function resolveDownloadUrlWeb(downloadUrl, opts = {}) {
  let finalUrl = downloadUrl;
  const redirectChain = [];
  let fileSize = 0;
  let mimeType = "";
  let filename = "";
  let sampleMagic = null;

  const reqHeaders = { ...HEADERS };
  if (opts.referer) reqHeaders.Referer = opts.referer;
  delete reqHeaders.Origin;

  let currentUrl = downloadUrl;
  for (let hop = 0; hop < 6; hop++) {
    try {
      const headRes = await fetch(currentUrl, {
        method: "HEAD",
        headers: reqHeaders,
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      if (headRes.status >= 300 && headRes.status < 400 && headRes.headers.get("location")) {
        const nextUrl = new URL(headRes.headers.get("location"), currentUrl).toString();
        redirectChain.push({ from: currentUrl, to: nextUrl, status: headRes.status });
        currentUrl = nextUrl;
        finalUrl = nextUrl;
        continue;
      }

      if (headRes.status === 200) {
        fileSize = parseInt(headRes.headers.get("content-length") || "0", 10);
        mimeType = headRes.headers.get("content-type") || "";
        const cd = headRes.headers.get("content-disposition") || "";
        const fnMatch = cd.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)/i);
        if (fnMatch) filename = decodeURIComponent(fnMatch[1]);
        break;
      }
    } catch {
      // Lanjutkan ke pengambilan sampel range
    }

    try {
      const sampleRes = await fetch(currentUrl, {
        headers: { ...reqHeaders, Range: "bytes=0-102399" },
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      if (sampleRes.status >= 300 && sampleRes.status < 400 && sampleRes.headers.get("location")) {
        const nextUrl = new URL(sampleRes.headers.get("location"), currentUrl).toString();
        redirectChain.push({ from: currentUrl, to: nextUrl, status: sampleRes.status });
        currentUrl = nextUrl;
        finalUrl = nextUrl;
        continue;
      }

      if (sampleRes.status === 200 || sampleRes.status === 206) {
        if (!fileSize) {
          fileSize = parseInt(sampleRes.headers.get("content-length") || "0", 10);
        }
        if (!mimeType) mimeType = sampleRes.headers.get("content-type") || "";
        const cd = sampleRes.headers.get("content-disposition") || "";
        const fnMatch = cd.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)/i);
        if (fnMatch && !filename) filename = decodeURIComponent(fnMatch[1]);

        const ab = await sampleRes.arrayBuffer();
        if (ab && ab.byteLength > 4) {
          sampleMagic = detectMagic(new Uint8Array(ab));
        }
        break;
      }
    } catch {
      break;
    }
  }

  return {
    rootUrl: finalUrl,
    redirectChain,
    fileSize,
    fileSizeHuman: formatBytes(fileSize),
    mimeType,
    filename,
    sampleMagic,
    verified: Boolean(sampleMagic || fileSize > 0),
  };
}

// ============================================================================
// 2. TIKTOK SCRAPER (Credit: TobyG74/tiktok-api-dl & hostinger-bot/btch-downloader)
// ============================================================================

export function validateTikTokUrl(input) {
  if (!input || typeof input !== "string") return null;
  const s = input.trim();
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    const host = u.hostname.toLowerCase();
    if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export async function scrapeTikTok(rawUrl, format = "mp4") {
  const cleanUrl = validateTikTokUrl(rawUrl);
  if (!cleanUrl) {
    throw new Error("Tautan TikTok tidak valid. Gunakan URL tiktok.com, vm.tiktok.com, atau vt.tiktok.com.");
  }

  // Jalur 1: TikWM API (cepat, tanpa watermark, mendukung HD & Audio MP3)
  try {
    const apiUrl = `${TIKWM_API_BASE}?url=${encodeURIComponent(cleanUrl)}&hd=1`;
    const res = await fetch(apiUrl, {
      headers: {
        "User-Agent": HEADERS["User-Agent"],
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(15000),
    });

    if (res.ok) {
      const json = await res.json();
      if (json && json.code === 0 && json.data) {
        const d = json.data;
        const isAudio = format === "mp3";
        const videoUrl = d.hdplay || d.play || "";
        const audioUrl = d.music || "";
        const images = Array.isArray(d.images) ? d.images : [];
        const targetUrl = isAudio ? audioUrl || videoUrl : videoUrl || images[0] || "";

        if (targetUrl) {
          const title = sanitizeTitle(d.title, `TikTok Video ${d.id || ""}`);
          const ext = isAudio ? "mp3" : images.length > 0 && !videoUrl ? "jpg" : "mp4";
          const fileSize = isAudio ? 0 : d.hd_size || d.size || 0;

          return {
            success: true,
            platform: "tiktok",
            id: String(d.id || ""),
            title,
            author: d.author?.nickname || d.author?.unique_id || "",
            thumbnail: d.cover || d.origin_cover || "",
            duration: Number(d.duration || 0),
            format: ext,
            provider: "tikwm-api",
            directUrl: targetUrl,
            extraItems: images.map((imgUrl, idx) => ({
              label: `Slide Foto ${idx + 1}`,
              url: imgUrl,
              format: "jpg",
            })),
            audioUrl: audioUrl || null,
            resolved: {
              fileSize,
              fileSizeHuman: fileSize ? formatBytes(fileSize) : "Tersedia",
              mimeType: ext === "mp3" ? "audio/mpeg" : ext === "jpg" ? "image/jpeg" : "video/mp4",
              filename: `${title}.${ext}`,
              verified: true,
            },
          };
        }
      }
    }
  } catch {
    // Lanjut ke jalur cadangan BTCH
  }

  // Jalur 2: btch-downloader fallback
  const btchUrl = `${BTCH_API_BASE}/ttdl?url=${encodeURIComponent(cleanUrl)}`;
  const btchRes = await fetch(btchUrl, {
    headers: { "User-Agent": HEADERS["User-Agent"], Accept: "application/json" },
    signal: AbortSignal.timeout(12000),
  });

  if (!btchRes.ok) {
    throw new Error("Gagal mengambil media TikTok dari kedua jalur penyedia.");
  }
  const bd = await btchRes.json();
  const videoList = Array.isArray(bd?.video) ? bd.video : bd?.video ? [bd.video] : [];
  const audioList = Array.isArray(bd?.audio) ? bd.audio : bd?.audio ? [bd.audio] : [];
  const isAudio = format === "mp3";
  const targetUrl = isAudio ? audioList[0] || videoList[0] : videoList[0] || audioList[0];

  if (!targetUrl) {
    throw new Error("Tautan unduh TikTok tidak ditemukan pada respons penyedia.");
  }

  const title = sanitizeTitle(bd?.title || bd?.title_audio, "TikTok Media");
  const ext = isAudio ? "mp3" : "mp4";

  return {
    success: true,
    platform: "tiktok",
    id: "",
    title,
    author: "",
    thumbnail: bd?.thumbnail || "",
    duration: 0,
    format: ext,
    provider: "btch-downloader",
    directUrl: targetUrl,
    extraItems: [],
    audioUrl: audioList[0] || null,
    resolved: {
      fileSize: 0,
      fileSizeHuman: "Tersedia",
      mimeType: isAudio ? "audio/mpeg" : "video/mp4",
      filename: `${title}.${ext}`,
      verified: true,
    },
  };
}

// ============================================================================
// 3. INSTAGRAM SCRAPER (Credit: hostinger-bot/btch-downloader)
// ============================================================================

export function extractInstagramInfo(input) {
  if (!input || typeof input !== "string") return null;
  const s = input.trim();
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    const host = u.hostname.toLowerCase();
    if (host !== "instagram.com" && !host.endsWith(".instagram.com") && host !== "instagr.am") {
      return null;
    }
    const match = u.pathname.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
    if (!match) return null;
    return {
      shortcode: match[1],
      cleanUrl: `https://www.instagram.com/p/${match[1]}/`,
      originalUrl: u.toString(),
    };
  } catch {
    return null;
  }
}

export async function scrapeInstagram(rawUrl) {
  const info = extractInstagramInfo(rawUrl);
  if (!info) {
    throw new Error("Tautan Instagram tidak valid. Gunakan URL Post, Reel, atau TV instagram.com.");
  }

  // Jalur 1: Instagram Public GraphQL API
  try {
    const body = new URLSearchParams({
      variables: JSON.stringify({ shortcode: info.shortcode }),
      doc_id: "10015901848480474",
      lsd: "AVqbxe3J_YA",
    });
    const res = await fetch("https://www.instagram.com/api/graphql", {
      method: "POST",
      headers: {
        "User-Agent": HEADERS["User-Agent"],
        "Content-Type": "application/x-www-form-urlencoded",
        "X-IG-App-ID": "936619743392459",
        "X-FB-LSD": "AVqbxe3J_YA",
        "Sec-Fetch-Site": "same-origin",
      },
      body: body.toString(),
      signal: AbortSignal.timeout(10000),
    });

    if (res.ok) {
      const json = await res.json();
      const media = json?.data?.xdt_shortcode_media;
      if (media) {
        const isVideo = Boolean(media.is_video && media.video_url);
        const directUrl = isVideo ? media.video_url : media.display_url || "";
        const caption = media.edge_media_to_caption?.edges?.[0]?.node?.text || "";
        const title = sanitizeTitle(caption, `Instagram ${info.shortcode}`);
        const extraItems = [];

        if (media.edge_sidecar_to_children?.edges) {
          media.edge_sidecar_to_children.edges.forEach((edge, idx) => {
            const node = edge.node;
            const itemUrl = node.is_video ? node.video_url : node.display_url;
            if (itemUrl) {
              extraItems.push({
                label: `Media ${idx + 1} (${node.is_video ? "Video" : "Foto"})`,
                url: itemUrl,
                format: node.is_video ? "mp4" : "jpg",
              });
            }
          });
        }

        if (directUrl) {
          const ext = isVideo ? "mp4" : "jpg";
          return {
            success: true,
            platform: "instagram",
            id: info.shortcode,
            title,
            author: media.owner?.username || "",
            thumbnail: media.display_url || "",
            duration: Number(media.video_duration || 0),
            format: ext,
            provider: "instagram-graphql",
            directUrl,
            extraItems,
            resolved: {
              fileSize: 0,
              fileSizeHuman: "Tersedia",
              mimeType: isVideo ? "video/mp4" : "image/jpeg",
              filename: `${title}.${ext}`,
              verified: true,
            },
          };
        }
      }
    }
  } catch {
    // Lanjut ke jalur cadangan
  }

  // Jalur 2: btch-downloader API
  try {
    const btchUrl = `${BTCH_API_BASE}/igdl?url=${encodeURIComponent(info.originalUrl)}`;
    const res = await fetch(btchUrl, {
      headers: { "User-Agent": HEADERS["User-Agent"], Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    });

    if (res.ok) {
      const json = await res.json();
      const items = Array.isArray(json) ? json : Array.isArray(json?.result) ? json.result : [];
      if (items.length > 0 && items[0]?.url) {
        const first = items[0];
        const isVideo = String(first.url).includes(".mp4") || String(first.type || "").includes("video");
        const ext = isVideo ? "mp4" : "jpg";
        const title = `Instagram ${info.shortcode}`;
        return {
          success: true,
          platform: "instagram",
          id: info.shortcode,
          title,
          author: "",
          thumbnail: first.thumbnail || "",
          duration: 0,
          format: ext,
          provider: "btch-downloader",
          directUrl: first.url,
          extraItems: items.slice(1).map((item, idx) => ({
            label: `Media ${idx + 2}`,
            url: item.url,
            format: String(item.url).includes(".mp4") ? "mp4" : "jpg",
          })),
          resolved: {
            fileSize: 0,
            fileSizeHuman: "Tersedia",
            mimeType: isVideo ? "video/mp4" : "image/jpeg",
            filename: `${title}.${ext}`,
            verified: true,
          },
        };
      }
    }
  } catch {
    // Lanjut ke jalur cadangan embed
  }

  // Jalur 3: Instagram Embed HTML parser
  try {
    const embedRes = await fetch(`https://www.instagram.com/p/${info.shortcode}/embed/captioned/`, {
      headers: { "User-Agent": HEADERS["User-Agent"] },
      signal: AbortSignal.timeout(10000),
    });
    if (embedRes.ok) {
      const html = await embedRes.text();
      const vidMatch = html.match(/"video_url":"([^"]+)"/);
      const imgMatch =
        html.match(/class="EmbeddedMediaImage"[^>]*src="([^"]+)"/) ||
        html.match(/"display_url":"([^"]+)"/);

      const decodeEscaped = (str) =>
        str
          .replace(/\\u0026/g, "&")
          .replace(/\\\//g, "/")
          .replace(/&amp;/g, "&");

      const videoUrl = vidMatch ? decodeEscaped(vidMatch[1]) : "";
      const imgUrl = imgMatch ? decodeEscaped(imgMatch[1]) : "";
      const directUrl = videoUrl || imgUrl;

      if (directUrl) {
        const isVideo = Boolean(videoUrl);
        const ext = isVideo ? "mp4" : "jpg";
        const title = `Instagram ${info.shortcode}`;
        return {
          success: true,
          platform: "instagram",
          id: info.shortcode,
          title,
          author: "",
          thumbnail: imgUrl,
          duration: 0,
          format: ext,
          provider: "instagram-embed",
          directUrl,
          extraItems: [],
          resolved: {
            fileSize: 0,
            fileSizeHuman: "Tersedia",
            mimeType: isVideo ? "video/mp4" : "image/jpeg",
            filename: `${title}.${ext}`,
            verified: true,
          },
        };
      }
    }
  } catch {
    // Gagal semua jalur
  }

  throw new Error(
    "Gagal mengambil media Instagram. Pastikan postingan bersifat publik (bukan akun privat) dan coba lagi."
  );
}

// ============================================================================
// 4. SCRIBD PDF SCRAPER (Credit: ltdthanhdat/scribd-downloader & handikatriarlan/scribd-viewer)
// ============================================================================

export function extractScribdInfo(input) {
  if (!input || typeof input !== "string") return null;
  const raw = input.trim();

  if (/^\d{5,15}$/.test(raw)) {
    return {
      id: raw,
      title: `Scribd Document ${raw}`,
      originalUrl: `https://www.scribd.com/document/${raw}`,
      embedUrl: `https://www.scribd.com/embeds/${raw}/content?start_page=1&view_mode=scroll`,
    };
  }

  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = u.hostname.toLowerCase();
    if (host !== "scribd.com" && !host.endsWith(".scribd.com")) return null;

    const match = u.pathname.match(/^\/(?:document|doc|presentation|book|embeds)\/(\d+)(?:\/([^/?#]+))?/i);
    if (!match) return null;

    const id = match[1];
    const slug = match[2] || "";
    let title = `Scribd Document ${id}`;
    if (slug) {
      try {
        title = sanitizeTitle(decodeURIComponent(slug.replace(/[-_]+/g, " ")), title);
      } catch {
        title = sanitizeTitle(slug.replace(/[-_]+/g, " "), title);
      }
    }

    return {
      id,
      title,
      originalUrl: `https://www.scribd.com/document/${id}/${slug || "doc"}`,
      embedUrl: `https://www.scribd.com/embeds/${id}/content?start_page=1&view_mode=scroll`,
    };
  } catch {
    return null;
  }
}

export async function scrapeSlidesGrabber(docUrl) {
  const fd = new URLSearchParams();
  fd.append("action", "sg_scribd_extract");
  fd.append("url", docUrl);

  const res = await fetch(SLIDESGRABBER_AJAX, {
    method: "POST",
    signal: AbortSignal.timeout(15000),
    headers: {
      "User-Agent": HEADERS["User-Agent"],
      Referer: "https://slidesgrabber.com/scribd-downloader/",
      Origin: "https://slidesgrabber.com",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: fd.toString(),
  });

  if (!res.ok) {
    throw new Error(`SlidesGrabber mengembalikan HTTP ${res.status}`);
  }

  const json = await res.json().catch(() => null);
  if (!json || !json.success) {
    const msg =
      typeof json?.data === "string"
        ? json.data
        : json?.data?.message || "Teks tidak dapat diekstrak dari dokumen Scribd ini.";
    throw new Error(msg);
  }

  const pages = Array.isArray(json.data?.pages) ? json.data.pages.filter((p) => typeof p === "string") : [];
  if (pages.length === 0) {
    throw new Error("Dokumen tidak memiliki lapisan teks yang dapat dibaca (kemungkinan hasil pindaian gambar).");
  }

  return {
    title: sanitizeTitle(json.data?.title, "Scribd Document"),
    pages,
  };
}

export async function scrapeScribd(rawUrl, format = "pdf") {
  const doc = extractScribdInfo(rawUrl);
  if (!doc) {
    throw new Error("Tautan Scribd tidak valid. Masukkan URL dokumen scribd.com atau ID numerik dokumen.");
  }

  const targetFmt = format === "doc" || format === "docx" ? "doc" : format === "txt" ? "txt" : "pdf";

  // Jika user meminta Word (.doc) atau TXT, gunakan SlidesGrabber untuk ekstraksi teks halaman
  if (targetFmt === "doc" || targetFmt === "txt") {
    try {
      const sg = await scrapeSlidesGrabber(doc.originalUrl);
      const title = sg.title || doc.title;
      return {
        success: true,
        platform: "scribd",
        id: doc.id,
        title,
        author: "Scribd",
        thumbnail: "",
        duration: 0,
        format: targetFmt,
        provider: "slidesgrabber",
        directUrl: "",
        pages: sg.pages,
        embedUrl: doc.embedUrl,
        extraItems: [
          {
            label: "Buka Pratinjau Penuh (Embed)",
            url: doc.embedUrl,
            format: "html",
          },
        ],
        resolved: {
          fileSize: sg.pages.reduce((acc, p) => acc + p.length, 0),
          fileSizeHuman: `${sg.pages.length} halaman`,
          mimeType: targetFmt === "doc" ? "application/msword" : "text/plain;charset=utf-8",
          filename: `${title}.${targetFmt}`,
          verified: true,
        },
      };
    } catch (sgErr) {
      throw new Error(
        `Ekstraksi Word/TXT gagal (${sgErr.message}). Jika dokumen berupa hasil pindaian gambar, silakan pilih format PDF.`
      );
    }
  }

  // Format PDF: jalur utama DocDownloader (mendukung dokumen teks maupun hasil scan)
  try {
    const initUrl = `${DOCDOWNLOADER_BASE}/init/scribd?url=${encodeURIComponent(doc.originalUrl)}`;
    const response = await fetch(initUrl, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
      headers: {
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64; rv:142.0) Gecko/20100101 Firefox/142.0",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
        Referer: `${DOCDOWNLOADER_BASE}/`,
      },
    });

    const location = response.headers.get("location");
    if ((response.status === 307 || response.status === 302 || response.status === 301) && location) {
      const absoluteWaitingUrl = new URL(location, DOCDOWNLOADER_BASE).toString();

      return {
        success: true,
        platform: "scribd",
        id: doc.id,
        title: doc.title,
        author: "Scribd",
        thumbnail: "",
        duration: 0,
        format: "pdf",
        provider: "docdownloader",
        directUrl: absoluteWaitingUrl,
        waitingUrl: absoluteWaitingUrl,
        disableProxy: true,
        embedUrl: doc.embedUrl,
        extraItems: [
          {
            label: "Buka Pratinjau Penuh (Embed)",
            url: doc.embedUrl,
            format: "html",
          },
        ],
        resolved: {
          fileSize: 0,
          fileSizeHuman: "Dokumen PDF",
          mimeType: "application/pdf",
          filename: `${doc.title}.pdf`,
          verified: true,
        },
      };
    }
  } catch {
    // Coba fallback ke SlidesGrabber jika DocDownloader gagal
  }

  // Fallback PDF: ekstrak teks via SlidesGrabber agar tetap dapat disimpan di klien
  const sg = await scrapeSlidesGrabber(doc.originalUrl);
  const title = sg.title || doc.title;
  return {
    success: true,
    platform: "scribd",
    id: doc.id,
    title,
    author: "Scribd",
    thumbnail: "",
    duration: 0,
    format: "doc",
    provider: "slidesgrabber-fallback",
    directUrl: "",
    pages: sg.pages,
    embedUrl: doc.embedUrl,
    extraItems: [
      {
        label: "Buka Pratinjau Penuh (Embed)",
        url: doc.embedUrl,
        format: "html",
      },
    ],
    resolved: {
      fileSize: sg.pages.reduce((acc, p) => acc + p.length, 0),
      fileSizeHuman: `${sg.pages.length} halaman`,
      mimeType: "application/msword",
      filename: `${title}.doc`,
      verified: true,
    },
  };
}
