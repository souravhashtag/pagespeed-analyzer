document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("form");
  const loader = document.getElementById("loader");
  const progressContainer = document.getElementById("progressContainer");
  const progressBar = document.getElementById("progressBar");
  const reportSection = document.getElementById("report");
  const errorBox = document.getElementById("error");

  const catPerformance = document.getElementById("cat-performance");
  const catAccessibility = document.getElementById("cat-accessibility");
  const catBest = document.getElementById("cat-best-practices");
  const catSeo = document.getElementById("cat-seo");
  const gScore = document.getElementById("gScore");

  const mFCP = document.getElementById("mFCP");
  const mLCP = document.getElementById("mLCP");
  const mTBT = document.getElementById("mTBT");
  const mCLS = document.getElementById("mCLS");
  const mSI = document.getElementById("mSI");

  const screenshot = document.getElementById("screenshot");
  const downloadReport = document.getElementById("downloadReport");

  const issuesFail = document.getElementById("issuesFail");
  const issuesWarn = document.getElementById("issuesWarn");
  const issuesPass = document.getElementById("issuesPass");

  function setRing(elSelector, value) {
    const root = document.querySelector(`[data-key="${elSelector}"]`);
    if (!root) return;
    const progressPath = root.querySelector(".progress");
    const displayNum = root.querySelector(".ringNum");
    displayNum.textContent = value;
    const pct = Math.max(0, Math.min(100, Number(value) || 0));
    progressPath.setAttribute("stroke-dasharray", `${pct},100`);
    const color = pct >= 90 ? "#10b981" : pct >= 50 ? "#f59e0b" : "#ef4444";
    progressPath.style.stroke = color;
    displayNum.style.color = color;
  }

  function setGauge(score) {
    const s = Number(score) || 0;
    gScore.textContent = s;
    const circle = document.querySelector(".g-progress");
    const circ = 339.292;
    const filled = (s / 100) * circ;
    circle.setAttribute("stroke-dasharray", `${filled} ${circ - filled}`);
    circle.style.stroke = s >= 90 ? "#10b981" : s >= 50 ? "#f59e0b" : "#ef4444";
  }

  function clearIssues() {
    issuesFail.innerHTML = "";
    issuesWarn.innerHTML = "";
    issuesPass.innerHTML = "";
  }

  // BEAUTIFUL ACCORDION RENDERER (exactly like PageSpeed Insights)
  function renderIssue(container, item, type) {
    const root = document.createElement("div");
    root.className = `audit-item ${type}`;

    const header = document.createElement("div");
    header.className = "audit-header";
    header.setAttribute("role", "button");
    header.setAttribute("tabindex", "0");

    const valueEl = document.createElement("div");
    valueEl.className = "audit-value";
    valueEl.textContent = item.displayValue || "";

    const titleEl = document.createElement("div");
    titleEl.className = "audit-title";
    titleEl.textContent = item.title;

    const toggle = document.createElement("div");
    toggle.className = "audit-toggle";
    toggle.textContent = "+";

    header.appendChild(valueEl);
    header.appendChild(titleEl);
    header.appendChild(toggle);

    const content = document.createElement("div");
    content.className = "audit-content";

    const desc = document.createElement("div");
    desc.className = "audit-desc";

    // === 1. SMART DESCRIPTION PARSING (Handles Markdown + Clean URLs) ===
    let text = (item.description || "").trim();

    // Fix: Remove trailing punctuation that breaks URLs: ) ] . , 
    text = text.replace(/[\]\)\.,;]+$/g, "");

    // Handle Markdown links: [text](url) → convert to real <a> tags
    text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s\)]+)\)/g, (match, label, url) => {
        return `<a href="${url}" target="_blank" rel="noopener" style="color:#60a5fa;text-decoration:underline;">${label}</a>`;
    });

    // Convert any remaining raw HTTPS URLs to clickable links
    text = text.replace(/(https?:\/\/[^\s<>"\]\[\(\)]+)/g, (url) => {
        return `<a href="${url}" target="_blank" rel="noopener" style="color:#60a5fa;text-decoration:underline;">${url}</a>`;
    });

    desc.innerHTML = text;
    content.appendChild(desc);

    // === 2. OFFENDING FILES / IMAGES (Clickable + Thumbnails) ===
    if (item.details?.items?.length > 0) {
        const list = document.createElement("ul");
        list.style.margin = "16px 0 8px";
        list.style.paddingLeft = "0";
        list.style.listStyle = "none";

        item.details.items.slice(0, 12).forEach(file => {
        const li = document.createElement("li");
        li.style.display = "flex";
        li.style.alignItems = "center";
        li.style.gap = "12px";
        li.style.margin = "10px 0";
        li.style.fontSize = "13.5px";
        li.style.fontFamily = "ui-monospace, monospace";

        // Image thumbnail
        if (file.url && /\.(jpe?g|png|gif|webp|avif|svg)/i.test(file.url)) {
            const img = document.createElement("img");
            img.src = file.url;
            img.alt = "Preview";
            img.style.width = "64px";
            img.style.height = "64px";
            img.style.objectFit = "cover";
            img.style.borderRadius = "8px";
            img.style.boxShadow = "0 2px 10px rgba(0,0,0,0.4)";
            li.appendChild(img);
        }

        // Clickable URL + savings
        if (file.url) {
            const a = document.createElement("a");
            a.href = file.url;
            a.target = "_blank";
            a.rel = "noopener";
            a.textContent = file.url;
            a.style.color = "#93c5fd";
            a.style.textDecoration = "underline";
            a.style.wordBreak = "break-all";
            a.style.maxWidth = "calc(100% - 80px)";

            if (file.wastedBytes) {
            a.textContent += ` → saves ${(file.wastedBytes / 1024).toFixed(1)} KB`;
            }

            li.appendChild(a);
        }

        list.appendChild(li);
        });

        if (item.details.items.length > 12) {
        const more = document.createElement("li");
        more.textContent = `… and ${item.details.items.length - 12} more items`;
        more.style.color = "#94a3b8";
        more.style.fontStyle = "italic";
        more.style.marginTop = "8px";
        list.appendChild(more);
        }

        content.appendChild(list);
    }

    // === 3. Official "Learn more" link ===
    if (item.helpUrl) {
        const learn = document.createElement("div");
        learn.style.marginTop = "14px";
        const a = document.createElement("a");
        a.href = item.helpUrl;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "Learn more";
        a.style.color = "#60a5fa";
        a.style.fontWeight = "600";
        a.style.textDecoration = "underline";
        learn.appendChild(a);
        content.appendChild(learn);
    }

    root.appendChild(header);
    root.appendChild(content);
    container.appendChild(root);

    // Toggle accordion
    const toggleFn = () => {
        const expanded = root.classList.toggle("expanded");
        toggle.textContent = expanded ? "−" : "+";
        content.style.maxHeight = expanded ? content.scrollHeight + "px" : "0";
    };

    header.addEventListener("click", toggleFn);
    header.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleFn();
        }
    });
    }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorBox.classList.add("hidden");
    reportSection.classList.add("hidden");
    loader.classList.remove("hidden");
    progressContainer.classList.remove("hidden");
    progressBar.style.width = "0%";

    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 7;
      progress = Math.min(progress, 98);
      progressBar.style.width = progress + "%";
    }, 300);

    const url = document.getElementById("url").value.trim();
    const mode = document.getElementById("mode").value;

    try {
      const resp = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, mode })
      });
      const data = await resp.json();
      console.log(data);
      clearInterval(interval);
      progressBar.style.width = "100%";
      setTimeout(() => progressContainer.classList.add("hidden"), 500);
      loader.classList.add("hidden");

      if (!data.ok) {
        errorBox.classList.remove("hidden");
        errorBox.textContent = data.error || "Failed";
        return;
      }

      // Scores
      setRing("performance", data.categories.performance);
      setRing("accessibility", data.categories.accessibility);
      setRing("best-practices", data.categories["best-practices"]);
      setRing("seo", data.categories.seo);

      catPerformance.textContent = data.categories.performance;
      catAccessibility.textContent = data.categories.accessibility;
      catBest.textContent = data.categories["best-practices"];
      catSeo.textContent = data.categories.seo;

      setGauge(data.categories.performance);

      // Metrics
      mFCP.textContent = data.metrics.fcp || "—";
      mLCP.textContent = data.metrics.lcp || "—";
      mTBT.textContent = data.metrics.tbt || "—";
      mCLS.textContent = data.metrics.cls || "—";
      mSI.textContent = data.metrics.speedIndex || "—";

      // Screenshot & Report
      if (data.screenshot) screenshot.style.backgroundImage = `url(${data.screenshot})`;
      downloadReport.href = data.reportUrl;

      // Render Audits with Beautiful Accordion
      clearIssues();
      (data.audits.fail || []).forEach(i => renderIssue(issuesFail, i, "fail"));
      (data.audits.warn || []).forEach(i => renderIssue(issuesWarn, i, "warn"));
      (data.audits.pass || []).forEach(i => renderIssue(issuesPass, i, "pass"));

      // UPDATE PASSED AUDITS COUNT IN THE HEADER
      const passedCount = data.audits.pass?.length || 0;
      document.getElementById("passedCount").textContent = `(${passedCount})`;

      reportSection.classList.remove("hidden");

    } catch (err) {
      clearInterval(interval);
      progressContainer.classList.add("hidden");
      loader.classList.add("hidden");
      errorBox.classList.remove("hidden");
      errorBox.textContent = "Network error";
    }
  });
});