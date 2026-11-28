/**
 * MediaDownloader - Logika Aplikasi Klien
 * Mendukung YouTube, TikTok, Instagram, dan Scribd PDF dengan deteksi otomatis,
 * tema Blue-White / Blue-Black, serta perlindungan XSS melalui textContent.
 *
 * Pengembang Website: ByFthnXcode
 */

document.addEventListener("DOMContentLoaded", () => {
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const themeIconSun = document.getElementById("themeIconSun");
  const themeIconMoon = document.getElementById("themeIconMoon");
  const themeLabelText = document.getElementById("themeLabelText");

  const platformTabs = document.querySelectorAll(".platform-tab");
  const convertForm = document.getElementById("convertForm");
  const urlInput = document.getElementById("urlInput");
  const urlInputLabel = document.getElementById("urlInputLabel");
  const pasteBtn = document.getElementById("pasteBtn");
  const clearBtn = document.getElementById("clearBtn");
  const submitBtn = document.getElementById("submitBtn");
  const submitBtnText = document.getElementById("submitBtnText");
  const optionsGrid = document.getElementById("optionsGrid");
  const formatFieldset = document.getElementById("formatFieldset");
  const scribdFormatFieldset = document.getElementById("scribdFormatFieldset");
  const providerFieldset = document.getElementById("providerFieldset");
  const providerSelect = document.getElementById("providerSelect");
  const platformNote = document.getElementById("platformNote");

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
  const resultThumbPlaceholder = document.getElementById("resultThumbPlaceholder");
  const thumbPlaceholderLabel = document.getElementById("thumbPlaceholderLabel");
  const resultDuration = document.getElementById("resultDuration");
  const resultTitle = document.getElementById("resultTitle");
  const resultPlatformBadge = document.getElementById("resultPlatformBadge");
  const resultFormatBadge = document.getElementById("resultFormatBadge");
  const resultSizeBadge = document.getElementById("resultSizeBadge");
  const resultProviderBadge = document.getElementById("resultProviderBadge");
  const resultFileName = document.getElementById("resultFileName");
  const directDownloadLink = document.getElementById("directDownloadLink");
  const proxyDownloadLink = document.getElementById("proxyDownloadLink");
  const copyUrlBtn = document.getElementById("copyUrlBtn");
  const extraItemsBox = document.getElementById("extraItemsBox");
  const extraItemsList = document.getElementById("extraItemsList");

  const techRootUrl = document.getElementById("techRootUrl");
  const techMime = document.getElementById("techMime");
  const techBytes = document.getElementById("techBytes");
  const techStatus = document.getElementById("techStatus");
  const toastNotification = document.getElementById("toastNotification");

  let activePlatform = "youtube";
  let activeDownloadUrl = "";

  const PLATFORM_CONFIG = {
    youtube: {
      label: "Tautan YouTube atau Video ID",
      placeholder: "Contoh: https://www.youtube.com/watch?v=... atau ID video",
      btnText: "Konversi Video YouTube",
      showFormat: true,
      showProvider: true,
      defaultFormat: "mp3",
      note: "",
    },
    tiktok: {
      label: "Tautan Video atau Slide TikTok",
      placeholder: "Contoh: https://www.tiktok.com/@user/video/... atau https://vt.tiktok.com/...",
      btnText: "Unduh Media TikTok",
      showFormat: true,
      showProvider: false,
      defaultFormat: "mp4",
      note: "Mendukung video HD tanpa watermark, slide foto, dan ekstraksi audio MP3.",
    },
    instagram: {
      label: "Tautan Postingan atau Reels Instagram",
      placeholder: "Contoh: https://www.instagram.com/reel/... atau https://www.instagram.com/p/...",
      btnText: "Unduh Media Instagram",
      showFormat: false,
      showProvider: false,
      defaultFormat: "mp4",
      note: "Mendukung Reels, Video, Foto, dan Carousel dari akun Instagram publik.",
    },
    scribd: {
      label: "Tautan Dokumen Scribd atau ID Dokumen",
      placeholder: "Contoh: https://www.scribd.com/document/355265952/Sample-PDF",
      btnText: "Unduh Dokumen Scribd",
      showFormat: false,
      showScribdFormat: true,
      showProvider: false,
      defaultFormat: "pdf",
      note: "Format PDF memakai Pratinjau Penuh Mode Scroll (hvduong2k5/scribd-extension) + skrip cetak PDF bersih. Format Word (.doc) dan TXT memakai SlidesGrabber untuk dokumen berbasis teks.",
    },
  };

  // 1. Pengelolaan Tema: Blue-White dan Blue-Black
  function getPreferredTheme() {
    const saved = localStorage.getItem("ytdl_theme");
    if (saved === "blue-white" || saved === "blue-black") {
      return saved;
    }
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

  applyTheme(getPreferredTheme());

  themeToggleBtn.addEventListener("click", () => {
    const currentTheme = document.documentElement.getAttribute("data-theme") || "blue-white";
    applyTheme(currentTheme === "blue-black" ? "blue-white" : "blue-black");
  });

  // 2. Pengelolaan Tab Platform & Deteksi Otomatis URL
  function setActivePlatform(platform, updateDefaultFormat = true) {
    if (!PLATFORM_CONFIG[platform]) return;
    activePlatform = platform;
    const cfg = PLATFORM_CONFIG[platform];

    platformTabs.forEach((tab) => {
      const isSelected = tab.getAttribute("data-platform") === platform;
      tab.setAttribute("aria-selected", isSelected ? "true" : "false");
    });

    urlInputLabel.textContent = cfg.label;
    urlInput.placeholder = cfg.placeholder;
    if (!submitBtn.disabled) {
      submitBtnText.textContent = cfg.btnText;
    }

    formatFieldset.style.display = cfg.showFormat ? "block" : "none";
    scribdFormatFieldset.style.display = cfg.showScribdFormat ? "block" : "none";
    providerFieldset.style.display = cfg.showProvider ? "block" : "none";
    optionsGrid.style.display =
      cfg.showFormat || cfg.showScribdFormat || cfg.showProvider ? "grid" : "none";
    optionsGrid.style.gridTemplateColumns = cfg.showFormat && cfg.showProvider ? "" : "1fr";

    if (cfg.note) {
      platformNote.textContent = cfg.note;
      platformNote.style.display = "block";
    } else {
      platformNote.style.display = "none";
    }

    if (updateDefaultFormat && cfg.showFormat) {
      const targetRadio = document.querySelector(`input[name="format"][value="${cfg.defaultFormat}"]`);
      if (targetRadio) targetRadio.checked = true;
    }
  }

  function detectClientPlatform(val) {
    const s = val.trim().toLowerCase();
    if (!s) return null;
    if (s.includes("tiktok.com")) return "tiktok";
    if (s.includes("instagram.com") || s.includes("instagr.am")) return "instagram";
    if (s.includes("scribd.com")) return "scribd";
    if (s.includes("youtube.com") || s.includes("youtu.be")) return "youtube";
    return null;
  }

  platformTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const p = tab.getAttribute("data-platform");
      setActivePlatform(p, true);
      urlInput.focus();
    });
  });

  setActivePlatform("youtube", true);

  // 3. Helper Durasi & Toast
  function formatDuration(seconds) {
    if (!seconds || isNaN(seconds) || seconds <= 0) return "";
    const sec = Math.floor(seconds);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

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
    submitBtnText.textContent = isBusy
      ? "Memproses..."
      : PLATFORM_CONFIG[activePlatform].btnText;
  }

  function updateLoadingStep(stepNum, message) {
    loadingMsg.textContent = message;
    [step1, step2, step3].forEach((el, index) => {
      const idx = index + 1;
      el.classList.remove("active", "done");
      if (idx < stepNum) el.classList.add("done");
      else if (idx === stepNum) el.classList.add("active");
    });
  }

  // 5. Interaksi Input Teks
  function toggleClearButton() {
    const val = urlInput.value.trim();
    clearBtn.style.display = val ? "inline-flex" : "none";
    const detected = detectClientPlatform(val);
    if (detected && detected !== activePlatform) {
      setActivePlatform(detected, true);
    }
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
      const platform = chip.getAttribute("data-platform");
      if (platform) setActivePlatform(platform, true);
      if (url) {
        urlInput.value = url;
        toggleClearButton();
        triggerConversion();
      }
    });
  });

  // 6. Pengiriman Permintaan Konversi
  async function triggerConversion() {
    const rawUrl = urlInput.value.trim();
    if (!rawUrl) {
      urlInput.focus();
      showToast("Silakan masukkan tautan media terlebih dahulu.");
      return;
    }

    const detected = detectClientPlatform(rawUrl);
    const targetPlatform = detected || activePlatform;
    if (detected && detected !== activePlatform) {
      setActivePlatform(detected, false);
    }

    const selectedFormat = (
      targetPlatform === "scribd"
        ? document.querySelector('input[name="scribdFormat"]:checked')?.value || "pdf"
        : document.querySelector('input[name="format"]:checked')?.value ||
          PLATFORM_CONFIG[targetPlatform].defaultFormat
    ).toLowerCase();
    const selectedProvider = providerSelect.value || "auto";

    setUiState("loading");
    updateLoadingStep(1, `Memvalidasi tautan ${targetPlatform.toUpperCase()}...`);

    try {
      setTimeout(() => {
        if (loadingState.style.display === "block") {
          updateLoadingStep(2, "Menghubungi penyedia untuk mengambil media...");
        }
      }, 450);

      const response = await fetch("/api/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: rawUrl,
          platform: targetPlatform,
          format: selectedFormat,
          provider: selectedProvider,
        }),
      });

      updateLoadingStep(3, "Memverifikasi tautan unduh langsung...");
      const rawText = await response.text();
      let data = null;
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(
          `Server penyedia sedang sibuk atau tidak merespons dengan benar (HTTP ${response.status}). Silakan coba format lain atau ulangi beberapa saat lagi.`
        );
      }

      if (!response.ok || !data || !data.success) {
        throw new Error(data?.error || "Gagal memproses tautan. Periksa kembali URL Anda.");
      }

      renderResult(data);
      setUiState("result");
    } catch (err) {
      console.error("Gagal memproses:", err);
      errorText.textContent = err.message || "Terjadi kesalahan tidak terduga saat memproses media.";
      setUiState("error");
    }
  }

  let activeBlobUrl = "";

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function buildScribdBlobUrl(title, pages, fmt) {
    if (activeBlobUrl) {
      URL.revokeObjectURL(activeBlobUrl);
      activeBlobUrl = "";
    }
    let blob;
    if (fmt === "txt") {
      const textBody = `${title}\n\n${pages
        .map((p, i) => `--- Halaman ${i + 1} ---\n\n${p}`)
        .join("\n\n")}`;
      blob = new Blob([textBody], { type: "text/plain;charset=utf-8" });
    } else {
      const safeTitle = escapeHtml(title);
      const htmlPages = pages
        .map((p, i) => `<h2>Halaman ${i + 1}</h2><p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
        .join("\n");
      const docHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${safeTitle}</title></head><body><h1>${safeTitle}</h1>${htmlPages}</body></html>`;
      blob = new Blob([docHtml], { type: "application/msword" });
    }
    activeBlobUrl = URL.createObjectURL(blob);
    return activeBlobUrl;
  }

  function renderResult(data) {
    activeDownloadUrl = data.directUrl || "";

    // Thumbnail atau placeholder (aman tanpa broken image)
    if (data.thumbnail) {
      resultThumb.src = data.thumbnail;
      resultThumb.alt = `Thumbnail untuk ${data.title}`;
      resultThumb.style.display = "block";
      resultThumbPlaceholder.style.display = "none";
    } else {
      resultThumb.removeAttribute("src");
      resultThumb.style.display = "none";
      thumbPlaceholderLabel.textContent =
        data.platform === "scribd"
          ? `DOKUMEN ${(data.format || "PDF").toUpperCase()}`
          : (data.format || "MEDIA").toUpperCase();
      resultThumbPlaceholder.style.display = "flex";
    }

    const durText = formatDuration(data.duration);
    if (durText) {
      resultDuration.textContent = durText;
      resultDuration.style.display = "inline-block";
    } else {
      resultDuration.style.display = "none";
    }

    // Semua teks memakai textContent untuk mencegah XSS
    resultTitle.textContent = data.title || "Media Siap Unduh";
    resultPlatformBadge.textContent = (data.platform || "media").toUpperCase();
    resultFormatBadge.textContent = (data.format || "file").toUpperCase();
    resultSizeBadge.textContent = data.resolved?.fileSizeHuman || "Tersedia";
    resultProviderBadge.textContent = `Jalur: ${data.provider || "-"}`;

    const fileName = data.resolved?.filename || `${data.title || "media"}.${data.format || "bin"}`;
    resultFileName.textContent = fileName;

    const directLabelSpan = directDownloadLink.querySelector("span");
    if (directLabelSpan) {
      directLabelSpan.textContent = data.primaryLabel || "Unduh Berkas Langsung";
    }

    // Jika hasil berupa halaman teks dari SlidesGrabber (Word .doc / TXT)
    if (Array.isArray(data.pages) && data.pages.length > 0 && !data.directUrl) {
      const blobUrl = buildScribdBlobUrl(data.title || "Scribd Document", data.pages, data.format);
      directDownloadLink.href = blobUrl;
      directDownloadLink.removeAttribute("target");
      directDownloadLink.setAttribute("download", fileName);
      proxyDownloadLink.style.display = "none";
      copyUrlBtn.style.display = "none";
      techRootUrl.textContent = "Dibangun lokal di browser (SlidesGrabber)";
    } else {
      directDownloadLink.href = data.directUrl;
      directDownloadLink.setAttribute("target", "_blank");
      if (data.disableProxy) {
        directDownloadLink.removeAttribute("download");
        proxyDownloadLink.style.display = "none";
      } else {
        directDownloadLink.setAttribute("download", fileName);
        const proxyUrl = `/api/download-proxy?url=${encodeURIComponent(data.directUrl)}&name=${encodeURIComponent(fileName)}`;
        proxyDownloadLink.href = proxyUrl;
        proxyDownloadLink.style.display = "inline-flex";
      }
      copyUrlBtn.style.display = "inline-flex";
      techRootUrl.textContent = data.directUrl;
    }

    // Render item tambahan (slide foto TikTok, carousel Instagram, embed Scribd, audio TikTok)
    extraItemsList.textContent = "";
    const extras = Array.isArray(data.extraItems) ? [...data.extraItems] : [];
    if (data.audioUrl && data.format !== "mp3") {
      extras.push({ label: "Unduh Audio MP3 Saja", url: data.audioUrl, format: "mp3" });
    }

    if (extras.length > 0 || data.platform === "scribd") {
      extras.forEach((item) => {
        const a = document.createElement("a");
        a.className = "extra-item-link";
        a.href = item.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = item.label || "Buka Tautan";
        extraItemsList.appendChild(a);
      });

      if (data.platform === "scribd") {
        const cleanPrintScript =
          `(async()=>{const pages=[...document.querySelectorAll('.outer_page,.document_page')];if(pages.length){for(const p of pages){p.scrollIntoView({behavior:'instant'});await new Promise(r=>setTimeout(r,250));}pages[0].scrollIntoView({behavior:'instant'});}else{const s=document.querySelector('.document_scroller');let prev=-1;for(let i=0;i<120;i++){const cur=s?s.scrollTop:window.scrollY;if(cur===prev)break;prev=cur;if(s)s.scrollBy(0,1200);else window.scrollBy(0,1200);await new Promise(r=>setTimeout(r,150));}if(s)s.scrollTop=0;else window.scrollTo(0,0);}await new Promise(r=>setTimeout(r,800));document.querySelectorAll('.document_scroller').forEach(e=>e.classList.remove('document_scroller'));document.querySelectorAll('.toolbar_drop,#toolbar_drop,.mobile_overlay,#mobile_overlay').forEach(e=>e.remove());const st=document.createElement('style');st.textContent='.outer_page,.document_page,.page,.page_content{margin:0!important;padding:0!important;border:none!important;box-shadow:none!important;page-break-after:always!important;break-after:page!important}.page_divider,.divider{display:none!important}@media print{body{margin:0!important}nav,header,footer,aside,.ad{display:none!important}}';document.head.appendChild(st);setTimeout(()=>window.print(),300);})();`;

        const bookmarkletLink = document.createElement("a");
        bookmarkletLink.className = "extra-item-link";
        bookmarkletLink.href = `javascript:${encodeURIComponent(cleanPrintScript)}`;
        bookmarkletLink.textContent = "Bookmarklet Cetak PDF (Tarik ke Bookmarks Bar)";
        bookmarkletLink.addEventListener("click", (ev) => {
          ev.preventDefault();
          showToast("Tarik (drag) tombol ini ke Bookmarks Bar, lalu klik 1x saat tab Scribd sudah terbuka.");
        });
        extraItemsList.appendChild(bookmarkletLink);

        const printScriptBtn = document.createElement("button");
        printScriptBtn.type = "button";
        printScriptBtn.className = "extra-item-link";
        printScriptBtn.textContent = "Salin Skrip Cetak PDF Bersih";
        printScriptBtn.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(cleanPrintScript);
            showToast("Skrip disalin! Buka Pratinjau Penuh, tekan F12 > Console, tempel lalu Enter untuk Save as PDF.");
          } catch {
            showToast("Gagal menyalin skrip otomatis ke papan klip.");
          }
        });
        extraItemsList.appendChild(printScriptBtn);
      }

      extraItemsBox.style.display = "block";
    } else {
      extraItemsBox.style.display = "none";
    }

    techMime.textContent = data.resolved?.mimeType || "-";
    techBytes.textContent = data.resolved?.fileSize
      ? `${data.resolved.fileSize.toLocaleString("id-ID")} bytes`
      : "Tidak dilaporkan oleh server asal";
    techStatus.textContent = data.resolved?.verified
      ? "Berkas terverifikasi dan siap diunduh"
      : "Tautan aktif";
  }

  convertForm.addEventListener("submit", (e) => {
    e.preventDefault();
    triggerConversion();
  });

  retryBtn.addEventListener("click", () => {
    triggerConversion();
  });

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
