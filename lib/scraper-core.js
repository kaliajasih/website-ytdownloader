/**
 * Scraper Core (Web Standard & Cloudflare Pages Functions Compatible)
 * Menggunakan Web Fetch API murni tanpa dependensi Node khusus.
 * Kompatibel dengan Cloudflare Workers, Pages Functions, dan Node.js 18+.
 *
 * Pengembang Website: ByFthnXcode
 * Credit Scrape Asli: Daps / xyrcodex
 */

export const Y2MATE_HOME = "https://y2mate.gs";
export const Y2MATE_API_KEY = "y2mate_e71867d801cecbcb99e2dc040cc04cd29f1f47e02db58780712f017526a9795b";
export const Y2MATE_ENDPOINT = "etacloud.org";
export const Y2MATE_FALLBACK_WORKER = "https://fancy-sea-5d3d.holy-breeze-fec5.workers.dev";

export const TUBEAPI_HOME = "https://tubeapi.org";
export const TUBEAPI_API_KEY = "66d0abdc85f3b52ac9df11d95ebce90a";
export const TUBEAPI_INIT_WORKER = "https://royal-forest-deb8.holy-breeze-fec5.workers.dev";

export const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept: "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
  Referer: Y2MATE_HOME + "/",
  Origin: Y2MATE_HOME,
  "Sec-Ch-Ua": '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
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
  return null;
}

export async function fetchJsonWeb(url, opts = {}) {
  const reqHeaders = { ...HEADERS, ...(opts.headers || {}) };
  if (opts.referer) reqHeaders.Referer = opts.referer;
  if (opts.origin) reqHeaders.Origin = opts.origin;

  let lastError;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(url, {
        headers: reqHeaders,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const data = await res.json().catch(() => null);
      return { status: res.status, data, headers: res.headers };
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAY_MS * attempt);
      }
    }
  }
  throw new Error(`Gagal fetch JSON dari ${url}: ${lastError?.message}`);
}

// 1. Alur Y2Mate Direct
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
  } catch (directErr) {
    const fb = await fallbackY2mateWorker(videoId, format);
    if (fb.done) {
      return { provider: "y2mate-fallback-worker", downloadUrl: fb.downloadURL, title: fb.title };
    }
    const polled = await pollY2mateProgress(fb.progressURL, fb.downloadURL);
    return { provider: "y2mate-fallback-worker", downloadUrl: polled.downloadURL, title: polled.title || fb.title };
  }
}

// 2. Alur TubeAPI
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

// 3. Resolusi Berkas Akar (Root URL)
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
      // Jika HEAD ditolak, lanjutkan ke pengambilan sampel range
    }

    // Ambil sampel range 100 KB pertama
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
