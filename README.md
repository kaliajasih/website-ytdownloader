# YT Downloader

Aplikasi web sederhana, aman, dan berkinerja tinggi untuk mengonversi dan mengunduh video atau audio YouTube langsung ke berkas asli (root direct download URL).

Mendukung deployment ganda:
1. **Cloudflare Pages** (Serverless Edge dengan Pages Functions)
2. **Node.js Server** (Express lokal atau VPS)

- **Pengembang Website:** ByFthnXcode
- **Credit Mesin Scraper:** Daps / xyrcodex (berdasarkan file `ytdownloaderscrape.js`)

---

## Fitur Utama

- **Dua Pilihan Tema (Blue-White dan Blue-Black):**
  - **Blue-White (Light Mode):** Tampilan putih dengan aksen biru laut yang segar dan kontras tinggi.
  - **Blue-Black (Dark Mode):** Tampilan midnight navy dengan aksen biru elektrik dan latar belakang gelap yang nyaman di mata.
  - Pengalihan instan melalui tombol di header dan tersimpan di `localStorage`.
- **Dua Pilihan Format Media:**
  - **Audio MP3:** Ekstraksi audio berkualitas tinggi (128 kbps).
  - **Video MP4:** Pengunduhan video langsung ke resolusi MP4.
- **Resolusi Berkas Hingga ke Akar (Root URL):**
  - Mengikuti redirect HTTP dan memverifikasi magic bytes (ID3 untuk MP3, ftyp untuk MP4) serta ukuran berkas asli.
- **Pilihan Unduhan Fleksibel:**
  - **Unduh Berkas Langsung:** Mengunduh langsung dari server CDN hosting asli.
  - **Unduh via Server (Proxy):** Mengalirkan berkas melalui server dengan proteksi nama berkas dan MIME type yang aman.
  - **Salin Tautan:** Menyalin URL unduhan ke papan klip dengan notifikasi toast.
- **Empat Status Antarmuka Lengkap (R-27):**
  - *Empty State:* Panduan pengisian dan tombol contoh instan.
  - *Loading State:* Indikator animasi dengan tahapan proses progresif.
  - *Error State:* Pesan kendala yang informatif dilengkapi tombol coba lagi.
  - *Result State:* Thumbnail video, durasi, ukuran berkas, lencana status, tombol aksi, dan accordion detail teknis.
- **Aksesibilitas Penuh (WCAG AA):**
  - Navigasi keyboard (Tab, Enter, Escape).
  - Indikator fokus yang jelas (`:focus-visible`).
  - Target sentuh minimal 44px di perangkat seluler (R-03).
  - Dukungan `prefers-reduced-motion`.

---

## Struktur Proyek

```text
├── .gitignore               # Aturan pengabaian berkas Git
├── package.json             # Konfigurasi dependensi dan skrip
├── README.md                # Dokumentasi proyek
├── wrangler.toml            # Konfigurasi Cloudflare Pages
├── server.js                # Server Express untuk pengujian lokal
├── test-security.js         # Suite pengujian audit keamanan
├── ytdownloaderscrape.js    # File scraper asli (Node CLI)
├── lib/
│   └── scraper-core.js      # Modul scraper berbasis Web Standards (Fetch API)
├── functions/               # Cloudflare Pages Functions
│   ├── _middleware.js       # Header keamanan HTTP, CSP, dan CORS
│   └── api/
│       ├── health.js        # GET /api/health
│       ├── convert.js       # POST /api/convert
│       └── download-proxy.js# GET /api/download-proxy
└── public/                  # Aset statis web
    ├── index.html           # Struktur antarmuka semantik
    ├── css/
    │   └── style.css        # Desain tema Blue-White dan Blue-Black
    └── js/
        └── app.js           # Pengontrol interaktif sisi klien
```

---

## Panduan Upload ke GitHub

Jalankan perintah berikut di terminal pada folder proyek ini:

```bash
# 1. Tambahkan semua berkas ke git staging
git add .

# 2. Buat commit pertama
git commit -m "feat: initial commit ytdownloader dengan support cloudflare pages dan express"

# 3. Ubah nama branch utama menjadi main
git branch -M main

# 4. Hubungkan ke repositori GitHub Anda (ganti URL di bawah dengan repositori Anda)
git remote add origin https://github.com/USERNAME/NAMA-REPO.git

# 5. Push ke GitHub
git push -u origin main
```

---

## Panduan Deployment ke Cloudflare Pages

1. Masuk ke [Cloudflare Dashboard](https://dash.cloudflare.com/).
2. Masuk ke menu **Workers & Pages** > klik **Create application** > pilih tab **Pages**.
3. Pilih **Connect to Git** dan pilih repositori GitHub proyek ini.
4. Pada bagian **Set up builds and deployments**, konfigurasikan:
   - **Project name:** `ytdownloader` (atau sesuai keinginan)
   - **Production branch:** `main`
   - **Framework preset:** `None`
   - **Build command:** *(kosongkan)*
   - **Build output directory:** `public`
5. Klik **Save and Deploy**.
6. Cloudflare Pages akan otomatis menyajikan folder `public/` sebagai aset web dan folder `functions/` sebagai API backend serverless di jaringan edge global.

---

## Cara Menjalankan Secara Lokal

### Menjalankan Simulasi Cloudflare Pages (Wrangler)
```bash
npm run dev:pages
```
Aplikasi berjalan di: `http://localhost:8788`

### Menjalankan Server Node.js (Express)
```bash
npm start
```
Aplikasi berjalan di: `http://localhost:3000`

### Menjalankan Uji Keamanan Otomatis
```bash
npm test
```

---

## Audit Keamanan (Security Audit)

Proyek ini telah melalui pengujian keamanan sistematis dengan hasil **8/8 checks PASS**:
- **Pencegahan SSRF:** Validasi ketat format URL/ID YouTube dan pemblokiran IP privat, loopback, serta metadata cloud (169.254.169.254).
- **Pencegahan Injeksi Perintah (Command Injection):** Tanpa eksekusi shell (`exec`/`eval`).
- **Pencegahan XSS:** Rendering data pihak ketiga menggunakan `textContent`.
- **Sanitasi Nama Berkas:** Pembersihan karakter berbahaya pada header `Content-Disposition`.
- **Mitigasi DoS:** Batas muatan JSON 64 KB dan pembatasan frekuensi (rate limiting).
- **Header Keamanan:** Content-Security-Policy (CSP), `X-Content-Type-Options: nosniff`, dan `X-Frame-Options: DENY`.

---

## Penghargaan dan Kredit

- **Pembuat Scraper Asli:** Daps / xyrcodex (berdasarkan file `ytdownloaderscrape.js`).
- **Pengembang Website dan Cloudflare Pages:** ByFthnXcode

