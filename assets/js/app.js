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

  var state = { current: null, history: [], prev: null, live: false, updatedAt: null, chart: null, range: 30 };

  /* ---------- 브랜드 정보 적용 ---------- */
  function applyBrand() {
    var b = C.brand;
    document.querySelectorAll("[data-brand]").forEach(function (el) { el.textContent = b[el.dataset.brand] || ""; });
    document.querySelectorAll("[data-brand-href]").forEach(function (el) { el.href = b[el.dataset.brandHref] || "#"; });
    document.querySelectorAll("[data-brand-tel]").forEach(function (el) { el.href = "tel:" + b.phone.replace(/[^0-9+]/g, ""); if (!el.classList.contains("btn") && !el.children.length) el.textContent = b.phone; });
    document.querySelectorAll("[data-brand-mail]").forEach(function (el) { el.href = "mailto:" + b.email; });
    $("year").textContent = new Date().getFullYear();
    var d = new Date();
    $("today").textContent = d.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", weekday: "long" });
  }

  /* ---------- 시세 계산 ---------- */
  function r1000(n) { return Math.round(n / 1000) * 1000; }
  function r10(n) { return Math.round(n / 10) * 10; }
  function compute(p) {
    if (!p || !p.xau || !p.usdkrw) return null;
    var g = C.unitGram, R = C.rates, k = p.usdkrw / OZ;
    var base24 = p.xau * k * g;
    var o = {
      gold24: { buy: r1000(base24 * R.gold24.buy), sell: r1000(base24 * R.gold24.sell) }
    };
    o.gold18 = { sell: r1000(o.gold24.sell * R.gold18.sell) };
    o.gold14 = { sell: r1000(o.gold24.sell * R.gold14.sell) };
    if (p.xpt) { var bp = p.xpt * k * g; o.platinum = { buy: r1000(bp * R.platinum.buy), sell: r1000(bp * R.platinum.sell) }; }
    if (p.xag) { var bs = p.xag * k * g; o.silver = { buy: r10(bs * R.silver.buy), sell: r10(bs * R.silver.sell) }; }
    if (C.manual) Object.keys(C.manual).forEach(function (key) { o[key] = Object.assign({}, o[key], C.manual[key]); });
    return o;
  }

  /* ---------- 데이터 로드 ---------- */
  function loadJSON(url) {
    return fetch(url, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function loadStatic() {
    return loadJSON("data/prices.json?t=" + Date.now()).then(function (j) {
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
    if (now == null || before == null) return '<span class="chg flat">&nbsp;</span>';
    var d = now - before, c = d > 0 ? "up" : d < 0 ? "down" : "flat";
    return '<span class="chg ' + c + '">' + fmt(Math.abs(d)) + "</span>";
  }
  function cell(v, pv, txt) {
    if (txt) return '<div class="pv"><b class="txt">' + txt + "</b></div>";
    return '<div class="pv"><b class="num">' + fmt(v) + "</b>" + chg(v, pv) + "</div>";
  }
  var lastBoard = "";
  function renderBoard() {
    var now = compute(state.current), pv = compute(state.prev) || {};
    if (!now) { $("board").innerHTML = '<p style="text-align:center;padding:30px 0;color:#9fb5a9">시세 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>'; return; }
    var g = function (o, k) { return o && o[k] != null ? o[k] : null; };
    var rows = [
      ["24K 금시세", "순금 99.9%", cell(now.gold24.buy, g(pv.gold24, "buy")), cell(now.gold24.sell, g(pv.gold24, "sell"))],
      ["18K 금시세", "75%", cell(0, 0, "제품시세적용"), cell(now.gold18.sell, g(pv.gold18, "sell"))],
      ["14K 금시세", "58.5%", cell(0, 0, "제품시세적용"), cell(now.gold14.sell, g(pv.gold14, "sell"))]
    ];
    if (now.platinum) rows.push(["백금시세", "Pt 99.95%", cell(now.platinum.buy, g(pv.platinum, "buy")), cell(now.platinum.sell, g(pv.platinum, "sell"))]);
    if (now.silver) rows.push(["은시세", "Ag 99.99%", cell(now.silver.buy, g(pv.silver, "buy")), cell(now.silver.sell, g(pv.silver, "sell"))]);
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
    $("buyback").innerHTML = items.map(function (i) { return "<li><span>" + esc(i[0]) + "</span><b>" + fmt(i[1]) + "</b></li>"; }).join("");

    // 업데이트 시각
    var t = state.updatedAt ? new Date(state.updatedAt) : null;
    $("updated").textContent = (t ? t.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) + " 기준" : "") +
      (state.sample ? " · 샘플 데이터 (자동 수집 전)" : state.live ? " · 국제시세·환율 실시간 반영" : " · 자동 수집 시세");
    $("liveDot").classList.toggle("off", !state.live);
    $("liveDot").textContent = state.live ? "LIVE" : "AUTO";

    renderIntl();
    renderProducts(now);
    calc();
    renderKrwChart();
  }
  function renderIntl() {
    var c = state.current || {}, p = state.prev || {};
    [["iXau", "xau", fmt2], ["iXag", "xag", fmt2], ["iXpt", "xpt", fmt2], ["iFx", "usdkrw", fmt2]].forEach(function (a) {
      $(a[0]).textContent = a[2](c[a[1]]);
      var e = $(a[0] + "C");
      if (c[a[1]] && p[a[1]]) {
        var d = c[a[1]] - p[a[1]], pct = (d / p[a[1]]) * 100;
        e.className = d > 0 ? "up" : d < 0 ? "down" : "";
        e.textContent = (d > 0 ? "▲ " : d < 0 ? "▼ " : "") + fmt2(Math.abs(d)) + " (" + (d >= 0 ? "+" : "-") + Math.abs(pct).toFixed(2) + "%)";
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
    var g24 = now.gold24.buy / C.unitGram;
    var sv = now.silver ? now.silver.buy / C.unitGram : null;
    var list = [
      ["골드바 3.75g", "1돈 · 순도 99.99%", BAR("3.75g", 1), g24 * 3.75 * 1.03],
      ["골드바 10g", "순도 99.99%", BAR("10g", 2), g24 * 10 * 1.025],
      ["골드바 37.5g", "10돈 · 순도 99.99%", BAR("37.5g", 3), g24 * 37.5 * 1.02],
      ["골드바 100g", "순도 99.99%", BAR("100g", 4), g24 * 100 * 1.015],
      ["순금 돌반지", "1돈 · 24K", RING, g24 * 3.75 + 40000],
      ["순금 기념메달", "5돈 · 24K", MEDAL, g24 * 18.75 + 60000],
      ["골드바 1kg", "순도 99.99%", BAR("1kg", 5), g24 * 1000 * 1.01],
      ["실버바 1kg", "순도 99.99%", SILVER, sv ? sv * 1000 : null]
    ];
    $("products").innerHTML = list.map(function (p) {
      return '<article class="prd"><div class="prd-img">' + p[2] + '</div><div class="prd-body"><h4>' + p[0] + "</h4><small>" + p[1] + "</small><b>" + (p[3] ? fmt(Math.round(p[3] / 1000) * 1000) + "원~" : "가격 문의") + "</b></div></article>";
    }).join("");
  }

  /* ---------- 계산기 ---------- */
  function calc() {
    var now = compute(state.current); if (!now) return;
    var pur = $("cPurity").value, w = parseFloat($("cWeight").value) || 0;
    var grams = $("cUnit").value === "don" ? w * C.unitGram : w;
    var per = { "24": now.gold24.sell, "18": now.gold18.sell, "14": now.gold14.sell, pt: now.platinum && now.platinum.sell, ag: now.silver && now.silver.sell }[pur];
    $("cResult").textContent = per ? fmt((per / C.unitGram) * grams) + "원" : "-";
  }
  ["cPurity", "cWeight", "cUnit"].forEach(function (id) { $(id).addEventListener("input", calc); $(id).addEventListener("change", calc); });

  /* ---------- 국내 시세 차트 (Chart.js) ---------- */
  function renderKrwChart() {
    if (!window.Chart) return;
    var today = kstDate();
    var pts = state.history.map(function (h) { var c = compute(h); return c && { d: h.d, v: c.gold24.sell, b: c.gold24.buy }; }).filter(Boolean);
    var cur = compute(state.current);
    if (cur) { pts = pts.filter(function (p) { return p.d !== today; }); pts.push({ d: today, v: cur.gold24.sell, b: cur.gold24.buy }); }
    pts = pts.slice(-state.range);
    $("krwNote").textContent = pts.length < 3 ? "국내 시세 추이는 GitHub Actions가 매일 자동으로 누적합니다. 데이터가 쌓이면 그래프가 채워집니다." : "기간: " + pts[0].d + " ~ " + pts[pts.length - 1].d;
    var data = {
      labels: pts.map(function (p) { return p.d.slice(5).replace("-", "."); }),
      datasets: [
        { label: "내가 팔 때", data: pts.map(function (p) { return p.v; }), borderColor: "#E7C78E", backgroundColor: function (ctx) { var a = ctx.chart.chartArea; if (!a) return "rgba(231,199,142,.2)"; var gr = ctx.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom); gr.addColorStop(0, "rgba(231,199,142,.35)"); gr.addColorStop(1, "rgba(231,199,142,0)"); return gr; }, fill: true, tension: .3, pointRadius: pts.length > 40 ? 0 : 3, borderWidth: 2 },
        { label: "내가 살 때", data: pts.map(function (p) { return p.b; }), borderColor: "#8d9b95", borderDash: [4, 4], fill: false, tension: .3, pointRadius: 0, borderWidth: 1.5 }
      ]
    };
    if (state.chart) { state.chart.data = data; state.chart.update("none"); return; }
    state.chart = new Chart($("krwChart"), {
      type: "line", data: data,
      options: {
        responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
        plugins: { legend: { labels: { color: "#cfdcd4", boxWidth: 12 } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ": " + fmt(c.parsed.y) + "원"; } } } },
        scales: {
          x: { ticks: { color: "#7f978a", maxRotation: 0, autoSkip: true, maxTicksLimit: 7 }, grid: { color: "rgba(255,255,255,.05)" } },
          y: { ticks: { color: "#7f978a", callback: function (v) { return (v / 10000).toLocaleString("ko-KR") + "만"; } }, grid: { color: "rgba(255,255,255,.06)" } }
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
    tv("tv-chart", "advanced-chart", { autosize: true, symbol: sym, interval: "60", timezone: "Asia/Seoul", theme: "dark", style: "3", locale: "kr", backgroundColor: "rgba(48,60,58,1)", gridColor: "rgba(255,255,255,0.05)", hide_side_toolbar: true, hide_top_toolbar: false, allow_symbol_change: false, save_image: false, calendar: false, support_host: "https://www.tradingview.com" });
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
    var mini = { width: "100%", height: "100%", locale: "kr", dateRange: "1M", colorTheme: "dark", isTransparent: true, autosize: true, trendLineColor: "rgba(231,199,142,1)", underLineColor: "rgba(231,199,142,0.15)" };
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
      { title: C.brand.name + " 홈페이지가 새롭게 오픈했습니다.", link: "#price" },
      { title: "오늘의 금시세는 국제시세와 환율을 실시간으로 반영합니다.", link: "#price" },
      { title: "금 매입 전 카카오톡으로 예상 시세를 먼저 문의하세요.", link: "#deal" }
    ];
    loadJSON("data/news.json?t=" + Date.now()).then(function (j) { return (j.items && j.items.length) ? j.items : fallback; }).catch(function () { return fallback; })
      .then(function (items) {
        var i = 0, el = $("noticeText");
        var show = function () {
          var it = items[i % items.length];
          el.textContent = it.title; el.href = it.link || "#price";
          if (/^https?:/.test(it.link || "")) { el.target = "_blank"; el.rel = "noopener"; } else { el.removeAttribute("target"); }
        };
        show();
        if (items.length > 1) setInterval(function () { el.classList.add("fade"); setTimeout(function () { i++; show(); el.classList.remove("fade"); }, 400); }, 4500);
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
    var bg = $("burger"), gnb = $("gnb");
    bg.addEventListener("click", function () { var o = gnb.classList.toggle("open"); bg.setAttribute("aria-expanded", o); });
    gnb.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { gnb.classList.remove("open"); bg.setAttribute("aria-expanded", false); }); });
    var links = {}; gnb.querySelectorAll("a").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting && links[e.target.id]) { Object.values(links).forEach(function (l) { l.classList.remove("on"); }); links[e.target.id].classList.add("on"); } });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(links).forEach(function (id) { var s = $(id); if (s) io.observe(s); });
    var top = document.querySelector(".fab-top");
    addEventListener("scroll", function () { top.classList.toggle("show", scrollY > 600); }, { passive: true });
  }

  /* ---------- 모달 ---------- */
  function initModal() {
    var b = C.brand;
    var T = {
      privacy: "<h3>개인정보처리방침</h3><p>" + esc(b.name) + "(이하 '회사')는 상담 및 거래를 위해 최소한의 개인정보(성명, 연락처)를 수집하며, 관계 법령에 따른 보관 기간이 지나면 지체 없이 파기합니다.</p><p>매입 거래 시 관련 법령에 따라 신분증 확인이 이루어질 수 있습니다.</p><p>개인정보 보호책임자: " + esc(b.owner) + " / " + esc(b.email) + "</p><p style='color:#888;font-size:12px'>※ 임시 문안입니다. 실제 운영 전 전문가 검토 후 교체하세요.</p>",
      email: "<h3>이메일무단수집거부</h3><p>본 웹사이트에 게시된 이메일 주소가 전자우편 수집 프로그램이나 그 밖의 기술적 장치를 이용하여 무단으로 수집되는 것을 거부하며, 이를 위반 시 정보통신망법에 의해 처벌됨을 유념하시기 바랍니다.</p>"
    };
    var m = $("modal");
    document.querySelectorAll("[data-modal]").forEach(function (el) { el.addEventListener("click", function () { $("modalBody").innerHTML = T[el.dataset.modal]; m.hidden = false; }); });
    $("modalX").addEventListener("click", function () { m.hidden = true; });
    m.addEventListener("click", function (e) { if (e.target === m) m.hidden = true; });
    addEventListener("keydown", function (e) { if (e.key === "Escape") m.hidden = true; });
  }

  /* ---------- 문의 접수 + 실시간 문의판 (실제 접수 건만 표시) ---------- */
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
        .then(function () { f.reset(); say("문의가 접수되었습니다. 곧 연락드리겠습니다."); setTimeout(loadLive, 1500); })
        .catch(function () { say("접수에 실패했습니다. 전화나 카카오톡으로 연락 주세요.", true); })
        .then(function () { $("iSubmit").disabled = false; });
    });
    function render(rows) {
      var tr = $("liveTrack");
      if (!rows.length) {
        tr.className = "live-track";
        tr.innerHTML = '<div class="live-empty">아직 접수된 문의가 없습니다.<br>왼쪽에서 첫 문의를 남겨주세요.</div>';
        return;
      }
      var row = function (r) {
        var done = /완료/.test(r.status || "");
        return '<div class="live-row"><span>' + esc(r.date || "") + '</span><span class="st ' + (done ? "done" : "new") + '">' + (done ? "상담완료" : "접수") + "</span><span>" + esc(r.name || "") + "</span><span>" + esc(r.phone || "") + "</span><span>" + esc(r.type || "") + "</span></div>";
      };
      var html = rows.map(row).join("");
      var roll = rows.length > 6;
      tr.innerHTML = roll ? html + html : html;   // 목록이 길면 같은 목록을 이어 붙여 끊김 없이 순환
      tr.className = "live-track" + (roll ? " roll" : "");
      tr.style.setProperty("--dur", rows.length * 3 + "s");
    }
    function loadLive() {
      if (!EP) return render([]);
      fetch(EP + (EP.indexOf("?") > -1 ? "&" : "?") + "list=1&t=" + Date.now())
        .then(function (r) { return r.json(); })
        .then(function (j) { render((j.items || []).slice(0, 30)); })
        .catch(function () { render([]); });
    }
    loadLive(); setInterval(loadLive, 60000);
  }

  /* ---------- 시작 ---------- */
  function refresh() { return loadLive().then(function () { findPrev(); renderBoard(); }); }
  applyBrand(); initNav(); initModal(); initInquiry(); initDust(); initNews(); initTV();
  loadStatic().then(function () { findPrev(); renderBoard(); return refresh(); });
  setInterval(refresh, (C.live.refreshSec || 60) * 1000);
})();
