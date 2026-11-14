import { spawn } from "node:child_process";

async function isServerRunning(port = 3000) {
  try {
    const res = await fetch(`http://localhost:${port}/api/health`, {
      signal: AbortSignal.timeout(1000),
    });
    return res.status === 200;
  } catch {
    return false;
  }
}

async function runAudit() {
  console.log("=== SECURITY AUDIT TEST SUITE ===");
  let serverProcess = null;

  // Cek apakah server sudah aktif, jika belum aktifkan otomatis
  const running = await isServerRunning(3000);
  if (!running) {
    console.log("Memulai server lokal untuk pengujian keamanan...");
    serverProcess = spawn("node", ["server.js"], {
      stdio: "pipe",
      env: { ...process.env, PORT: "3000" },
    });

    // Tunggu hingga server siap
    let ready = false;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 300));
      if (await isServerRunning(3000)) {
        ready = true;
        break;
      }
    }
    if (!ready) {
      if (serverProcess) serverProcess.kill();
      throw new Error("Gagal menyalakan server lokal untuk pengujian.");
    }
  }

  let passed = 0;
  let total = 0;

  async function check(name, testFn) {
    total++;
    try {
      await testFn();
      console.log(`  [PASS] ${name}`);
      passed++;
    } catch (e) {
      console.error(`  [FAIL] ${name}: ${e.message}`);
    }
  }

  try {
    // 1. SSRF via /api/convert
    await check("SSRF input rejection in /api/convert", async () => {
      const r = await fetch("http://localhost:3000/api/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: "http://169.254.169.254/latest/meta-data" }),
      });
      if (r.status !== 400) throw new Error(`Expected 400, got ${r.status}`);
    });

    // 2. SSRF metadata service via /api/download-proxy
    await check("SSRF block 169.254.169.254 in download-proxy", async () => {
      const r = await fetch("http://localhost:3000/api/download-proxy?url=http://169.254.169.254/");
      if (r.status !== 403) throw new Error(`Expected 403, got ${r.status}`);
    });

    // 3. SSRF localhost in download-proxy
    await check("SSRF block localhost in download-proxy", async () => {
      const r = await fetch("http://localhost:3000/api/download-proxy?url=http://127.0.0.1:3000/api/health");
      if (r.status !== 403) throw new Error(`Expected 403, got ${r.status}`);
    });

    // 4. SSRF private IP 10.0.0.1 in download-proxy
    await check("SSRF block private IP in download-proxy", async () => {
      const r = await fetch("http://localhost:3000/api/download-proxy?url=http://10.0.0.1/");
      if (r.status !== 403) throw new Error(`Expected 403, got ${r.status}`);
    });

    // 5. Arbitrary domain in download-proxy
    await check("Arbitrary domain blocked in download-proxy", async () => {
      const r = await fetch("http://localhost:3000/api/download-proxy?url=https://attacker.org/malware.exe");
      if (r.status !== 403) throw new Error(`Expected 403, got ${r.status}`);
    });

    // 6. Security Headers present
    await check("Security Headers on root response", async () => {
      const r = await fetch("http://localhost:3000/");
      const ctOptions = r.headers.get("x-content-type-options");
      const xFrame = r.headers.get("x-frame-options");
      const csp = r.headers.get("content-security-policy");
      if (ctOptions !== "nosniff") throw new Error("Missing X-Content-Type-Options: nosniff");
      if (xFrame !== "DENY") throw new Error("Missing X-Frame-Options: DENY");
      if (!csp || !csp.includes("default-src 'self'")) throw new Error("Missing or weak CSP");
    });

    // 7. Large payload DoS protection
    await check("Payload size limit (64kb limit enforcement)", async () => {
      const largeString = "A".repeat(70 * 1024);
      const r = await fetch("http://localhost:3000/api/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: largeString }),
      });
      if (r.status !== 413) throw new Error(`Expected 413 Payload Too Large, got ${r.status}`);
    });

    // 8. Rate Limiting enforcement
    await check("Rate Limiting on /api/convert", async () => {
      let got429 = false;
      for (let i = 0; i < 25; i++) {
        const r = await fetch("http://localhost:3000/api/convert", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: `invalid-url-${i}` }),
        });
        if (r.status === 429) {
          got429 = true;
          break;
        }
      }
      if (!got429) throw new Error("Rate limit did not trigger 429 within 25 requests");
    });

    console.log(`\nAudit completed: ${passed}/${total} checks passed.`);
  } finally {
    if (serverProcess) {
      serverProcess.kill();
    }
  }
}

runAudit();
