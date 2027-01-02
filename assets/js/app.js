/* 한국평가금거래소 - 메인 스크립트 */
(function () {
  "use strict";
  var C = window.SITE_CONFIG;
  var OZ = 31.1035;
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return n == null || isNaN(n) ? "-" : Math.round(n).toLocaleString("ko-KR"); };
  var fmt2 = function (n) { return n == null || isNaN(n) ? "-" : Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var kstDate = function (d) { return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(d || new Date()); };

  function toast(msg) {
    var t = $("toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove("show"); }, 3500);
  }

  var state = { current: null, history: [], prev: null, live: false, updatedAt: null, chart: null, range: 30 };

  /* ---------- 브랜드 정보 적용 ---------- */
  function applyBrand() {
    var b = C.brand;
    document.querySelectorAll("[data-brand]").forEach(function (el) { el.textContent = b[el.dataset.brand] || ""; });
    document.querySelectorAll("[data-brand-href]").forEach(function (el) { el.href = b[el.dataset.brandHref] || "#"; });
    document.querySelectorAll("[data-brand-tel]").forEach(function (el) { el.href = "tel:" + b.phone.replace(/[^0-9+]/g, ""); if (!el.classList.contains("btn") && !el.children.length) el.textContent = b.phone; });
    document.querySelectorAll("[data-brand-tel2]").forEach(function (el) { el.href = "tel:" + (b.phone2 || b.phone).replace(/[^0-9+]/g, ""); if (!el.children.length) el.textContent = b.phone2 || b.phone; });
    document.querySelectorAll("[data-brand-mail]").forEach(function (el) { el.href = "mailto:" + b.email; if (el.dataset.brandMail === "text") el.textContent = b.email; });
    // 카카오톡: 채널 주소가 있으면 링크, 없으면 ID 복사
    document.querySelectorAll("[data-kakao]").forEach(function (el) {
      if (b.kakao) { el.href = b.kakao; el.target = "_blank"; el.rel = "noopener"; return; }
      el.href = "#";
      el.addEventListener("click", function (e) {
        e.preventDefault();
        var done = function () { toast("카카오톡 ID '" + b.kakaoId + "'가 복사되었습니다. 카카오톡 › 친구 추가 › ID로 검색해 주세요."); };
        if (navigator.clipboard) navigator.clipboard.writeText(b.kakaoId).then(done, done); else done();
      });
    });
    if ($("year")) $("year").textContent = new Date().getFullYear();
    var d = new Date();
    if ($("today")) $("today").textContent = kstDate(d).replace(/-/g, ".");
  }

  /* ---------- 시세 계산 ---------- */
  function r1000(n) { return Math.round(n / 1000) * 1000; }
  function r10(n) { return Math.round(n / 10) * 10; }
  function r100(n) { return Math.round(n / 100) * 100; }
  function compute(p) {
    if (!p || !p.xau || !p.usdkrw) return null;
    var g = C.unitGram, R = C.rates, k = p.usdkrw / OZ;
    var base24 = p.xau * k * g;
    var o = {
      gold24: { buy: r1000(base24 * R.gold24.buy), sell: r1000(base24 * R.gold24.sell) }
    };
    o.gold18 = { sell: r100(o.gold24.sell * R.gold18.sell) };
    o.gold14 = { sell: r100(o.gold24.sell * R.gold14.sell) };
    if (p.xpt) { var bp = p.xpt * k * g; o.platinum = { buy: r1000(bp * R.platinum.buy), sell: r1000(bp * R.platinum.sell) }; }
    if (p.xag) { var bs = p.xag * k * g; o.silver = { buy: r10(bs * R.silver.buy), sell: r10(bs * R.silver.sell) }; }
    if (C.manual) Object.keys(C.manual).forEach(function (key) { o[key] = Object.assign({}, o[key], C.manual[key]); });
    return o;
  }

  function domestic() { return state.korea && state.korea.prices || null; }
  function loadKorea() {
    return loadJSON('/data/korea-gold.json?t=' + Date.now()).then(function(j) {
      if (j.source !== '한국금거래소' || j.unitGram !== 3.75 || !j.prices || !j.prices.gold24 || !j.prices.gold18 || !j.prices.gold14 || !j.updatedAt || !isFinite(Date.parse(j.updatedAt))) throw Error('Invalid domestic prices');
      [j.prices.gold24.buy,j.prices.gold24.sell,j.prices.gold18.sell,j.prices.gold14.sell].forEach(function(n){if(typeof n !== 'number' || !isFinite(n) || n<=0) throw Error('Invalid price');});
      state.korea = j; state.koreaError = false;
    }).catch(function(){state.koreaError = true;});
  }

  /* ---------- 데이터 로드 ---------- */
  function loadJSON(url) {
    return fetch(url, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function loadStatic() {
    return loadJSON("/data/prices.json?t=" + Date.now()).then(function (j) {
      state.history = (j.history || []).filter(function (h) { return h.xau && h.usdkrw; });
      state.current = j.current;
      state.updatedAt = j.updatedAt;
      state.sample = !!j.sample;
    }).catch(function () {});
  }
  function loadLive() {
    var L = C.live;
    var m = function (s) { return loadJSON(L.metals + s).then(function (j) { return Number(j.price); }).catch(function () { return null; }); };
    return Promise.all([m("XAU"), m("XAG"), m("XPT"), loadJSON(L.fx).then(function (j) { return j.rates && j.rates.KRW; }).catch(function () { return null; })])
      .then(function (v) {
        if (!v[0] || !v[3]) { state.live = false; return; }
        var cur = state.current || {};
        state.current = { xau: v[0], xag: v[1] || cur.xag, xpt: v[2] || cur.xpt, usdkrw: v[3] };
        state.updatedAt = new Date().toISOString();
        state.live = true; state.sample = false;
      });
  }
  function findPrev() {
    var today = kstDate();
    var h = state.history.filter(function (x) { return x.d < today; });
    state.prev = h.length ? h[h.length - 1] : null;
  }

  /* ---------- 렌더링 ---------- */
  function chg(now, before) {
    if (now == null || before == null || !before) return '<span class="chg flat">비교 자료 없음</span>';
    var d = now - before, c = d > 0 ? "up" : d < 0 ? "down" : "flat";
    var pct = Math.abs(d / before * 100);
    return '<span class="chg ' + c + '">' + (Math.round(pct * 100) / 100) + "% <i></i> " + fmt(Math.abs(d)) + "</span>";
  }
  function cell(v, pv, txt, note) {
    if (txt) return '<div class="pv"><b class="txt">' + txt + "</b></div>";
    return '<div class="pv"><b class="num">' + fmt(v) + "<i>원</i></b>" + chg(v, pv) + (note ? '<em class="pv-note">' + note + "</em>" : "") + "</div>";
  }
  var lastBoard = "";
  function renderBoard() {
    var now = domestic(), pv = state.korea && state.korea.previous || {};
    if (!$("board")) { if (now) { renderIntl(); renderProducts(now); calc(); } renderKrwChart(); return; }
    if (!now) { $("board").innerHTML = '<p class="board-foot">한국금거래소 고시 시세를 아직 불러오지 못했습니다. 수집 후 자동 표시됩니다.</p>'; if ($("updated")) $("updated").textContent = "고시 시세 수집 대기"; renderIntl(); return; }
    var g = function (o, k) { return o && o[k] != null ? o[k] : null; };
    var rows = [
      ["순금시세", "Gold24k-3.75g", cell(now.gold24.buy, g(pv.gold24, "buy")), cell(now.gold24.sell, g(pv.gold24, "sell"))],
      ["18K 금시세", "Gold18k-3.75g", cell(0, 0, "제품시세적용"), cell(now.gold18.sell, g(pv.gold18, "sell"))],
      ["14K 금시세", "Gold14k-3.75g", cell(0, 0, "제품시세적용"), cell(now.gold14.sell, g(pv.gold14, "sell"))]
    ];
    if (now.platinum) rows.push(["백금시세", "Platinum-3.75g", cell(now.platinum.buy, g(pv.platinum, "buy")), cell(now.platinum.sell, g(pv.platinum, "sell"), null, "(자사백금바기준)")]);
    if (now.silver) rows.push(["은시세", "Silver-3.75g", cell(now.silver.buy, g(pv.silver, "buy")), cell(now.silver.sell, g(pv.silver, "sell"), null, "(자사실버바기준)")]);
    var html = rows.map(function (r) { return '<div class="brow"><h4>' + r[0] + "<small>" + r[1] + "</small></h4>" + r[2] + r[3] + "</div>"; }).join("");
    if (html !== lastBoard) {
      $("board").innerHTML = html;
      if (lastBoard) $("board").querySelectorAll(".num").forEach(function (el) { el.classList.add("flash"); });
      lastBoard = html;
    }

    // 제품별 매입시세
    var s24 = now.gold24.sell;
    var items = C.productOffsets.map(function (p) { return [p.name, s24 - p.off]; });
    if (now.silver) items.push(["실버바 1kg (자사실버바기준)", Math.round((now.silver.sell / C.unitGram) * 1000 * C.silverBarRate / 1000) * 1000]);
    if ($("buyback")) $("buyback").innerHTML = items.map(function (i) { return "<li><span>" + esc(i[0]) + "</span><b>" + fmt(i[1]) + "</b></li>"; }).join("");

    // 업데이트 시각
    var t = state.korea && state.korea.updatedAt ? new Date(state.korea.updatedAt) : null;
    var tt = t ? new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(t).reduce(function (a, x) { a[x.type] = x.value; return a; }, {}) : null;
    if ($("today") && state.korea) $("today").textContent = state.korea.date.replace(/-/g,".") + " 고시";
    if ($("updated")) {
      var stale = state.koreaError || state.korea.stale || !t || Date.now()-t.getTime()>7200000;
      $("updated").textContent = "한국금거래소 · 3.75g · 30분마다 수집 · " + (tt ? tt.month+"."+tt.day+" "+tt.hour+":"+tt.minute+" 수집" : "") + (stale ? " · 갱신 지연: 마지막 정상 수집값" : "") + " · 실제 거래가는 매장 확인";
      $("updated").style.color = stale ? "#b43a32" : "";
    }
    var sourceLink = $("koreaSource");
    if (!sourceLink && $("board")) { sourceLink=document.createElement("a"); sourceLink.id="koreaSource"; sourceLink.href="https://www.koreagoldx.co.kr/price/gold"; sourceLink.target="_blank"; sourceLink.rel="noopener"; sourceLink.textContent="출처: 한국금거래소 고시 시세 확인 ↗"; sourceLink.style.cssText="display:block;font-size:12px;padding:10px 16px;color:inherit"; $("board").after(sourceLink); }

    renderIntl();
    renderProducts(now);
    calc();
    renderKrwChart();
  }
  function renderIntl() {
    if (!$("iXau")) return;
    var c = state.current || {}, p = state.prev || {};
    [["iXau", "xau", fmt2], ["iXag", "xag", fmt2], ["iXpt", "xpt", fmt2], ["iFx", "usdkrw", fmt2]].forEach(function (a) {
      $(a[0]).textContent = a[2](c[a[1]]);
      var e = $(a[0] + "C");
      if (c[a[1]] && p[a[1]]) {
        var d = c[a[1]] - p[a[1]], pct = (d / p[a[1]]) * 100;
        if (Math.abs(d) < 0.005) d = 0;
        e.className = d > 0 ? "up" : d < 0 ? "down" : "";
        e.textContent = d === 0 ? "전일과 동일" : (d > 0 ? "▲ " : "▼ ") + fmt2(Math.abs(d)) + " (" + (d > 0 ? "+" : "-") + Math.abs(pct).toFixed(2) + "%)";
      } else e.textContent = "";
    });
  }

  /* ---------- 제품 ---------- */
  var BAR = function (label, w) {
    return '<svg viewBox="0 0 200 150"><defs><linearGradient id="g' + w + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2c4"/><stop offset=".45" stop-color="#e2b85c"/><stop offset="1" stop-color="#8a5f1e"/></linearGradient></defs>' +
      '<path d="M40 40h120l22 70H18z" fill="url(#g' + w + ')"/><path d="M40 40h120l-10 14H50z" fill="#fff6d6" opacity=".55"/><path d="M18 110h164v10H18z" fill="#6e4a15"/>' +
      '<text x="100" y="80" text-anchor="middle" font-size="13" font-weight="800" fill="#5a3b0c" font-family="sans-serif">FINE GOLD</text>' +
      '<text x="100" y="99" text-anchor="middle" font-size="15" font-weight="800" fill="#5a3b0c" font-family="sans-serif">' + label + "</text></svg>";
  };
  var SILVER = '<svg viewBox="0 0 200 150"><defs><linearGradient id="gs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#c9ccd2"/><stop offset="1" stop-color="#6b7079"/></linearGradient></defs><path d="M30 44h140l20 66H10z" fill="url(#gs)"/><path d="M10 110h180v10H10z" fill="#555a62"/><text x="100" y="84" text-anchor="middle" font-size="13" font-weight="800" fill="#3d4148" font-family="sans-serif">FINE SILVER</text><text x="100" y="101" text-anchor="middle" font-size="15" font-weight="800" fill="#3d4148" font-family="sans-serif">1kg</text></svg>';
  var RING = '<svg viewBox="0 0 200 150"><defs><linearGradient id="gr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2c4"/><stop offset=".5" stop-color="#e2b85c"/><stop offset="1" stop-color="#8a5f1e"/></linearGradient></defs><ellipse cx="100" cy="82" rx="58" ry="46" fill="none" stroke="url(#gr)" stroke-width="16"/><text x="100" y="40" text-anchor="middle" font-size="16" font-weight="800" fill="#e2b85c" font-family="serif">福</text></svg>';
  var MEDAL = '<svg viewBox="0 0 200 150"><defs><radialGradient id="gm"><stop offset="0" stop-color="#fff2c4"/><stop offset=".6" stop-color="#e2b85c"/><stop offset="1" stop-color="#8a5f1e"/></radialGradient></defs><circle cx="100" cy="76" r="56" fill="url(#gm)"/><circle cx="100" cy="76" r="44" fill="none" stroke="#7a5418" stroke-width="2"/><path d="M100 46l9 19 21 3-15 15 4 21-19-10-19 10 4-21-15-15 21-3z" fill="#7a5418"/></svg>';
  function renderProducts(now) {
    if (!$("products")) return;
    var ref = state.korea ? {gold24Buy:now.gold24.buy,silverBuy:now.silver && now.silver.buy,label:"한국금거래소",date:state.korea.date} : C.referencePrice, useRef = ref && ref.gold24Buy;
    var perG = {
      gold: (useRef ? ref.gold24Buy : now.gold24.buy) / C.unitGram,
      silver: useRef && ref.silverBuy ? ref.silverBuy / C.unitGram : (now.silver ? now.silver.buy / C.unitGram : null)
    };
    var IMG = { ring: RING, medal: MEDAL, silver: SILVER };
    $("products").innerHTML = (C.products || []).map(function (p, i) {
      var base = perG[p.metal];
      var price = base ? base * p.g * (1 + (p.markup || 0)) + (p.labor || 0) : null;
      var img = p.img === "bar" ? BAR(p.name.replace(/^골드바\s*/, ""), i) : (IMG[p.img] || BAR("", i));
      return '<article class="prd"><div class="prd-img">' + img + '</div><div class="prd-body"><h4>' + esc(p.name) + "</h4><small>" + esc(p.spec || "") + "</small><b>" + (price ? fmt(Math.round(price / 1000) * 1000) + "원~" : "가격 문의") + "</b></div></article>";
    }).join("");
    var src = $("productSrc");
    if (src) src.textContent = useRef
      ? (ref.label || "고시") + " 시세 기준 (순금 1돈 내가 살 때 " + fmt(ref.gold24Buy) + "원, VAT 포함" + (ref.date ? " · " + ref.date : "") + "). 공임·제품 상태에 따라 실제 판매가는 달라질 수 있습니다."
      : "오늘의 금시세(순금 1돈 내가 살 때 " + fmt(now.gold24.buy) + "원) 기준 예상가입니다. 공임·제품 상태에 따라 실제 판매가는 달라질 수 있습니다.";
  }

  /* ---------- 계산기 ---------- */
  function calc() {
    var now = domestic(); if (!now || !$("cPurity")) return;
    var pur = $("cPurity").value, w = parseFloat($("cWeight").value) || 0;
    var grams = $("cUnit").value === "don" ? w * C.unitGram : w;
    var per = { "24": now.gold24.sell, "18": now.gold18.sell, "14": now.gold14.sell, pt: now.platinum && now.platinum.sell, ag: now.silver && now.silver.sell }[pur];
    $("cResult").textContent = per ? fmt((per / C.unitGram) * grams) + "원" : "-";
  }
  ["cPurity", "cWeight", "cUnit"].forEach(function (id) { var e = $(id); if (e) { e.addEventListener("input", calc); e.addEventListener("change", calc); } });

  /* ---------- 국내 시세 차트 (Chart.js) ---------- */
  function renderKrwChart() {
    if (!window.Chart || !$("krwChart")) return;
    var today = kstDate();
    var pts = state.korea && state.korea.history ? state.korea.history.filter(function(h){return h.d && h.b>0 && h.v>0;}) : [];
    pts = pts.slice(-state.range);
    $("krwNote").textContent = pts.length < 3 ? "국내 시세 추이는 GitHub Actions가 매일 자동으로 누적합니다. 데이터가 쌓이면 그래프가 채워집니다." : "한국금거래소 고시 시세 · 기간: " + pts[0].d + " ~ " + pts[pts.length - 1].d;
    var data = {
      labels: pts.map(function (p) { return p.d.slice(5).replace("-", "."); }),
      datasets: [
        { label: "내가 팔 때", data: pts.map(function (p) { return p.v; }), borderColor: "#B8945A", backgroundColor: function (ctx) { var a = ctx.chart.chartArea; if (!a) return "rgba(184,148,90,.15)"; var gr = ctx.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom); gr.addColorStop(0, "rgba(184,148,90,.28)"); gr.addColorStop(1, "rgba(184,148,90,0)"); return gr; }, fill: true, tension: .3, pointRadius: pts.length > 40 ? 0 : 3, borderWidth: 2 },
        { label: "내가 살 때", data: pts.map(function (p) { return p.b; }), borderColor: "#11251A", borderDash: [4, 4], fill: false, tension: .3, pointRadius: 0, borderWidth: 1.5 }
      ]
    };
    if (state.chart) { state.chart.data = data; state.chart.update("none"); return; }
    state.chart = new Chart($("krwChart"), {
      type: "line", data: data,
      options: {
        responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
        plugins: { legend: { labels: { color: "#3A4944", boxWidth: 12, font: { family: "Noto Sans KR" } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ": " + fmt(c.parsed.y) + "원"; } } } },
        scales: {
          x: { ticks: { color: "#7f978a", maxRotation: 0, autoSkip: true, maxTicksLimit: 7 }, grid: { color: "rgba(255,255,255,.05)" } },
          y: { ticks: { color: "#4F5C56", callback: function (v) { return (v / 10000).toLocaleString("ko-KR") + "만"; } }, grid: { color: "rgba(23,35,31,.07)" } }
        }
      }
    });
  }
  document.querySelectorAll("#rangeSeg button").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll("#rangeSeg button").forEach(function (x) { x.classList.remove("on"); });
      b.classList.add("on"); state.range = +b.dataset.r; renderKrwChart();
    });
  });

  /* ---------- TradingView 위젯 ---------- */
  function tv(id, name, cfg) {
    var box = $(id); if (!box) return;
    box.innerHTML = '<div class="tradingview-widget-container" style="height:100%;width:100%"><div class="tradingview-widget-container__widget" style="height:100%;width:100%"></div></div>';
    var s = document.createElement("script");
    s.src = "https://s3.tradingview.com/external-embedding/embed-widget-" + name + ".js";
    s.async = true; s.type = "text/javascript";
    s.innerHTML = JSON.stringify(cfg);
    box.firstChild.appendChild(s);
  }
  function tvChart(sym) {
    tv("tv-chart", "advanced-chart", { autosize: true, symbol: sym, interval: "60", timezone: "Asia/Seoul", theme: "dark", style: "3", locale: "kr", backgroundColor: "rgba(17,37,26,1)", gridColor: "rgba(255,255,255,0.05)", hide_side_toolbar: true, hide_top_toolbar: false, allow_symbol_change: false, save_image: false, calendar: false, support_host: "https://www.tradingview.com" });
  }
  function initTV() {
    tv("tv-ticker", "ticker-tape", {
      symbols: [
        { proName: "OANDA:XAUUSD", title: "국제 금" }, { proName: "OANDA:XAGUSD", title: "국제 은" },
        { proName: "OANDA:XPTUSD", title: "국제 백금" }, { proName: "FX_IDC:USDKRW", title: "원/달러" }
      ],
      showSymbolLogo: true, isTransparent: true, displayMode: "adaptive", colorTheme: "dark", locale: "kr"
    });
    tvChart("OANDA:XAUUSD");
    var mini = { width: "100%", height: "100%", locale: "kr", dateRange: "1M", colorTheme: "dark", isTransparent: true, autosize: true, trendLineColor: "rgba(228,204,150,1)", underLineColor: "rgba(228,204,150,0.15)" };
    tv("tv-mini-1", "mini-symbol-overview", Object.assign({ symbol: "OANDA:XAUUSD" }, mini));
    tv("tv-mini-2", "mini-symbol-overview", Object.assign({ symbol: "OANDA:XAGUSD" }, mini));
    tv("tv-mini-3", "mini-symbol-overview", Object.assign({ symbol: "FX_IDC:USDKRW" }, mini));
  }
  document.querySelectorAll("#tvSeg button").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll("#tvSeg button").forEach(function (x) { x.classList.remove("on"); });
      b.classList.add("on"); tvChart(b.dataset.s);
    });
  });

  /* ---------- 공지(뉴스) 롤링 ---------- */
  function initNews() {
    var fallback = [
      { title: "오늘의 금시세는 국제시세와 환율을 반영해 안내합니다.", link: "/price/" },
      { title: "금 매입 전 카카오톡(ID kegold)으로 예상 시세를 먼저 문의하세요.", link: "/appraisal/" }
    ];
    if (!$("noticeText") && !$("newsList")) return;
    loadJSON("/data/news.json?t=" + Date.now()).then(function (j) { return (j.items && j.items.length) ? j.items : null; }).catch(function () { return null; })
      .then(function (items) {
        var list = $("newsList");
        if (list) {
          list.innerHTML = items ? items.map(function (it) {
            var d = it.date ? new Date(it.date) : null, ds = d && !isNaN(d) ? kstDate(d).replace(/-/g, ".") : "";
            return '<li><a href="' + esc(it.link) + '" target="_blank" rel="noopener"><time>' + ds + "</time><h3>" + esc(it.title) + '</h3><i aria-hidden="true">↗</i></a></li>';
          }).join("") : '<li class="news-empty">지금은 뉴스를 불러올 수 없습니다. 잠시 후 다시 확인해 주세요.</li>';
        }
        var el = $("noticeText"); if (!el) return;
        var arr = items || fallback, i = 0;
        var show = function () {
          var it = arr[i % arr.length];
          el.textContent = it.title; el.href = it.link || "/news/";
          if (/^https?:/.test(it.link || "")) { el.target = "_blank"; el.rel = "noopener"; } else { el.removeAttribute("target"); }
        };
        show();
        if (arr.length > 1) setInterval(function () { el.classList.add("fade"); setTimeout(function () { i++; show(); el.classList.remove("fade"); }, 400); }, 4500);
      });
  }

  /* ---------- 금가루 배경 ---------- */
  function initDust() {
    var cv = $("dust"); if (!cv || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var ctx = cv.getContext("2d"), P = [], W, H, dpr = Math.min(devicePixelRatio || 1, 2);
    function size() { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size(); addEventListener("resize", size);
    var n = W < 600 ? 45 : 90;
    for (var i = 0; i < n; i++) P.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.8 + .3, s: Math.random() * .35 + .08, a: Math.random() * Math.PI * 2 });
    (function tick() {
      ctx.clearRect(0, 0, W, H);
      P.forEach(function (p) {
        p.y -= p.s; p.a += .02; p.x += Math.sin(p.a) * .2;
        if (p.y < -5) { p.y = H + 5; p.x = Math.random() * W; }
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7);
        ctx.fillStyle = "rgba(246,220,154," + (0.35 + Math.sin(p.a) * 0.3) + ")"; ctx.fill();
      });
      requestAnimationFrame(tick);
    })();
  }

  /* ---------- 내비게이션 ---------- */
  function initNav() {
    var gnb = $("gnb");
    if (gnb) { var on = gnb.querySelector(".on"); if (on && on.scrollIntoView && innerWidth < 900) gnb.scrollLeft = Math.max(0, on.offsetLeft - 40); }
    var top = document.querySelector(".fab-top");
    if (top) addEventListener("scroll", function () { top.classList.toggle("show", scrollY > 600); }, { passive: true });
  }

  /* ---------- 모달 ---------- */
  function initModal() {
    var b = C.brand;
    var T = {
      privacy: "<h3>개인정보처리방침</h3><p>" + esc(b.name) + "(이하 '회사')는 상담 및 거래를 위해 최소한의 개인정보(성명, 연락처)를 수집하며, 관계 법령에 따른 보관 기간이 지나면 지체 없이 파기합니다.</p><p>매입 거래 시 관련 법령에 따라 신분증 확인이 이루어질 수 있습니다.</p><p>개인정보 보호책임자: " + esc(b.owner) + " / " + esc(b.email) + "</p>",
      email: "<h3>이메일무단수집거부</h3><p>본 웹사이트에 게시된 이메일 주소가 전자우편 수집 프로그램이나 그 밖의 기술적 장치를 이용하여 무단으로 수집되는 것을 거부하며, 이를 위반 시 정보통신망법에 의해 처벌됨을 유념하시기 바랍니다.</p>"
    };
    var m = $("modal");
    document.querySelectorAll("[data-modal]").forEach(function (el) { el.addEventListener("click", function () { $("modalBody").innerHTML = T[el.dataset.modal]; m.hidden = false; }); });
    $("modalX").addEventListener("click", function () { m.hidden = true; });
    m.addEventListener("click", function (e) { if (e.target === m) m.hidden = true; });
    addEventListener("keydown", function (e) { if (e.key === "Escape") m.hidden = true; });
  }

  /* ---------- 문의 접수 ---------- */
  function initInquiry() {
    var f = $("inqForm"); if (!f) return;
    var EP = (C.inquiry && C.inquiry.endpoint) || "";
    var msg = $("inqMsg");
    var say = function (t, err) { msg.textContent = t; msg.classList.toggle("err", !!err); };
    $("iPhone").addEventListener("input", function (e) {
      var d = e.target.value.replace(/\D/g, "").slice(0, 11);
      e.target.value = d.length > 7 ? d.replace(/(\d{3})(\d{3,4})(\d{4})/, "$1-$2-$3") : d.length > 3 ? d.replace(/(\d{3})(\d+)/, "$1-$2") : d;
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var data = { name: $("iName").value.trim(), phone: $("iPhone").value.trim(), type: $("iType").value, message: $("iMsg").value.trim() };
      if (!data.name) return say("이름을 입력해 주세요.", true);
      if (!/^01[0-9]-?\d{3,4}-?\d{4}$/.test(data.phone)) return say("연락처를 정확히 입력해 주세요.", true);
      if (!$("iAgree").checked) return say("개인정보 수집·이용에 동의해 주세요.", true);
      if (!EP) {
        var body = "이름: " + data.name + "\n연락처: " + data.phone + "\n품목: " + data.type + "\n내용: " + data.message;
        location.href = "mailto:" + C.brand.email + "?subject=" + encodeURIComponent("[홈페이지 문의] " + data.type) + "&body=" + encodeURIComponent(body);
        return say("이메일 앱이 열리면 전송을 눌러주세요. 급하신 경우 전화나 카카오톡으로 연락 주세요.");
      }
      $("iSubmit").disabled = true; say("접수 중입니다…");
      fetch(EP, { method: "POST", mode: "no-cors", body: new URLSearchParams(data) })
        .then(function () { f.reset(); say("문의가 접수되었습니다. 곧 연락드리겠습니다."); })
        .catch(function () { say("접수에 실패했습니다. 전화나 카카오톡으로 연락 주세요.", true); })
        .then(function () { $("iSubmit").disabled = false; });
    });
  }

  /* ---------- 시작 ---------- */
  function refresh() { return Promise.all([loadLive(), loadKorea()]).then(function () { findPrev(); renderBoard(); }); }
  applyBrand(); initNav(); initModal(); initInquiry(); initNews(); initTV();
  Promise.all([loadStatic(), loadKorea()]).then(function () { findPrev(); renderBoard(); return refresh(); });
  setInterval(refresh, (C.live.refreshSec || 60) * 1000);
})();
