# MediaDownloader

Aplikasi web sederhana, aman, dan berkinerja tinggi untuk mengunduh media dari **YouTube**, **TikTok**, **Instagram**, dan dokumen **Scribd PDF** secara langsung.

Mendukung deployment ganda:
1. **Cloudflare Pages** (Serverless Edge dengan Pages Functions)
2. **Node.js Server** (Express lokal atau VPS)

- **Pengembang Website:** ByFthnXcode
- **Credit Scrape YouTube:** Daps / xyrcodex (`ytdownloaderscrape.js`)
- **Credit Scrape TikTok & Instagram:** `hostinger-bot/btch-downloader` dan `TobyG74/tiktok-api-dl`
- **Credit Scrape Scribd:** `ltdthanhdat/scribd-downloader`, `handikatriarlan/scribd-viewer`, `hvduong2k5/scribd-extension`, dan `slidesgrabber.com`

---

## Fitur Utama

- **Empat Platform dalam Satu Antarmuka:**
  - **YouTube:** Ekstraksi audio MP3 dan video MP4 hingga ke tautan berkas asli dengan jalur Y2Mate dan TubeAPI.
  - **TikTok:** Unduh video HD tanpa watermark, slide foto, serta ekstraksi audio MP3 (mendukung tautan penuh dan `vt.tiktok.com`).
  - **Instagram:** Unduh Reels, Video, Foto, dan Carousel dari postingan publik dengan 3 jalur cadangan.
  - **Scribd PDF:** Mengambil tautan unduh PDF langsung melalui jalur DocDownloader beserta tautan pratinjau penuh.
  - **Deteksi Otomatis Platform:** Cukup tempel tautan dari platform mana saja dan tab aktif akan berpindah otomatis.
- **Dua Pilihan Tema (Blue-White dan Blue-Black):**
  - **Blue-White (Light Mode):** Latar biru es lembut, kartu putih murni, dan kontras teks tinggi.
  - **Blue-Black (Dark Mode):** Latar midnight navy dengan aksen biru elektrik yang nyaman di mata.
  - Status tema tersimpan di `localStorage`.
- **Pilihan Unduhan Fleksibel:**
  - **Unduh Berkas Langsung:** Mengunduh langsung dari CDN asal.
  - **Unduh via Server (Proxy):** Mengalirkan berkas melalui server dengan sanitasi nama berkas dan validasi domain aman.
  - **Salin Tautan:** Menyalin URL unduhan ke papan klip dengan notifikasi toast.
- **Aksesibilitas Penuh (WCAG AA):**
  - Navigasi keyboard lengkap, target sentuh minimal 44px, indikator fokus `:focus-visible`, dan dukungan `prefers-reduced-motion`.

---

## Struktur Proyek

```text
├── .gitignore               # Aturan pengabaian berkas Git
├── package.json             # Konfigurasi dependensi dan skrip
├── README.md                # Dokumentasi proyek dan kredit
├── wrangler.toml            # Konfigurasi Cloudflare Pages
├── server.js                # Server Express untuk pengujian lokal
├── test-security.js         # Suite pengujian audit keamanan
├── ytdownloaderscrape.js    # File scraper YouTube asli (Node CLI)
├── lib/
│   └── scraper-core.js      # Mesin scraper multi-platform berbasis Web Fetch API
├── functions/               # Cloudflare Pages Functions
│   ├── _middleware.js       # Header keamanan HTTP dan CSP
│   └── api/
│       ├── health.js        # GET /api/health
│       ├── convert.js       # POST /api/convert (YouTube, TikTok, Instagram, Scribd)
│       └── download-proxy.js# GET /api/download-proxy (anti-SSRF streaming proxy)
└── public/                  # Aset statis web
    ├── index.html           # Antarmuka MediaDownloader dengan tab platform
    ├── css/
    │   └── style.css        # Desain tema Blue-White dan Blue-Black
    └── js/
        └── app.js           # Pengontrol interaktif sisi klien
```

---

## Panduan Deployment ke Cloudflare Pages

1. Push repositori ini ke GitHub.
2. Buka [Cloudflare Dashboard](https://dash.cloudflare.com/) > **Workers & Pages** > **Create application** > **Pages** > **Connect to Git**.
3. Pilih repositori GitHub proyek ini.
4. Atur konfigurasi build:
   - **Production branch:** `main`
   - **Framework preset:** `None`
   - **Build command:** *(kosongkan)*
   - **Build output directory:** `public`
5. Klik **Save and Deploy**. Cloudflare Pages otomatis menyajikan `public/` sebagai antarmuka web dan `functions/` sebagai API serverless.

---

## Cara Menjalankan Secara Lokal

### Simulasi Cloudflare Pages (Wrangler)
```bash
npm run dev:pages
```
Berjalan di: `http://localhost:8788`

### Server Node.js (Express)
```bash
npm start
```
Berjalan di: `http://localhost:3000`

### Pengujian Audit Keamanan
```bash
npm test
```

---

## Audit Keamanan (Security Audit)

Proyek telah melalui pengujian keamanan otomatis (`npm test`) dengan hasil **8/8 checks PASS**:
- **Pencegahan SSRF:** Validasi ketat URL per platform, daftar putih domain CDN (`ALLOWED_DOWNLOAD_DOMAINS`), pemblokiran IP privat/loopback/metadata cloud (`169.254.169.254`), dan pemeriksaan redirect setiap lompatan.
- **Pencegahan Injeksi Perintah:** Tanpa eksekusi shell (`exec`/`eval`) dari input pengguna.
- **Pencegahan XSS:** Seluruh teks dari API pihak ketiga dirender memakai `textContent`.
- **Sanitasi Nama Berkas:** Pembersihan karakter non-alfanumerik dan validasi ekstensi pada `Content-Disposition`.
- **Mitigasi DoS:** Batas muatan JSON 64 KB dan pembatasan frekuensi (rate limiting).
- **Header Keamanan:** Content-Security-Policy (CSP), `X-Content-Type-Options: nosniff`, dan `X-Frame-Options: DENY`.

---

## Penghargaan dan Kredit

- **Pengembang Website & Cloudflare Pages:** ByFthnXcode
- **Pembuat Scraper YouTube Asli:** Daps / xyrcodex (`ytdownloaderscrape.js`)
- **Referensi Scraper TikTok & Instagram:** [hostinger-bot/btch-downloader](https://github.com/hostinger-bot/btch-downloader) dan [TobyG74/tiktok-api-dl](https://github.com/TobyG74/tiktok-api-dl)
- **Referensi Scraper Scribd (PDF & Word):** [ltdthanhdat/scribd-downloader](https://github.com/ltdthanhdat/scribd-downloader), [handikatriarlan/scribd-viewer](https://github.com/handikatriarlan/scribd-viewer), [hvduong2k5/scribd-extension](https://github.com/hvduong2k5/scribd-extension), dan `slidesgrabber.com`
