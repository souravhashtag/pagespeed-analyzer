// server.js
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import lighthouse from "lighthouse";
import chromeLauncher from "chrome-launcher";
import morgan from "morgan";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

// Serve static files
app.use(express.static(path.join(__dirname, "public")));
app.use("/reports", express.static(path.join(__dirname, "reports")));

// Helper to pick numeric/display metrics
function pickMetric(audit, fallbackKey) {
  if (!audit) return null;
  return audit.displayValue || (audit[fallbackKey] !== undefined ? audit[fallbackKey] : audit.numericValue) || null;
}

// API endpoint
app.post("/api/analyze", async (req, res) => {
  const url = req.body.url;
  const mode = req.body.mode === "desktop" ? "desktop" : "mobile";

  if (!url) return res.status(400).json({ ok: false, error: "url is required" });

  let chrome = null;
  try {
    // Launch headless Chrome
    chrome = await chromeLauncher.launch({
      chromeFlags: [
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        "--no-zygote",
        "--no-first-run"
      ]
    });

    const flags = {
      logLevel: "info",
      output: "json",
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"], // v13 fix
      port: chrome.port,
      emulatedFormFactor: mode
    };

    const runnerResult = await lighthouse(url, flags);

    // Parse report
    let report;
    try {
      report = typeof runnerResult.report === "string" ? JSON.parse(runnerResult.report) : runnerResult.report || runnerResult.lhr;
    } catch (e) {
      report = runnerResult.lhr || runnerResult.report;
    }

    const lhr = runnerResult.lhr || report;

    // Categories
    const categories = {};
    for (const k in lhr.categories) {
      categories[k] = Math.round((lhr.categories[k].score || 0) * 100);
    }

    // Core metrics
    const audits = lhr.audits || {};
    const metrics = {
      fcp: pickMetric(audits["first-contentful-paint"], "numericValue"),
      lcp: pickMetric(audits["largest-contentful-paint"], "numericValue"),
      tbt: pickMetric(audits["total-blocking-time"], "numericValue"),
      cls: pickMetric(audits["cumulative-layout-shift"], "numericValue"),
      speedIndex: pickMetric(audits["speed-index"], "numericValue")
    };

    // Screenshot thumbnail
    let screenshotData = null;
    if (audits["final-screenshot"]?.details?.data) {
      screenshotData = audits["final-screenshot"].details.data;
    } else if (audits["screenshot-thumbnails"]?.details?.items?.length) {
      screenshotData = audits["screenshot-thumbnails"].details.items[0].data;
    }

    // Build audits list: fail, warn, pass
    const auditList = { fail: [], warn: [], pass: [] };
    for (const key in audits) {
      const a = audits[key];
      if (!a || a.scoreDisplayMode === "notApplicable" || a.scoreDisplayMode === "manual") continue;

      const score = a.score;
      const group = (score === 0) ? "fail" : (score > 0 && score < 1 ? "warn" : (score === 1 ? "pass" : "warn"));

      const item = {
        id: key,
        title: a.title || a.name || key,
        description: a.description || "",
        score: (typeof score === "number") ? score : (a.score === true ? 1 : 0),
        numericValue: a.numericValue ?? null,
        displayValue: a.displayValue ?? null,
        helpText: a.helpText ?? null,
        details: a.details ?? null,
        helpUrl: a.helpUrl ?? null
      };

      if (group === "fail") auditList.fail.push(item);
      else if (group === "warn") auditList.warn.push(item);
      else auditList.pass.push(item);
    }

    // Save report JSON
    const outDir = path.join(__dirname, "reports");
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
    const filename = `lhr-${Date.now()}.json`;
    fs.writeFileSync(path.join(outDir, filename), JSON.stringify(report, null, 2));

    await chrome.kill();

    return res.json({
      ok: true,
      url,
      categories,
      metrics,
      audits: auditList,
      screenshot: screenshotData,
      reportUrl: `/reports/${filename}`
    });
  } catch (err) {
    if (chrome) await chrome.kill();
    console.error("Analyze error:", err);
    return res.status(500).json({ ok: false, error: (err && err.message) ? err.message : "Analyze failed" });
  }
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
