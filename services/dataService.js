import { MF_MENU_GROUPS, ETF_MENU_GROUPS } from "../data/catalog.js";

const SCHEME_MAP_KEY = "mfSchemeCodeMapV40";
const CACHE_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours for MF/ETF
const BULLION_TTL_MS = 5 * 60 * 1000;    // 5 minutes for live Gold & Silver
const TROY_OZ_TO_GRAMS = 31.1034768;

function parseDDMMYYYY(dateStr) {
  const [dd, mm, yyyy] = dateStr.split("-").map(Number);
  return new Date(yyyy, mm - 1, dd);
}

function calcCAGR(latestVal, oldVal, years) {
  if (!latestVal || !oldVal || oldVal <= 0 || latestVal <= 0) return null;
  const cagr = (Math.pow(latestVal / oldVal, 1 / years) - 1) * 100;
  return Number.isFinite(cagr) ? Number(cagr.toFixed(2)) : null;
}

function findHistoricalValue(series, latestDate, years, toleranceDays = 25) {
  const target = new Date(latestDate);
  target.setFullYear(target.getFullYear() - years);
  const targetMs = target.getTime();
  const maxDiffMs = toleranceDays * 24 * 60 * 60 * 1000;

  let best = null;
  let minDiff = Infinity;

  for (const point of series) {
    const diff = Math.abs(point.date.getTime() - targetMs);
    if (diff < minDiff) {
      minDiff = diff;
      best = point;
    }
    if (point.date.getTime() < targetMs - maxDiffMs) break;
  }

  return minDiff <= maxDiffMs && best ? best.value : null;
}

async function fetchWithRetry(url, retries = 3, delayMs = 450) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, delayMs * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, delayMs * (attempt + 1)));
    }
  }
  return null;
}

async function runWithConcurrency(tasks, limit = 4, delayMs = 80, onProgress) {
  const results = new Array(tasks.length);
  let completed = 0;
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < tasks.length) {
      const idx = nextIndex++;
      try {
        results[idx] = await tasks[idx]();
      } catch (err) {
        console.warn("Market fetch failed:", err);
        results[idx] = null;
      }
      completed++;
      if (onProgress) onProgress(completed, tasks.length);
      if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
    }
  }

  const workers = Array.from({ length: Math.min(limit, tasks.length) }, worker);
  await Promise.all(workers);
  return results;
}

/**
 * Composite rating (1.0 - 5.0) based on trailing CAGR & cost efficiency.
 */
function computeRating(returns, expenseRatio) {
  const r3 = returns["3Y"] ?? returns["1Y"] ?? 8;
  const r5 = returns["5Y"] ?? r3;
  const avg = (r3 + r5) / 2;
  let score = 3.0;
  if (avg >= 22) score += 1.6;
  else if (avg >= 16) score += 1.3;
  else if (avg >= 12) score += 1.0;
  else if (avg >= 7.5) score += 0.6;
  else if (avg < 4) score -= 0.5;

  if (expenseRatio <= 0.35) score += 0.4;
  else if (expenseRatio <= 0.70) score += 0.2;
  else if (expenseRatio > 1.2) score -= 0.2;

  return Number(Math.max(2.5, Math.min(5.0, score)).toFixed(1));
}

async function resolveSchemeCode(fundQuery, schemeMap) {
  if (schemeMap[fundQuery]) return schemeMap[fundQuery];

  const cleaned = fundQuery
    .replace(/- Direct Plan - Growth/i, "")
    .replace(/['’()&-]/g, " ")
    .replace(/\bFund\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  const words = cleaned.split(" ").filter(Boolean);
  const candidates = [cleaned];
  if (words.length > 4) candidates.push(words.slice(0, 4).join(" "));
  if (words.length > 3) candidates.push(words.slice(0, 3).join(" "));

  for (const q of candidates) {
    const res = await fetchWithRetry(
      `https://api.mfapi.in/mf/search?q=${encodeURIComponent(q)}`
    );
    if (!res || !res.ok) continue;
    const list = await res.json();
    if (!Array.isArray(list) || list.length === 0) continue;

    const directGrowth = list.find(
      (s) =>
        /direct/i.test(s.schemeName) &&
        /growth/i.test(s.schemeName) &&
        !/idcw|dividend|bonus/i.test(s.schemeName)
    );
    const chosen = directGrowth || list.find((s) => /growth/i.test(s.schemeName)) || list[0];
    if (chosen?.schemeCode) {
      schemeMap[fundQuery] = chosen.schemeCode;
      return chosen.schemeCode;
    }
  }
  return null;
}

async function fetchFundMetrics(fundSpec, subcategoryId, schemeMap) {
  const schemeCode = await resolveSchemeCode(fundSpec.query, schemeMap);
  if (!schemeCode) return null;

  const res = await fetchWithRetry(`https://api.mfapi.in/mf/${schemeCode}`);
  if (!res || !res.ok) return null;
  const json = await res.json();
  if (!json?.data?.length) return null;

  const series = json.data
    .map((d) => ({ date: parseDDMMYYYY(d.date), value: parseFloat(d.nav) }))
    .filter((d) => !Number.isNaN(d.value) && d.value > 0);

  if (series.length === 0) return null;

  const latest = series[0];
  const returns = {
    "1Y": calcCAGR(latest.value, findHistoricalValue(series, latest.date, 1), 1),
    "2Y": calcCAGR(latest.value, findHistoricalValue(series, latest.date, 2), 2),
    "3Y": calcCAGR(latest.value, findHistoricalValue(series, latest.date, 3), 3),
    "5Y": calcCAGR(latest.value, findHistoricalValue(series, latest.date, 5), 5),
    "10Y": calcCAGR(latest.value, findHistoricalValue(series, latest.date, 10), 10)
  };

  return {
    id: `mf-${schemeCode}`,
    assetType: "MF",
    code: String(schemeCode),
    name: json.meta?.scheme_name || fundSpec.query,
    subcategoryId,
    nav: latest.value,
    navDate: json.data[0].date,
    aum: fundSpec.aum,
    expenseRatio: fundSpec.er,
    exitLoad: fundSpec.exitLoad,
    riskLevel: fundSpec.risk,
    rating: computeRating(returns, fundSpec.er),
    returns
  };
}

async function fetchYahooChart(symbol, customRanges = null) {
  const ranges = customRanges || ["range=max&interval=1wk", "range=5y&interval=1wk", "range=1y&interval=1d"];
  for (const r of ranges) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?${r}`;
    const res = await fetchWithRetry(url, 2, 400);
    if (!res || !res.ok) continue;
    const json = await res.json();
    const result = json?.chart?.result?.[0];
    if (result?.timestamp?.length) return result;
  }
  return null;
}

function buildSeriesFromYahoo(result) {
  const timestamps = result.timestamp || [];
  const prices =
    result.indicators?.adjclose?.[0]?.adjclose ||
    result.indicators?.quote?.[0]?.close ||
    [];
  const series = [];
  for (let i = timestamps.length - 1; i >= 0; i--) {
    const val = prices[i];
    if (val !== null && val !== undefined && !Number.isNaN(val) && val > 0) {
      series.push({ date: new Date(timestamps[i] * 1000), value: Number(val) });
    }
  }
  return series;
}

async function fetchEtfMetrics(etfSpec, subcategoryId) {
  const symbolsToTry = [etfSpec.symbol, ...(etfSpec.altSymbols || [])];
  let result = null;
  let matchedSymbol = etfSpec.symbol;

  for (const sym of symbolsToTry) {
    result = await fetchYahooChart(sym);
    if (result) {
      matchedSymbol = sym;
      break;
    }
  }
  if (!result) return null;

  const series = buildSeriesFromYahoo(result);
  if (series.length === 0) return null;

  const latest = series[0];
  const livePrice = result.meta?.regularMarketPrice || latest.value;
  const returns = {
    "1Y": calcCAGR(livePrice, findHistoricalValue(series, latest.date, 1, 30), 1),
    "2Y": calcCAGR(livePrice, findHistoricalValue(series, latest.date, 2, 30), 2),
    "3Y": calcCAGR(livePrice, findHistoricalValue(series, latest.date, 3, 30), 3),
    "5Y": calcCAGR(livePrice, findHistoricalValue(series, latest.date, 5, 30), 5),
    "10Y": calcCAGR(livePrice, findHistoricalValue(series, latest.date, 10, 30), 10)
  };

  return {
    id: `etf-${matchedSymbol}`,
    assetType: "ETF",
    code: matchedSymbol.replace(".NS", ""),
    name: etfSpec.name,
    subcategoryId,
    nav: Number(livePrice.toFixed(2)),
    navDate: latest.date.toLocaleDateString("en-IN"),
    aum: etfSpec.aum,
    expenseRatio: etfSpec.er,
    exitLoad: etfSpec.exitLoad,
    riskLevel: etfSpec.risk,
    rating: computeRating(returns, etfSpec.er),
    returns
  };
}

export function findSubcategoryMeta(assetMode, subcategoryId) {
  const groups = assetMode === "ETF" ? ETF_MENU_GROUPS : MF_MENU_GROUPS;
  for (const group of groups) {
    const sub = group.subcategories.find((s) => s.id === subcategoryId);
    if (sub) return { group, sub };
  }
  return null;
}

export async function loadSubcategoryData(assetMode, subcategoryId, { forceRefresh = false, onProgress } = {}) {
  const meta = findSubcategoryMeta(assetMode, subcategoryId);
  if (!meta) throw new Error(`Unknown subcategory: ${subcategoryId}`);

  const prefix = assetMode === "ETF" ? "etfCatCacheV40_" : "mfCatCacheV40_";
  const cacheKey = `${prefix}${subcategoryId}`;

  if (!forceRefresh) {
    const stored = await chrome.storage.local.get([cacheKey]);
    const cached = stored[cacheKey];
    if (cached && Date.now() - cached.updatedAt < CACHE_TTL_MS) {
      return cached;
    }
  }

  let tasks = [];
  let schemeMap = null;

  if (assetMode === "ETF") {
    tasks = meta.sub.etfs.map((etfSpec) => () => fetchEtfMetrics(etfSpec, subcategoryId));
  } else {
    const storedMap = await chrome.storage.local.get([SCHEME_MAP_KEY]);
    schemeMap = storedMap[SCHEME_MAP_KEY] || {};
    tasks = meta.sub.funds.map((fundSpec) => () => fetchFundMetrics(fundSpec, subcategoryId, schemeMap));
  }

  const rawItems = await runWithConcurrency(tasks, 4, 80, onProgress);

  const seen = new Set();
  const items = [];
  for (const item of rawItems) {
    if (item && !seen.has(item.id)) {
      seen.add(item.id);
      items.push(item);
    }
  }

  const payload = { assetMode, subcategoryId, updatedAt: Date.now(), items };
  const toSave = { [cacheKey]: payload };
  if (schemeMap) toSave[SCHEME_MAP_KEY] = schemeMap;
  await chrome.storage.local.set(toSave);

  return payload;
}

/**
 * Fetches Live Gold & Silver Rates in India by combining live COMEX Spot/Futures
 * (GC=F, SI=F), live USD/INR (INR=X), and NSE Gold/Silver ETFs (GOLDBEES, SILVERBEES)
 * with Indian Import Duty (6%) & GST (3%) conversion.
 */
export async function loadLiveIndiaBullion({ forceRefresh = false } = {}) {
  const cacheKey = "bullionLiveCacheV42";
  if (!forceRefresh) {
    const stored = await chrome.storage.local.get([cacheKey]);
    const cached = stored[cacheKey];
    if (cached && Date.now() - cached.updatedAt < BULLION_TTL_MS) {
      return cached;
    }
  }

  // Fetch 5-day daily series for accurate 24h change (previous trading day close)
  const [goldRes, silverRes, fxRes, goldEtfRes, silverEtfRes] = await Promise.all([
    fetchYahooChart("GC=F", ["range=5d&interval=1d"]),
    fetchYahooChart("SI=F", ["range=5d&interval=1d"]),
    fetchYahooChart("INR=X", ["range=5d&interval=1d"]),
    fetchYahooChart("GOLDBEES.NS", ["range=max&interval=1wk"]),
    fetchYahooChart("SILVERBEES.NS", ["range=max&interval=1wk"])
  ]);

  const usdInr = fxRes?.meta?.regularMarketPrice;
  const goldUsdOz = goldRes?.meta?.regularMarketPrice;
  const silverUsdOz = silverRes?.meta?.regularMarketPrice;

  if (!usdInr || !goldUsdOz || !silverUsdOz) {
    throw new Error("Unable to fetch live COMEX/FX market quotes. Please retry.");
  }

  const getPrevClose = (res, fallback) => {
    const closes = (res?.indicators?.quote?.[0]?.close || []).filter((v) => v !== null && !Number.isNaN(v));
    if (closes.length >= 2) return closes[closes.length - 2];
    return res?.meta?.previousClose || res?.meta?.chartPreviousClose || fallback;
  };

  const goldPrevUsdOz = getPrevClose(goldRes, goldUsdOz);
  const silverPrevUsdOz = getPrevClose(silverRes, silverUsdOz);

  const goldDayChangePct = Number((((goldUsdOz - goldPrevUsdOz) / goldPrevUsdOz) * 100).toFixed(2));
  const silverDayChangePct = Number((((silverUsdOz - silverPrevUsdOz) / silverPrevUsdOz) * 100).toFixed(2));

  // Pure international spot in INR per gram (before Indian customs duty & GST)
  const goldIntlSpotPerGram = (goldUsdOz * usdInr) / TROY_OZ_TO_GRAMS;
  const silverIntlSpotPerGram = (silverUsdOz * usdInr) / TROY_OZ_TO_GRAMS;

  // India Bullion Customs Duty (15%: 10% BCD + 5% AIDC effective May 13, 2026) + freight/insurance/domestic spread
  const DEFAULT_GOLD_DUTY_SPREAD_PCT = 16.5;   // 15% customs duty + 1.5% freight/insurance/bullion spread
  const DEFAULT_SILVER_DUTY_SPREAD_PCT = 17.5; // 15% customs duty + 2.5% freight/insurance/bullion spread

  const gold24kPerGramExclGst = goldIntlSpotPerGram * (1 + DEFAULT_GOLD_DUTY_SPREAD_PCT / 100);
  const silver999PerGramExclGst = silverIntlSpotPerGram * (1 + DEFAULT_SILVER_DUTY_SPREAD_PCT / 100);

  const goldEtfSeries = goldEtfRes ? buildSeriesFromYahoo(goldEtfRes) : [];
  const silverEtfSeries = silverEtfRes ? buildSeriesFromYahoo(silverEtfRes) : [];
  const goldEtfPrice = goldEtfRes?.meta?.regularMarketPrice || goldEtfSeries[0]?.value || null;
  const silverEtfPrice = silverEtfRes?.meta?.regularMarketPrice || silverEtfSeries[0]?.value || null;

  const calcSeriesReturns = (series, liveVal) => {
    if (!series.length || !liveVal) return { "1Y": null, "3Y": null, "5Y": null, "10Y": null };
    const latestDate = series[0].date;
    return {
      "1Y": calcCAGR(liveVal, findHistoricalValue(series, latestDate, 1, 30), 1),
      "3Y": calcCAGR(liveVal, findHistoricalValue(series, latestDate, 3, 30), 3),
      "5Y": calcCAGR(liveVal, findHistoricalValue(series, latestDate, 5, 30), 5),
      "10Y": calcCAGR(liveVal, findHistoricalValue(series, latestDate, 10, 30), 10)
    };
  };

  const payload = {
    updatedAt: Date.now(),
    usdInr: Number(usdInr.toFixed(2)),
    goldUsdOz: Number(goldUsdOz.toFixed(2)),
    silverUsdOz: Number(silverUsdOz.toFixed(2)),
    goldDayChangePct,
    silverDayChangePct,
    goldIntlSpotPerGram: Number(goldIntlSpotPerGram.toFixed(2)),
    silverIntlSpotPerGram: Number(silverIntlSpotPerGram.toFixed(2)),
    gold24kPerGramExclGst: Number(gold24kPerGramExclGst.toFixed(2)),
    silver999PerGramExclGst: Number(silver999PerGramExclGst.toFixed(2)),
    etfBenchmark: {
      goldBeesPrice: goldEtfPrice ? Number(goldEtfPrice.toFixed(2)) : null,
      silverBeesPrice: silverEtfPrice ? Number(silverEtfPrice.toFixed(2)) : null,
      goldReturns: calcSeriesReturns(goldEtfSeries, goldEtfPrice),
      silverReturns: calcSeriesReturns(silverEtfSeries, silverEtfPrice)
    }
  };

  await chrome.storage.local.set({ [cacheKey]: payload });
  return payload;
}
