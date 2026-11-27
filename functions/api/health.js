/**
 * MediaDownloader - Cloudflare Pages Function: GET /api/health
 * Pengembang Website: ByFthnXcode
 */

export async function onRequestGet() {
  return new Response(
    JSON.stringify({
      status: "ok",
      platform: "cloudflare-pages",
      service: "mediadownloader",
      supportedPlatforms: ["youtube", "tiktok", "instagram", "scribd"],
      timestamp: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    }
  );
}
