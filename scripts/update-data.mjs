// 시세·뉴스 자동 수집 스크립트 (GitHub Actions에서 30분마다 실행)
// - 현재가: gold-api.com (금/은/백금), open.er-api.com (원/달러)
// - 과거 시세(최초 1회 백필): Yahoo Finance 일봉 (GC=F, SI=F, PL=F, KRW=X)
// - 뉴스: Google 뉴스 RSS "금시세"
import { readFile, writeFile } from "node:fs/promises";

const PRICES = new URL("../data/prices.json", import.meta.url);
const NEWS = new URL("../data/news.json", import.meta.url);
const UA = { "User-Agent": "Mozilla/5.0 (compatible; gold-exchange-bot/1.0)" };
const kst = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(d);
const r = (n, k = 4) => (n == null ? null : Number(Number(n).toFixed(k)));

async function j(url) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}
async function yahoo(sym, range = "1y") {
  const d = await j(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=1d`);
  const res = d.chart.result[0];
  const out = {};
  res.timestamp.forEach((t, i) => {
    const c = res.indicators.quote[0].close[i];
    if (c != null) out[kst(new Date(t * 1000))] = c;
  });
  return out;
}

async function current() {
  const m = async (s) => { try { return Number((await j(`https://api.gold-api.com/price/${s}`)).price) || null; } catch { return null; } };
  const [xau, xag, xpt] = await Promise.all([m("XAU"), m("XAG"), m("XPT")]);
  let usdkrw = null;
  try { usdkrw = (await j("https://open.er-api.com/v6/latest/USD")).rates.KRW; } catch {}
  const cur = { xau, xag, xpt, usdkrw };
  // 실패한 항목은 Yahoo 최근 종가로 대체
  const fb = { xau: "GC=F", xag: "SI=F", xpt: "PL=F", usdkrw: "KRW=X" };
  for (const k of Object.keys(cur)) {
    if (!cur[k]) {
      try { const h = await yahoo(fb[k], "5d"); const v = Object.values(h); cur[k] = v[v.length - 1]; } catch {}
    }
  }
  return cur;
}

async function backfill(history) {
  const [xau, xag, xpt, fx] = await Promise.all(["GC=F", "SI=F", "PL=F", "KRW=X"].map((s) => yahoo(s).catch(() => ({}))));
  const map = new Map(history.map((h) => [h.d, h]));
  Object.keys(xau).forEach((d) => {
    if (map.has(d) || !fx[d]) return;
    map.set(d, { d, xau: r(xau[d], 2), xag: r(xag[d], 3), xpt: r(xpt[d], 2), usdkrw: r(fx[d], 2) });
  });
  return [...map.values()].sort((a, b) => (a.d < b.d ? -1 : 1));
}

async function rss(url) {
  const res = await fetch(url, { headers: { ...UA, Accept: "application/rss+xml, application/xml, text/xml" } });
  const xml = await res.text();
  console.log("rss", res.status, url.slice(0, 60), xml.length);
  const dec = (s) => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/<[^>]+>/g, "").trim();
  return [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/g)].slice(0, 10).map((m) => {
    const g = (tag) => { const x = m[1].match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)); return x ? dec(x[1]) : ""; };
    return { title: g("title").replace(/\s-\s[^-]+$/, ""), link: g("link"), date: g("pubDate") };
  }).filter((x) => x.title);
}
async function news() {
  const q = encodeURIComponent("금시세");
  const sources = [
    `https://news.google.com/rss/search?q=${q}&hl=ko&gl=KR&ceid=KR:ko`,
    `https://www.bing.com/news/search?q=${q}&format=rss&setlang=ko&cc=KR`
  ];
  for (const u of sources) {
    try { const items = await rss(u); if (items.length) return items; } catch (e) { console.warn("rss failed", u, e.message); }
  }
  return [];
}

// 한국금거래소(koreagoldx.co.kr) 고시 시세 — 1돈(3.75g) 기준, 살 때는 VAT 포함
async function kgx() {
  const res = await fetch("https://www.koreagoldx.co.kr/api/main", {
    method: "POST",
    headers: { ...UA, "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest", Origin: "https://www.koreagoldx.co.kr", Referer: "https://www.koreagoldx.co.kr/" },
    body: "{}"
  });
  if (!res.ok) throw new Error("kgx " + res.status);
  const p = (await res.json()).officialPrice4;
  if (!p || !p.s_pure) throw new Error("kgx no data");
  const n = (v) => (v == null ? null : Number(v));
  return {
    date: p.date,
    pure: { buy: n(p.s_pure), sell: n(p.p_pure) },
    k18: { buy: n(p.s_18k), sell: n(p.p_18k) },
    k14: { buy: n(p.s_14k), sell: n(p.p_14k) },
    pt: { buy: n(p.s_white), sell: n(p.p_white) },
    ag: { buy: n(p.s_silver), sell: n(p.p_silver) }
  };
}

async function main() {
  let data = { history: [] };
  try { data = JSON.parse(await readFile(PRICES, "utf8")); } catch {}
  let history = (data.history || []).filter((h) => h.xau && h.usdkrw);

  if (history.length < 200) {
    try { history = await backfill(history); console.log("backfilled:", history.length); } catch (e) { console.warn("backfill failed", e.message); }
  }

  const cur = await current();
  if (!cur.xau || !cur.usdkrw) throw new Error("현재 시세를 가져오지 못했습니다: " + JSON.stringify(cur));
  const today = kst(new Date());
  const entry = { d: today, xau: r(cur.xau, 2), xag: r(cur.xag, 3), xpt: r(cur.xpt, 2), usdkrw: r(cur.usdkrw, 2) };
  history = history.filter((h) => h.d !== today).concat(entry).slice(-400);

  let kg = data.kgx || null;
  try { kg = await kgx(); console.log("kgx:", kg.pure); } catch (e) { console.warn("kgx failed", e.message); }
  const out = { updatedAt: new Date().toISOString(), sample: false, source: "gold-api.com, open.er-api.com, Yahoo Finance(history), 한국금거래소(제품가)", current: entry, kgx: kg, history };
  await writeFile(PRICES, JSON.stringify(out, null, 0).replace(/},{/g, "},\n{") + "\n");
  console.log("prices updated", entry);

  try {
    const items = await news();
    console.log("news:", items.length);
    if (items.length) { await writeFile(NEWS, JSON.stringify({ updatedAt: out.updatedAt, items }, null, 1) + "\n"); console.log("news:", items.length); }
  } catch (e) { console.warn("news failed", e.message); }
}

main().catch((e) => { console.error(e); process.exit(1); });
