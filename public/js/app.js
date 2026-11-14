/**
 * YT Downloader - Logika Aplikasi Klien
 * Mematuhi prinsip antislop: zero slop, penanganan status lengkap,
 * dan perlindungan XSS melalui manipulasi DOM yang aman.
 */

document.addEventListener("DOMContentLoaded", () => {
  // Referensi Elemen DOM
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const themeIconSun = document.getElementById("themeIconSun");
  const themeIconMoon = document.getElementById("themeIconMoon");
  const themeLabelText = document.getElementById("themeLabelText");

  const convertForm = document.getElementById("convertForm");
  const urlInput = document.getElementById("urlInput");
  const pasteBtn = document.getElementById("pasteBtn");
  const clearBtn = document.getElementById("clearBtn");
  const submitBtn = document.getElementById("submitBtn");
  const submitBtnText = document.getElementById("submitBtnText");
  const providerSelect = document.getElementById("providerSelect");

  const emptyState = document.getElementById("emptyState");
  const loadingState = document.getElementById("loadingState");
  const loadingMsg = document.getElementById("loadingMsg");
  const step1 = document.getElementById("step1");
  const step2 = document.getElementById("step2");
  const step3 = document.getElementById("step3");

  const errorState = document.getElementById("errorState");
  const errorText = document.getElementById("errorText");
  const retryBtn = document.getElementById("retryBtn");

  const resultState = document.getElementById("resultState");
  const resultThumb = document.getElementById("resultThumb");
  const resultDuration = document.getElementById("resultDuration");
  const resultTitle = document.getElementById("resultTitle");
  const resultFormatBadge = document.getElementById("resultFormatBadge");
  const resultSizeBadge = document.getElementById("resultSizeBadge");
  const resultProviderBadge = document.getElementById("resultProviderBadge");
  const resultFileName = document.getElementById("resultFileName");
  const directDownloadLink = document.getElementById("directDownloadLink");
  const proxyDownloadLink = document.getElementById("proxyDownloadLink");
  const copyUrlBtn = document.getElementById("copyUrlBtn");

  const techRootUrl = document.getElementById("techRootUrl");
  const techMime = document.getElementById("techMime");
  const techBytes = document.getElementById("techBytes");
  const techStatus = document.getElementById("techStatus");

  const toastNotification = document.getElementById("toastNotification");

  let activeDownloadUrl = "";

  // 1. Pengelolaan Tema: Blue-White dan Blue-Black
  function getPreferredTheme() {
    const saved = localStorage.getItem("ytdl_theme");
    if (saved === "blue-white" || saved === "blue-black") {
      return saved;
    }
    // Cek preferensi warna sistem
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "blue-black";
    }
    return "blue-white";
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("ytdl_theme", theme);

    if (theme === "blue-black") {
      themeIconSun.style.display = "inline-block";
      themeIconMoon.style.display = "none";
      themeLabelText.textContent = "Blue-White";
      themeToggleBtn.setAttribute("aria-label", "Ganti ke tema terang Blue-White");
    } else {
      themeIconSun.style.display = "none";
      themeIconMoon.style.display = "inline-block";
      themeLabelText.textContent = "Blue-Black";
      themeToggleBtn.setAttribute("aria-label", "Ganti ke tema gelap Blue-Black");
    }
  }

  // Terapkan tema awal
  applyTheme(getPreferredTheme());

  themeToggleBtn.addEventListener("click", () => {
    const currentTheme = document.documentElement.getAttribute("data-theme") || "blue-white";
    const nextTheme = currentTheme === "blue-black" ? "blue-white" : "blue-black";
    applyTheme(nextTheme);
  });

  // 2. Format Detik ke Menit:Detik
  function formatDuration(seconds) {
    if (!seconds || isNaN(seconds) || seconds < 0) return "00:00";
    const sec = Math.floor(seconds);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  // 3. Tampilkan Toast Notifikasi
  let toastTimer = null;
  function showToast(message) {
    if (toastTimer) clearTimeout(toastTimer);
    toastNotification.textContent = message;
    toastNotification.classList.add("show");
    toastTimer = setTimeout(() => {
      toastNotification.classList.remove("show");
    }, 2800);
  }

  // 4. Pengendalian Status UI (Empty, Loading, Error, Result)
  function setUiState(state) {
    emptyState.style.display = state === "empty" ? "block" : "none";
    loadingState.style.display = state === "loading" ? "block" : "none";
    errorState.style.display = state === "error" ? "flex" : "none";
    resultState.style.display = state === "result" ? "block" : "none";

    const isBusy = state === "loading";
    submitBtn.disabled = isBusy;
    if (isBusy) {
      submitBtnText.textContent = "Memproses...";
    } else {
      submitBtnText.textContent = "Konversi Video";
    }
  }

  function updateLoadingStep(stepNum, message) {
    loadingMsg.textContent = message;
    [step1, step2, step3].forEach((el, index) => {
      const idx = index + 1;
      el.classList.remove("active", "done");
      if (idx < stepNum) {
        el.classList.add("done");
      } else if (idx === stepNum) {
        el.classList.add("active");
      }
    });
  }

  // 5. Interaksi Input Teks
  function toggleClearButton() {
    clearBtn.style.display = urlInput.value.trim() ? "inline-flex" : "none";
  }

  urlInput.addEventListener("input", toggleClearButton);

  clearBtn.addEventListener("click", () => {
    urlInput.value = "";
    toggleClearButton();
    urlInput.focus();
    setUiState("empty");
  });

  pasteBtn.addEventListener("click", async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text) {
          urlInput.value = text.trim();
          toggleClearButton();
          urlInput.focus();
        }
      } else {
        showToast("Fitur papan klip otomatis tidak didukung browser ini.");
      }
    } catch {
      showToast("Izin akses papan klip ditolak oleh peramban.");
    }
  });

  // Contoh Tautan Cepat
  document.querySelectorAll(".chip-btn").forEach((chip) => {
    chip.addEventListener("click", () => {
      const url = chip.getAttribute("data-url");
      if (url) {
        urlInput.value = url;
        toggleClearButton();
        triggerConversion();
      }
    });
  });

  // 6. Pengiriman Formulir Konversi
  async function triggerConversion() {
    const rawUrl = urlInput.value.trim();
    if (!rawUrl) {
      urlInput.focus();
      showToast("Silakan masukkan tautan YouTube terlebih dahulu.");
      return;
    }

    const selectedFormat = (
      document.querySelector('input[name="format"]:checked')?.value || "mp3"
    ).toLowerCase();
    const selectedProvider = providerSelect.value || "auto";

    setUiState("loading");
    updateLoadingStep(1, "Mengekstrak dan memvalidasi ID video...");

    try {
      // Langkah 1 selesai, lanjut langkah 2
      setTimeout(() => {
        updateLoadingStep(2, "Mengirim permintaan konversi ke penyedia media...");
      }, 500);

      const response = await fetch("/api/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: rawUrl,
          format: selectedFormat,
          provider: selectedProvider,
        }),
      });

      updateLoadingStep(3, "Memverifikasi tautan berkas asli...");

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Gagal mengonversi video. Silakan periksa kembali tautan.");
      }

      // Render Hasil secara Aman (Mencegah XSS)
      renderResult(data);
      setUiState("result");
    } catch (err) {
      console.error("Gagal melakukan konversi:", err);
      errorText.textContent = err.message || "Terjadi kesalahan tidak terduga saat memproses video.";
      setUiState("error");
    }
  }

  function renderResult(data) {
    activeDownloadUrl = data.directUrl || "";

    // Set thumbnail dengan aman
    resultThumb.src = data.thumbnail || `https://i.ytimg.com/vi/${data.videoId}/hqdefault.jpg`;
    resultThumb.alt = `Thumbnail untuk ${data.title}`;

    // Set durasi
    resultDuration.textContent = formatDuration(data.duration);

    // Set judul (menggunakan textContent untuk mencegah XSS)
    resultTitle.textContent = data.title || "Video YouTube";

    // Set format badge
    resultFormatBadge.textContent = data.format.toUpperCase();

    // Set ukuran berkas
    const sizeText = data.resolved?.fileSizeHuman || "Ukuran tidak diketahui";
    resultSizeBadge.textContent = sizeText;

    // Set provider badge
    resultProviderBadge.textContent = `Jalur: ${data.provider}`;

    // Set nama berkas
    const fileName = data.resolved?.filename || `${data.title}.${data.format}`;
    resultFileName.textContent = fileName;

    // Set tombol unduh langsung
    directDownloadLink.href = data.directUrl;
    directDownloadLink.setAttribute("download", fileName);

    // Set tombol unduh via proxy server
    const proxyUrl = `/api/download-proxy?url=${encodeURIComponent(data.directUrl)}&name=${encodeURIComponent(fileName)}`;
    proxyDownloadLink.href = proxyUrl;

    // Set info teknis
    techRootUrl.textContent = data.directUrl;
    techMime.textContent = data.resolved?.mimeType || "-";
    techBytes.textContent = data.resolved?.fileSize ? data.resolved.fileSize.toLocaleString("id-ID") : "-";
    techStatus.textContent = data.resolved?.verified
      ? "Berkas berhasil diverifikasi dan siap diunduh"
      : "Tautan aktif (tanpa pengecekan sampel byte)";
  }

  convertForm.addEventListener("submit", (e) => {
    e.preventDefault();
    triggerConversion();
  });

  retryBtn.addEventListener("click", () => {
    triggerConversion();
  });

  // 7. Salin Tautan ke Papan Klip
  copyUrlBtn.addEventListener("click", async () => {
    if (!activeDownloadUrl) {
      showToast("Tautan unduhan belum tersedia.");
      return;
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(activeDownloadUrl);
        showToast("Tautan unduhan berhasil disalin ke papan klip.");
      } else {
        // Fallback untuk lingkungan terbatas
        const tempInput = document.createElement("input");
        tempInput.value = activeDownloadUrl;
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand("copy");
        document.body.removeChild(tempInput);
        showToast("Tautan unduhan berhasil disalin.");
      }
    } catch {
      showToast("Gagal menyalin tautan secara otomatis.");
    }
  });
});
