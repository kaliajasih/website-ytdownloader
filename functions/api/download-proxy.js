/**
 * Cloudflare Pages Function: GET /api/download-proxy
 * Streaming proxy aman untuk mengalirkan unduhan langsung dari CDN asal.
 */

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

    // Blokir IP privat, metadata cloud, dan localhost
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

export async function onRequestGet(context) {
  const { request } = context;
  const urlObj = new URL(request.url);
  const targetUrl = urlObj.searchParams.get("url");
  const rawFilename = urlObj.searchParams.get("name") || "download";

  if (!targetUrl || typeof targetUrl !== "string") {
    return new Response("Parameter URL wajib disertakan.", { status: 400 });
  }

  if (!isSafeDownloadUrl(targetUrl)) {
    return new Response("Akses ke domain unduhan tersebut tidak diizinkan.", { status: 403 });
  }

  // Sanitasi nama berkas
  let safeFilename = String(rawFilename)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 150);

  if (!/\.(mp3|mp4|m4a|webm)$/i.test(safeFilename)) {
    safeFilename += ".bin";
  }

  try {
    let currentUrl = targetUrl;
    let upstreamRes = null;

    // Ikuti redirect dengan pemeriksaan keamanan setiap lompatan
    for (let hop = 0; hop < 3; hop++) {
      upstreamRes = await fetch(currentUrl, {
        redirect: "manual",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
      });

      if (upstreamRes.status >= 300 && upstreamRes.status < 400 && upstreamRes.headers.get("location")) {
        const nextUrl = new URL(upstreamRes.headers.get("location"), currentUrl).toString();
        if (!isSafeDownloadUrl(nextUrl)) {
          return new Response("Pengalihan ke domain tidak aman diblokir.", { status: 403 });
        }
        currentUrl = nextUrl;
        continue;
      }
      break;
    }

    if (!upstreamRes || (!upstreamRes.ok && upstreamRes.status !== 206)) {
      return new Response("Gagal mengambil berkas dari server asal.", { status: 502 });
    }

    const contentType = upstreamRes.headers.get("content-type") || "application/octet-stream";
    const contentLength = upstreamRes.headers.get("content-length");

    const respHeaders = new Headers();
    respHeaders.set("Content-Type", contentType);
    respHeaders.set("Content-Disposition", `attachment; filename="${safeFilename}"`);
    if (contentLength) {
      respHeaders.set("Content-Length", contentLength);
    }
    respHeaders.set("Cache-Control", "private, no-transform, max-age=3600");

    return new Response(upstreamRes.body, {
      status: 200,
      headers: respHeaders,
    });
  } catch (err) {
    return new Response("Terjadi kegagalan saat mengalirkan berkas.", { status: 502 });
  }
}
