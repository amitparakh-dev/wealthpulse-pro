import { MF_MENU_GROUPS, ETF_MENU_GROUPS, INDIAN_BULLION_CITIES } from "./data/catalog.js";
import { loadSubcategoryData, findSubcategoryMeta, loadLiveIndiaBullion } from "./services/dataService.js";

let assetMode = "MF"; // "MF" | "ETF" | "BULLION"
let activeSubcategoryId = MF_MENU_GROUPS[0].subcategories[0].id;
let currentData = null;
let bullionData = null;
let currentSort = "3Y";
let quickFilter = "ALL";
let searchQuery = "";
let compareList = []; // up to 3 items
let activeModalItem = null;
let simMode = "SIP"; // "SIP" or "LUMPSUM"
let simAmount = 10000;

const el = {
  modeSwitcher: document.getElementById("modeSwitcher"),
  sidebarSectionLabel: document.getElementById("sidebarSectionLabel"),
  sidebarMenu: document.getElementById("sidebarMenu"),
  sourceNote: document.getElementById("sourceNote"),
  assetTypePill: document.getElementById("assetTypePill"),
  activeGroupBadge: document.getElementById("activeGroupBadge"),
  activeSubTitle: document.getElementById("activeSubTitle"),
  activeSubDesc: document.getElementById("activeSubDesc"),
  lastUpdated: document.getElementById("lastUpdated"),
  refreshBtn: document.getElementById("refreshBtn"),
  exportCsvBtn: document.getElementById("exportCsvBtn"),
  screenerView: document.getElementById("screenerView"),
  bullionView: document.getElementById("bullionView"),
  progressWrapper: document.getElementById("progressWrapper"),
  progressText: document.getElementById("progressText"),
  progressPercent: document.getElementById("progressPercent"),
  progressBar: document.getElementById("progressBar"),
  kpiBest3Y: document.getElementById("kpiBest3Y"),
  kpiBest3YName: document.getElementById("kpiBest3YName"),
  kpiBest5Y: document.getElementById("kpiBest5Y"),
  kpiBest5YName: document.getElementById("kpiBest5YName"),
  kpiLowestEr: document.getElementById("kpiLowestEr"),
  kpiLowestErName: document.getElementById("kpiLowestErName"),
  kpiTotalAum: document.getElementById("kpiTotalAum"),
  quickFilters: document.getElementById("quickFilters"),
  searchInput: document.getElementById("searchInput"),
  sortSelect: document.getElementById("sortSelect"),
  colNameHeader: document.getElementById("colNameHeader"),
  colPriceHeader: document.getElementById("colPriceHeader"),
  fundTableBody: document.getElementById("fundTableBody"),
  // Bullion elements
  gstToggle: document.getElementById("gstToggle"),
  dutySpreadInput: document.getElementById("dutySpreadInput"),
  fxSpotBadge: document.getElementById("fxSpotBadge"),
  goldChangePill: document.getElementById("goldChangePill"),
  silverChangePill: document.getElementById("silverChangePill"),
  gold24k10g: document.getElementById("gold24k10g"),
  gold24k1g: document.getElementById("gold24k1g"),
  gold22k10g: document.getElementById("gold22k10g"),
  gold22k1g: document.getElementById("gold22k1g"),
  gold18k10g: document.getElementById("gold18k10g"),
  gold18k1g: document.getElementById("gold18k1g"),
  silver1kg: document.getElementById("silver1kg"),
  silver10g: document.getElementById("silver10g"),
  cityRatesBody: document.getElementById("cityRatesBody"),
  bullionReturnsBody: document.getElementById("bullionReturnsBody"),
  calcMetal: document.getElementById("calcMetal"),
  calcWeight: document.getElementById("calcWeight"),
  calcMaking: document.getElementById("calcMaking"),
  calcSummary: document.getElementById("calcSummary"),
  // Compare & Modals
  compareTray: document.getElementById("compareTray"),
  compareCount: document.getElementById("compareCount"),
  compareNames: document.getElementById("compareNames"),
  clearCompareBtn: document.getElementById("clearCompareBtn"),
  openCompareBtn: document.getElementById("openCompareBtn"),
  compareBackdrop: document.getElementById("compareBackdrop"),
  compareModalBody: document.getElementById("compareModalBody"),
  closeCompareBtn: document.getElementById("closeCompareBtn"),
  modalBackdrop: document.getElementById("modalBackdrop"),
  modalRiskBadge: document.getElementById("modalRiskBadge"),
  modalTitle: document.getElementById("modalTitle"),
  modalSub: document.getElementById("modalSub"),
  modalBody: document.getElementById("modalBody"),
  closeModalBtn: document.getElementById("closeModalBtn")
};

function fmtINR(val, decimals = 0) {
  return "₹" + Number(val).toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function getRiskClass(risk) {
  const r = (risk || "").toLowerCase();
  if (r === "low") return "risk-low";
  if (r.includes("low to moderate")) return "risk-low-mod";
  if (r === "moderate") return "risk-mod";
  if (r.includes("moderately high")) return "risk-mod-high";
  if (r === "high") return "risk-high";
  return "risk-very-high";
}

function formatReturnPill(val) {
  if (val === null || val === undefined) return `<span class="ret-pill ret-na">N/A</span>`;
  let cls = "ret-mid";
  if (val >= 12) cls = "ret-high";
  else if (val < 0) cls = "ret-neg";
  const sign = val > 0 ? "+" : "";
  return `<span class="ret-pill ${cls}">${sign}${val.toFixed(2)}%</span>`;
}

function renderSidebar() {
  if (assetMode === "BULLION") {
    el.sidebarSectionLabel.textContent = "India Bullion & Precious Metals";
    el.sourceNote.textContent = "Live COMEX + USD/INR + NSE ETFs";
    el.sidebarMenu.innerHTML = `
      <div class="menu-group open">
        <button class="menu-group-btn" type="button">
          <span class="menu-group-title"><span>🪙</span> Live India Rates</span>
        </button>
        <div class="submenu">
          <button class="submenu-btn active" data-bullion-jump="top">24K / 22K / 18K Gold &amp; Silver</button>
          <button class="submenu-btn" data-bullion-jump="cities">Major Indian Cities Table</button>
          <button class="submenu-btn" data-bullion-jump="calc">Jewellery &amp; GST Calculator</button>
          <button class="submenu-btn" data-bullion-jump="cagr">Gold vs Silver 1Y–10Y CAGR</button>
        </div>
      </div>
    `;
    return;
  }

  const groups = assetMode === "ETF" ? ETF_MENU_GROUPS : MF_MENU_GROUPS;
  el.sidebarSectionLabel.textContent =
    assetMode === "ETF" ? "NSE ETF Categories" : "SEBI Mutual Funds (41 Categories)";
  el.sourceNote.textContent =
    assetMode === "ETF" ? "Live NSE LTP & CAGR via Yahoo Finance" : "Live NAV & CAGR via AMFI (mfapi.in)";

  el.sidebarMenu.innerHTML = groups
    .map((group, gIdx) => {
      const hasActive = group.subcategories.some((s) => s.id === activeSubcategoryId);
      const isOpen = hasActive || gIdx === 0 ? "open" : "";
      const subButtons = group.subcategories
        .map(
          (sub) => `
            <button class="submenu-btn ${sub.id === activeSubcategoryId ? "active" : ""}" data-sub-id="${sub.id}">
              ${sub.name}
            </button>
          `
        )
        .join("");

      return `
        <div class="menu-group ${isOpen}">
          <button class="menu-group-btn" type="button">
            <span class="menu-group-title"><span>${group.icon}</span> ${group.groupName}</span>
            <span class="chevron">▶</span>
          </button>
          <div class="submenu">${subButtons}</div>
        </div>
      `;
    })
    .join("");

  el.sidebarMenu.querySelectorAll(".menu-group-btn").forEach((btn) => {
    btn.addEventListener("click", () => btn.parentElement.classList.toggle("open"));
  });

  el.sidebarMenu.querySelectorAll(".submenu-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const subId = btn.dataset.subId;
      if (subId === activeSubcategoryId) return;
      selectSubcategory(subId, false);
    });
  });
}

function getSortedTop10(items) {
  const q = searchQuery.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (quickFilter === "LOW_ER" && item.expenseRatio > 0.5) return false;
    if (quickFilter === "HIGH_RETURN" && (item.returns["3Y"] ?? -999) < 15) return false;
    if (quickFilter === "HIGH_AUM" && (item.aum ?? 0) < 10000) return false;
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q) ||
      item.riskLevel.toLowerCase().includes(q)
    );
  });

  return [...filtered]
    .sort((a, b) => {
      if (currentSort === "aum") return (b.aum ?? 0) - (a.aum ?? 0);
      if (currentSort === "er") return (a.expenseRatio ?? 99) - (b.expenseRatio ?? 99);
      if (currentSort === "rating") return (b.rating ?? 0) - (a.rating ?? 0);
      return (b.returns[currentSort] ?? -999) - (a.returns[currentSort] ?? -999);
    })
    .slice(0, 10);
}

function updateKPIs(items) {
  if (!items.length) {
    el.kpiBest3Y.textContent = "--";
    el.kpiBest5Y.textContent = "--";
    el.kpiLowestEr.textContent = "--";
    el.kpiTotalAum.textContent = "--";
    return;
  }
  const best3Y = items.reduce((b, c) => ((c.returns["3Y"] ?? -999) > (b?.returns["3Y"] ?? -999) ? c : b), null);
  const best5Y = items.reduce((b, c) => ((c.returns["5Y"] ?? -999) > (b?.returns["5Y"] ?? -999) ? c : b), null);
  const lowestEr = items.reduce((b, c) => (c.expenseRatio < b.expenseRatio ? c : b), items[0]);
  const totalAum = items.reduce((sum, cur) => sum + (cur.aum || 0), 0);

  el.kpiBest3Y.textContent = best3Y?.returns["3Y"] != null ? `+${best3Y.returns["3Y"]}%` : "N/A";
  el.kpiBest3YName.textContent = best3Y?.name || "--";
  el.kpiBest5Y.textContent = best5Y?.returns["5Y"] != null ? `+${best5Y.returns["5Y"]}%` : "N/A";
  el.kpiBest5YName.textContent = best5Y?.name || "--";
  el.kpiLowestEr.textContent = `${lowestEr.expenseRatio.toFixed(2)}%`;
  el.kpiLowestErName.textContent = lowestEr.name;
  el.kpiTotalAum.textContent = `${fmtINR(totalAum)} Cr`;
}

function updateCompareTray() {
  if (compareList.length === 0) {
    el.compareTray.classList.add("hidden");
    return;
  }
  el.compareTray.classList.remove("hidden");
  el.compareCount.textContent = `${compareList.length}/3 Selected`;
  el.compareNames.textContent = compareList.map((i) => i.name.split(" - ")[0]).join("  vs  ");
  el.openCompareBtn.disabled = compareList.length < 2;
}

function renderTable() {
  if (!currentData) return;
  el.colNameHeader.textContent = assetMode === "ETF" ? "NSE ETF Name & Ticker" : "Mutual Fund Scheme";
  el.colPriceHeader.textContent = assetMode === "ETF" ? "LTP (₹)" : "NAV (₹)";

  const top10 = getSortedTop10(currentData.items);
  if (top10.length === 0) {
    el.fundTableBody.innerHTML = `<tr><td colspan="15" style="text-align:center;padding:28px;color:#64748b;">No instruments match the current filter.</td></tr>`;
    return;
  }

  el.fundTableBody.innerHTML = top10
    .map((item, idx) => {
      const rank = idx + 1;
      const rankCls = rank <= 3 ? `rank-${rank}` : "";
      const riskCls = getRiskClass(item.riskLevel);
      const codeLabel = assetMode === "ETF" ? `NSE: ${item.code}` : `AMFI ${item.code}`;
      const isChecked = compareList.some((c) => c.id === item.id) ? "checked" : "";
      return `
        <tr>
          <td><input type="checkbox" class="cmp-check" data-id="${item.id}" ${isChecked} title="Select to compare (max 3)" /></td>
          <td><span class="rank-badge ${rankCls}">${rank}</span></td>
          <td class="fund-col">
            <span class="fund-name">${item.name}</span>
            <span class="fund-meta">${codeLabel} · ${item.navDate}</span>
          </td>
          <td class="num"><span class="star-pill">${item.rating} ★</span></td>
          <td class="num"><strong>${fmtINR(item.nav, 2)}</strong></td>
          <td class="num">${formatReturnPill(item.returns["1Y"])}</td>
          <td class="num">${formatReturnPill(item.returns["2Y"])}</td>
          <td class="num">${formatReturnPill(item.returns["3Y"])}</td>
          <td class="num">${formatReturnPill(item.returns["5Y"])}</td>
          <td class="num">${formatReturnPill(item.returns["10Y"])}</td>
          <td class="num">${fmtINR(item.aum)}</td>
          <td class="num">${item.expenseRatio.toFixed(2)}%</td>
          <td>${item.exitLoad}</td>
          <td><span class="risk-pill ${riskCls}">${item.riskLevel}</span></td>
          <td class="num"><button class="analyze-btn" data-id="${item.id}">Analyze</button></td>
        </tr>
      `;
    })
    .join("");

  document.querySelectorAll(".analyze-btn").forEach((btn) => {
    btn.addEventListener("click", () => openAnalysisModal(btn.dataset.id));
  });

  document.querySelectorAll(".cmp-check").forEach((chk) => {
    chk.addEventListener("change", (e) => {
      const item = currentData.items.find((i) => i.id === e.target.dataset.id);
      if (!item) return;
      if (e.target.checked) {
        if (compareList.length >= 3) {
          e.target.checked = false;
          alert("You can compare up to 3 funds/ETFs at a time.");
          return;
        }
        compareList.push(item);
      } else {
        compareList = compareList.filter((c) => c.id !== item.id);
      }
      updateCompareTray();
    });
  });
}

function buildSvgBarChart(returns) {
  const horizons = ["1Y", "2Y", "3Y", "5Y", "10Y"];
  const values = horizons.map((h) => returns[h] ?? 0);
  const maxVal = Math.max(25, ...values.map((v) => Math.abs(v)));

  const bars = horizons
    .map((h, i) => {
      const val = returns[h];
      const x = 28 + i * 86;
      const barHeight = val !== null ? Math.max(6, (Math.abs(val) / maxVal) * 115) : 4;
      const y = 140 - barHeight;
      const color = val === null ? "#cbd5e1" : val >= 12 ? "#16a34a" : val >= 0 ? "#2563eb" : "#dc2626";
      const label = val !== null ? `${val}%` : "N/A";
      return `
        <g>
          <rect x="${x}" y="${y}" width="46" height="${barHeight}" rx="6" fill="${color}" />
          <text x="${x + 23}" y="${y - 7}" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">${label}</text>
          <text x="${x + 23}" y="162" text-anchor="middle" font-size="11.5" font-weight="600" fill="#64748b">${h}</text>
        </g>
      `;
    })
    .join("");

  return `<svg viewBox="0 0 460 175" width="100%" height="175"><line x1="16" y1="140" x2="444" y2="140" stroke="#cbd5e1" stroke-width="1" />${bars}</svg>`;
}

function calcSipFV(monthlyAmt, annualRatePct, years) {
  const r = annualRatePct / 100 / 12;
  const n = years * 12;
  if (r === 0) return monthlyAmt * n;
  return monthlyAmt * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
}

function renderModalSimulation() {
  const item = activeModalItem;
  if (!item) return;

  const rows = [
    { label: "1 Year", years: 1, rate: item.returns["1Y"] },
    { label: "2 Years", years: 2, rate: item.returns["2Y"] },
    { label: "3 Years", years: 3, rate: item.returns["3Y"] },
    { label: "5 Years", years: 5, rate: item.returns["5Y"] },
    { label: "10 Years", years: 10, rate: item.returns["10Y"] }
  ]
    .map((r) => {
      if (r.rate === null) {
        return `<tr><td>${r.label}</td><td class="num">N/A</td><td class="num">Insufficient history</td></tr>`;
      }
      const invested = simMode === "SIP" ? simAmount * r.years * 12 : simAmount;
      const finalVal =
        simMode === "SIP"
          ? calcSipFV(simAmount, r.rate, r.years)
          : simAmount * Math.pow(1 + r.rate / 100, r.years);
      return `
        <tr>
          <td><strong>${r.label}</strong></td>
          <td class="num">${fmtINR(invested)}</td>
          <td class="num">${formatReturnPill(r.rate)}</td>
          <td class="num"><strong>${fmtINR(Math.round(finalVal))}</strong></td>
        </tr>
      `;
    })
    .join("");

  const simContainer = document.getElementById("simTableContainer");
  if (simContainer) {
    simContainer.innerHTML = `
      <table class="sim-table">
        <thead><tr><th>Horizon</th><th class="num">Invested</th><th class="num">CAGR</th><th class="num">Est. Value</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }
}

function openAnalysisModal(itemId) {
  const item = currentData?.items.find((i) => i.id === itemId);
  if (!item) return;
  activeModalItem = item;

  const priceLabel = item.assetType === "ETF" ? "Latest LTP" : "Latest NAV";
  const idLabel = item.assetType === "ETF" ? `NSE Ticker: ${item.code}` : `AMFI Code: ${item.code}`;

  el.modalRiskBadge.textContent = `${item.riskLevel} · ${item.rating} ★`;
  el.modalRiskBadge.className = `risk-pill ${getRiskClass(item.riskLevel)}`;
  el.modalTitle.textContent = item.name;
  el.modalSub.textContent = `${idLabel} · ${priceLabel}: ${fmtINR(item.nav, 2)} (${item.navDate})`;

  el.modalBody.innerHTML = `
    <div class="meta-grid">
      <div class="meta-box"><span>AUM</span><strong>${fmtINR(item.aum)} Cr</strong></div>
      <div class="meta-box"><span>Expense Ratio</span><strong>${item.expenseRatio.toFixed(2)}%</strong></div>
      <div class="meta-box"><span>Exit Load</span><strong>${item.exitLoad}</strong></div>
      <div class="meta-box"><span>SEBI Riskometer</span><strong>${item.riskLevel}</strong></div>
    </div>

    <div class="chart-box">
      <h3 style="font-size:13.5px; margin-bottom:8px;">Trailing CAGR Comparison (1Y – 10Y)</h3>
      ${buildSvgBarChart(item.returns)}
    </div>

    <div>
      <h3 style="font-size:13.5px; margin-bottom:8px;">SIP &amp; Lumpsum Return Simulator</h3>
      <div class="sim-controls">
        <button class="sim-tab ${simMode === "SIP" ? "active" : ""}" data-sim="SIP">Monthly SIP</button>
        <button class="sim-tab ${simMode === "LUMPSUM" ? "active" : ""}" data-sim="LUMPSUM">One-Time Lumpsum</button>
        <input type="number" id="simAmtInput" class="search-input" style="width:130px;" value="${simAmount}" step="1000" min="500" />
      </div>
      <div id="simTableContainer"></div>
    </div>
  `;

  el.modalBody.querySelectorAll(".sim-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      simMode = btn.dataset.sim;
      simAmount = simMode === "SIP" ? 10000 : 100000;
      document.getElementById("simAmtInput").value = simAmount;
      el.modalBody.querySelectorAll(".sim-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderModalSimulation();
    });
  });

  document.getElementById("simAmtInput").addEventListener("input", (e) => {
    const v = parseFloat(e.target.value);
    if (v > 0) {
      simAmount = v;
      renderModalSimulation();
    }
  });

  renderModalSimulation();
  el.modalBackdrop.classList.remove("hidden");
}

function openCompareModal() {
  if (compareList.length < 2) return;
  const cols = compareList.map((i) => `<th>${i.name}<br><span class="fund-meta">${i.code} · ${i.rating} ★</span></th>`).join("");
  const row = (label, fn) => `<tr><td><strong>${label}</strong></td>${compareList.map((i) => `<td>${fn(i)}</td>`).join("")}</tr>`;

  el.compareModalBody.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Metric</th>${cols}</tr></thead>
        <tbody>
          ${row("NAV / LTP", (i) => `<strong>${fmtINR(i.nav, 2)}</strong>`)}
          ${row("1Y CAGR", (i) => formatReturnPill(i.returns["1Y"]))}
          ${row("2Y CAGR", (i) => formatReturnPill(i.returns["2Y"]))}
          ${row("3Y CAGR", (i) => formatReturnPill(i.returns["3Y"]))}
          ${row("5Y CAGR", (i) => formatReturnPill(i.returns["5Y"]))}
          ${row("10Y CAGR", (i) => formatReturnPill(i.returns["10Y"]))}
          ${row("AUM (Cr)", (i) => `${fmtINR(i.aum)} Cr`)}
          ${row("Expense Ratio", (i) => `${i.expenseRatio.toFixed(2)}%`)}
          ${row("Exit Load", (i) => i.exitLoad)}
          ${row("Riskometer", (i) => `<span class="risk-pill ${getRiskClass(i.riskLevel)}">${i.riskLevel}</span>`)}
        </tbody>
      </table>
    </div>
  `;
  el.compareBackdrop.classList.remove("hidden");
}

/* ==================== LIVE GOLD & SILVER INDIA ==================== */
function getEffectiveBullionPerGram() {
  const spreadPct = Math.max(0, parseFloat(el.dutySpreadInput?.value ?? 16.5) || 0);
  const goldBase = bullionData.goldIntlSpotPerGram
    ? bullionData.goldIntlSpotPerGram * (1 + spreadPct / 100)
    : bullionData.gold24kPerGramExclGst;
  const silverBase = bullionData.silverIntlSpotPerGram
    ? bullionData.silverIntlSpotPerGram * (1 + (spreadPct + 1.0) / 100)
    : bullionData.silver999PerGramExclGst;
  return { goldBase, silverBase };
}

function renderBullionView() {
  if (!bullionData) return;
  const gstMult = el.gstToggle.checked ? 1.03 : 1.0;
  const { goldBase, silverBase } = getEffectiveBullionPerGram();

  const g24_1g = goldBase * gstMult;
  const g22_1g = g24_1g * 0.9167;
  const g18_1g = g24_1g * 0.75;
  const s999_1g = silverBase * gstMult;

  el.fxSpotBadge.textContent = `USD/INR: ₹${bullionData.usdInr} · COMEX Gold: $${bullionData.goldUsdOz}/oz · Silver: $${bullionData.silverUsdOz}/oz`;

  el.gold24k10g.textContent = fmtINR(Math.round(g24_1g * 10));
  el.gold24k1g.textContent = `${fmtINR(Math.round(g24_1g))} / g`;
  el.gold22k10g.textContent = fmtINR(Math.round(g22_1g * 10));
  el.gold22k1g.textContent = `${fmtINR(Math.round(g22_1g))} / g`;
  el.gold18k10g.textContent = fmtINR(Math.round(g18_1g * 10));
  el.gold18k1g.textContent = `${fmtINR(Math.round(g18_1g))} / g`;
  el.silver1kg.textContent = fmtINR(Math.round(s999_1g * 1000));
  el.silver10g.textContent = `${fmtINR(Math.round(s999_1g * 10))} / 10g`;

  const setDelta = (node, pct) => {
    node.textContent = `${pct >= 0 ? "+" : ""}${pct}% (24h)`;
    node.className = `delta-pill ${pct >= 0 ? "up" : "down"}`;
  };
  setDelta(el.goldChangePill, bullionData.goldDayChangePct);
  setDelta(el.silverChangePill, bullionData.silverDayChangePct);

  // City Table
  el.cityRatesBody.innerHTML = INDIAN_BULLION_CITIES.map((c) => {
    const cg24 = Math.round(g24_1g * 10 * (1 + c.goldAdj / 100));
    const cg22 = Math.round(g22_1g * 10 * (1 + c.goldAdj / 100));
    const cg18 = Math.round(g18_1g * 10 * (1 + c.goldAdj / 100));
    const cs1k = Math.round(s999_1g * 1000 * (1 + c.silverAdj / 100));
    return `
      <tr>
        <td><strong>${c.city}</strong> <span class="fund-meta">${c.state}</span></td>
        <td class="num"><strong>${fmtINR(cg24)}</strong></td>
        <td class="num">${fmtINR(cg22)}</td>
        <td class="num">${fmtINR(cg18)}</td>
        <td class="num"><strong>${fmtINR(cs1k)}</strong></td>
      </tr>
    `;
  }).join("");

  // Benchmark CAGR Table
  const b = bullionData.etfBenchmark;
  el.bullionReturnsBody.innerHTML = `
    <tr>
      <td><strong>Gold (Nippon India GOLDBEES)</strong></td>
      <td class="num"><strong>${b.goldBeesPrice ? fmtINR(b.goldBeesPrice, 2) : "N/A"}</strong></td>
      <td class="num">${formatReturnPill(b.goldReturns["1Y"])}</td>
      <td class="num">${formatReturnPill(b.goldReturns["3Y"])}</td>
      <td class="num">${formatReturnPill(b.goldReturns["5Y"])}</td>
      <td class="num">${formatReturnPill(b.goldReturns["10Y"])}</td>
    </tr>
    <tr>
      <td><strong>Silver (Nippon India SILVERBEES)</strong></td>
      <td class="num"><strong>${b.silverBeesPrice ? fmtINR(b.silverBeesPrice, 2) : "N/A"}</strong></td>
      <td class="num">${formatReturnPill(b.silverReturns["1Y"])}</td>
      <td class="num">${formatReturnPill(b.silverReturns["3Y"])}</td>
      <td class="num">${formatReturnPill(b.silverReturns["5Y"])}</td>
      <td class="num">${formatReturnPill(b.silverReturns["10Y"])}</td>
    </tr>
  `;

  updateBullionCalculator();
}

function updateBullionCalculator() {
  if (!bullionData) return;
  const metal = el.calcMetal.value;
  const weight = Math.max(0, parseFloat(el.calcWeight.value) || 0);
  const makingPct = Math.max(0, parseFloat(el.calcMaking.value) || 0);

  const { goldBase, silverBase } = getEffectiveBullionPerGram();
  let baseRatePerGram = goldBase;
  if (metal === "22K") baseRatePerGram *= 0.9167;
  else if (metal === "18K") baseRatePerGram *= 0.75;
  else if (metal === "SILVER") baseRatePerGram = silverBase;

  const metalValue = baseRatePerGram * weight;
  const makingValue = metalValue * (makingPct / 100);
  const subtotal = metalValue + makingValue;
  const gst = subtotal * 0.03;
  const grandTotal = subtotal + gst;

  el.calcSummary.innerHTML = `
    <div class="calc-row"><span>Base Metal Value (${weight}g)</span><strong>${fmtINR(Math.round(metalValue))}</strong></div>
    <div class="calc-row"><span>Making Charges (${makingPct}%)</span><strong>${fmtINR(Math.round(makingValue))}</strong></div>
    <div class="calc-row"><span>GST (3% on Metal + Making)</span><strong>${fmtINR(Math.round(gst))}</strong></div>
    <div class="calc-row calc-total"><span>Total Payable</span><span>${fmtINR(Math.round(grandTotal))}</span></div>
  `;
}

async function openBullionMode(forceRefresh = false) {
  el.screenerView.classList.add("hidden");
  el.bullionView.classList.remove("hidden");
  el.exportCsvBtn.classList.add("hidden");

  el.assetTypePill.textContent = "LIVE BULLION";
  el.assetTypePill.className = "asset-pill bullion";
  el.activeGroupBadge.textContent = "India Bullion Market";
  el.activeSubTitle.textContent = "Live Gold & Silver Rates in India";
  el.activeSubDesc.textContent = "Real-time 24K, 22K, 18K Gold & 999 Silver prices derived from live international spot + USD/INR + Indian customs & GST.";

  el.refreshBtn.disabled = true;
  el.lastUpdated.textContent = "Fetching live bullion rates...";

  try {
    bullionData = await loadLiveIndiaBullion({ forceRefresh });
    el.lastUpdated.textContent = `Live: ${new Date(bullionData.updatedAt).toLocaleTimeString("en-IN")}`;
    renderBullionView();
  } catch (err) {
    console.error(err);
    el.lastUpdated.textContent = "Error loading live bullion rates.";
  } finally {
    el.refreshBtn.disabled = false;
  }
}

function exportToCSV() {
  if (!currentData || assetMode === "BULLION") return;
  const meta = findSubcategoryMeta(assetMode, activeSubcategoryId);
  const top10 = getSortedTop10(currentData.items);

  const header = [
    "Asset Type", "Main Category", "Subcategory", "Rank", "Name", "Code", "Rating",
    "NAV/LTP", "Date", "1Y %", "2Y %", "3Y %", "5Y %", "10Y %",
    "AUM (Cr)", "Expense Ratio %", "Exit Load", "Risk Level"
  ];
  const lines = [header.join(",")];

  top10.forEach((item, i) => {
    lines.push([
      assetMode, `"${meta.group.groupName}"`, `"${meta.sub.name}"`, i + 1,
      `"${item.name.replace(/"/g, '""')}"`, item.code, item.rating, item.nav, item.navDate,
      item.returns["1Y"] ?? "N/A", item.returns["2Y"] ?? "N/A", item.returns["3Y"] ?? "N/A",
      item.returns["5Y"] ?? "N/A", item.returns["10Y"] ?? "N/A",
      item.aum, item.expenseRatio, `"${item.exitLoad}"`, `"${item.riskLevel}"`
    ].join(","));
  });

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `top10-${activeSubcategoryId}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

async function selectSubcategory(subId, forceRefresh = false) {
  el.bullionView.classList.add("hidden");
  el.screenerView.classList.remove("hidden");
  el.exportCsvBtn.classList.remove("hidden");

  activeSubcategoryId = subId;
  const meta = findSubcategoryMeta(assetMode, subId);

  el.sidebarMenu.querySelectorAll(".submenu-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.subId === subId);
  });

  el.assetTypePill.textContent = assetMode === "ETF" ? "NSE ETF" : "MUTUAL FUND";
  el.assetTypePill.className = `asset-pill ${assetMode === "ETF" ? "etf" : "mf"}`;
  el.activeGroupBadge.textContent = meta.group.groupName;
  el.activeSubTitle.textContent = `${meta.sub.name} — Top 10`;
  el.activeSubDesc.textContent = meta.sub.desc;

  el.refreshBtn.disabled = true;
  el.progressWrapper.classList.remove("hidden");
  el.progressBar.style.width = "10%";
  el.progressPercent.textContent = "10%";
  el.progressText.textContent = `Loading live data for ${meta.sub.name}...`;

  try {
    currentData = await loadSubcategoryData(assetMode, subId, {
      forceRefresh,
      onProgress: (done, total) => {
        const pct = Math.round((done / total) * 100);
        el.progressBar.style.width = `${pct}%`;
        el.progressPercent.textContent = `${pct}%`;
        el.progressText.textContent = `Fetching live market data (${done}/${total})...`;
      }
    });
    el.lastUpdated.textContent = `Synced: ${new Date(currentData.updatedAt).toLocaleString("en-IN")}`;
    updateKPIs(currentData.items);
    renderTable();
  } catch (err) {
    console.error(err);
    el.lastUpdated.textContent = "Sync failed. Click Refresh to retry.";
  } finally {
    el.refreshBtn.disabled = false;
    setTimeout(() => el.progressWrapper.classList.add("hidden"), 300);
  }
}

// Mode Switcher (MF / ETF / Gold & Silver)
el.modeSwitcher.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const newMode = btn.dataset.mode;
    if (newMode === assetMode) return;
    assetMode = newMode;
    el.modeSwitcher.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    renderSidebar();
    if (assetMode === "BULLION") {
      openBullionMode(false);
    } else {
      const groups = assetMode === "ETF" ? ETF_MENU_GROUPS : MF_MENU_GROUPS;
      activeSubcategoryId = groups[0].subcategories[0].id;
      searchQuery = "";
      el.searchInput.value = "";
      renderSidebar();
      selectSubcategory(activeSubcategoryId, false);
    }
  });
});

// Quick Filter Chips
el.quickFilters.querySelectorAll(".chip-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    el.quickFilters.querySelectorAll(".chip-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    quickFilter = btn.dataset.filter;
    renderTable();
  });
});

// Event Listeners
el.refreshBtn.addEventListener("click", () => {
  if (assetMode === "BULLION") openBullionMode(true);
  else selectSubcategory(activeSubcategoryId, true);
});
el.exportCsvBtn.addEventListener("click", exportToCSV);
el.sortSelect.addEventListener("change", (e) => { currentSort = e.target.value; renderTable(); });
el.searchInput.addEventListener("input", (e) => { searchQuery = e.target.value; renderTable(); });

// Bullion Controls
el.gstToggle.addEventListener("change", renderBullionView);
el.dutySpreadInput?.addEventListener("input", renderBullionView);
el.calcMetal.addEventListener("change", updateBullionCalculator);
el.calcWeight.addEventListener("input", updateBullionCalculator);
el.calcMaking.addEventListener("input", updateBullionCalculator);

// Compare & Modal Listeners
el.clearCompareBtn.addEventListener("click", () => { compareList = []; updateCompareTray(); renderTable(); });
el.openCompareBtn.addEventListener("click", openCompareModal);
el.closeCompareBtn.addEventListener("click", () => el.compareBackdrop.classList.add("hidden"));
el.compareBackdrop.addEventListener("click", (e) => { if (e.target === el.compareBackdrop) el.compareBackdrop.classList.add("hidden"); });
el.closeModalBtn.addEventListener("click", () => el.modalBackdrop.classList.add("hidden"));
el.modalBackdrop.addEventListener("click", (e) => { if (e.target === el.modalBackdrop) el.modalBackdrop.classList.add("hidden"); });

renderSidebar();
selectSubcategory(activeSubcategoryId, false);
