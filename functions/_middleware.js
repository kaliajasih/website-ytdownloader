/**
 * Cloudflare Pages Functions Middleware
 * Menambahkan header keamanan HTTP, CSP, dan pengaturan CORS jika diperlukan.
 */

export async function onRequest(context) {
  const response = await context.next();

  // Kloning respons untuk memperbarui header keamanan
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("X-XSS-Protection", "1; mode=block");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' https://i.ytimg.com data:; media-src 'self' https: blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https:;"
  );

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
