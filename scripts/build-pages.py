#!/usr/bin/env python3
"""메뉴별 상세페이지 생성기

src/parts/ 의 공통 조각(head, header, tail)과 섹션 조각을 합쳐
index.html, chart/index.html, items/index.html ... 을 만듭니다.

사용법:  python3 scripts/build-pages.py
(섹션 내용을 고칠 때는 src/parts/sec-*.html 을 수정한 뒤 다시 실행하세요.
 상호·연락처·영업시간 등은 assets/js/config.js 만 고치면 모든 페이지에 반영됩니다.)
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, "src", "parts")
SITE = "https://kegold.co.kr"
V = "10"  # CSS/JS 캐시 갱신용 버전


def rd(name):
    with open(os.path.join(P, name), encoding="utf-8") as f:
        return f.read()


PAGES = [
    # path, nav label, title, description, sections
    ("/", "실시간 금시세",
     "한국평가금거래소 | 오늘 금시세 · 금값 · 금매입 · 골드바",
     "한국평가금거래소(KOREA EVALUATION GOLD) 강서본점 - 오늘의 실시간 금시세(순금 1돈·18K·14K), 은시세, 백금시세. 금·은·백금·다이아몬드·명품시계 24시간 매입·판매. 마곡역 4번 출구 앞.",
     ["price", "quick"]),
    ("/chart/", "시세차트",
     "시세차트 · 금값 추이와 국제 시세 | 한국평가금거래소",
     "국내 순금 1돈 시세 추이(1개월·3개월·1년)와 국제 금·은·백금·환율 실시간 차트, 내 금 예상 매입가 계산기.",
     ["chart", "calc"]),
    ("/items/", "취급품목",
     "취급품목 · 금·은·백금·고금·명품시계 매입 | 한국평가금거래소",
     "순금·18K·14K·골드바·실버바·백금·다이아몬드, 금니·유품 등 고금·폐금, 롤렉스·까르띠에·오메가 등 명품시계까지 매입합니다.",
     ["items"]),
    ("/product/", "제품안내",
     "제품안내 · 골드바·실버바·돌반지 가격 | 한국평가금거래소",
     "오늘 금시세 기준 골드바(3.75g·10g·37.5g·100g·1kg), 실버바, 순금 돌반지·기념메달 예상 가격.",
     ["product"]),
    ("/deal/", "매입안내",
     "매입안내 · 금 파는 방법과 준비물 | 한국평가금거래소",
     "방문·출장 예약부터 정밀 감정, 시세 확인, 즉시 지급까지. 금·은·백금·명품시계 매입 절차와 준비물 안내.",
     ["deal"]),
    ("/faq/", "자주묻는질문",
     "자주묻는질문 · 금 매입·판매 FAQ | 한국평가금거래소",
     "금 시세 산정 방식, 보증서 없는 금 매입, 금니·파손 제품, 24시간 거래와 예약, 명품시계 매입 기준 등 자주 묻는 질문.",
     ["faq"]),
    ("/contact/", "문의하기",
     "문의하기 · 금 매입 상담 | 한국평가금거래소",
     "전화 02-6954-0182 · 010-5704-0182, 카카오톡 ID kegold. 금·은·백금·명품시계 매입과 골드바 구매 상담을 남겨주세요.",
     ["contact"]),
    ("/branch/", "지점안내",
     "지점안내 · 강서본점 (마곡역 4번 출구) | 한국평가금거래소",
     "한국평가금거래소 강서본점: 서울특별시 강서구 공항대로 186, 로뎀타워 1층 (마곡역 4번 출구 앞). 24시간 매입·판매, 오후 8시 이후 예약.",
     ["branch"]),
    ("/about/", "회사소개",
     "회사소개 | 한국평가금거래소",
     "투명한 시세, 정밀 감정, 즉시 지급을 원칙으로 하는 한국평가금거래소 강서본점을 소개합니다. 대표 안종국.",
     ["about"]),
]

QUICK = [
    ("/chart/", "시세차트", "금값 추이와 국제 시세, 내 금 계산기"),
    ("/items/", "취급품목", "귀금속·고금·명품시계 매입 품목"),
    ("/product/", "제품안내", "골드바·실버바·돌반지 오늘 가격"),
    ("/deal/", "매입안내", "금 파는 방법과 준비물"),
    ("/faq/", "자주묻는질문", "시세·감정·예약 궁금증 해결"),
    ("/contact/", "문의하기", "전화·카카오톡·온라인 상담"),
    ("/branch/", "지점안내", "강서본점 · 마곡역 4번 출구 앞"),
    ("/about/", "회사소개", "한국평가금거래소 이야기"),
]


def quick_section():
    cards = "".join(
        f'<a class="qk" href="{href}"><b>{t}</b><span>{d}</span><i aria-hidden="true">→</i></a>'
        for href, t, d in QUICK)
    return f'''<section class="sec quick" id="quick">
  <div class="wrap">
    <div class="store-strip">
      <div><small>강서본점</small><b data-brand="address">서울특별시 강서구 공항대로 186, 로뎀타워 1층</b><span data-brand="addressNote">마곡동 · 마곡역 4번 출구 앞</span></div>
      <div><small>영업시간</small><b>24시간 매입·판매</b><span>오후 8시 이후 매장·출장 예약</span></div>
      <div><small>상담</small><b><a data-brand-tel href="tel:0269540182">02-6954-0182</a></b><span><a data-brand-tel2 href="tel:01057040182">010-5704-0182</a> · 카톡 ID <a class="link" data-kakao href="#">kegold</a></span></div>
    </div>
    <div class="qk-grid">{cards}</div>
  </div>
</section>
'''


def strip_heading(html):
    """상세페이지에서는 페이지 제목이 위에 있으므로 섹션 안 제목/설명은 뺍니다."""
    html = re.sub(r'\s*<img class="sec-mark"[^>]*>', "", html)
    html = re.sub(r'\s*<h2 class="sec-title[^"]*">[\s\S]*?</h2>', "", html, count=1)
    m = re.search(r'\s*<p class="sec-desc[^"]*">([\s\S]*?)</p>', html)
    desc = ""
    if m:
        desc = m.group(1)
        html = html[:m.start()] + html[m.end():]
    return html, desc


def jsonld(path, title, desc):
    org = {"@type": "Organization", "@id": SITE + "/#org", "name": "한국평가금거래소", "alternateName": "KOREA EVALUATION GOLD",
           "url": SITE + "/", "logo": SITE + "/assets/img/icon-512.png"}
    store = {"@type": "Store", "@id": SITE + "/#store", "name": "한국평가금거래소 강서본점", "url": SITE + "/",
             "image": SITE + "/assets/img/og.png", "telephone": "+82-2-6954-0182", "priceRange": "₩₩",
             "address": {"@type": "PostalAddress", "streetAddress": "공항대로 186, 로뎀타워 1층", "addressLocality": "강서구",
                         "addressRegion": "서울특별시", "addressCountry": "KR"},
             "parentOrganization": {"@id": SITE + "/#org"}}
    graph = []
    if path == "/":
        graph = [org, store, {"@type": "WebSite", "@id": SITE + "/#website", "url": SITE + "/", "name": "한국평가금거래소",
                              "inLanguage": "ko-KR", "publisher": {"@id": SITE + "/#org"}}]
    elif path == "/branch/" or path == "/contact/":
        graph = [store]
    if path != "/":
        graph.append({"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "홈", "item": SITE + "/"},
            {"@type": "ListItem", "position": 2, "name": title.split(" | ")[0].split(" · ")[0], "item": SITE + path}]})
    out = ""
    if graph:
        out += '<script type="application/ld+json">\n' + json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False) + "\n</script>\n"
    if path == "/faq/":
        faq = rd("sec-faq.html")
        qa = re.findall(r'<summary><span class="q">Q</span>(.*?)</summary><p>(.*?)</p>', faq)
        out += '<script type="application/ld+json">\n' + json.dumps({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in qa]}, ensure_ascii=False) + "\n</script>\n"
    return out


def build_head(path, title, desc):
    h = rd("head.html")
    h = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", h)
    h = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{desc}">', h)
    h = re.sub(r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{SITE}{path}">', h)
    h = re.sub(r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{title}">', h)
    h = re.sub(r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{desc}">', h)
    h = re.sub(r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{SITE}{path}">', h)
    h = re.sub(r'<script type="application/ld\+json">[\s\S]*?</script>\n?', "", h)
    h = h.replace('href="assets/', 'href="/assets/').replace('src="assets/', 'src="/assets/')
    h = re.sub(r'(/assets/css/style\.css)\?v=\d+', r"\1?v=" + V, h)
    h = h.replace("<link rel=\"preconnect\"", jsonld(path, title, desc) + "<link rel=\"preconnect\"", 1)
    return h


def build(path, label, title, desc, secs):
    body = []
    if path != "/":
        parts = []
        lead = ""
        for s in secs:
            html, d = strip_heading(rd(f"sec-{s}.html"))
            lead = lead or d
            parts.append(html)
        body.append(f'''<section class="page-head">
  <div class="wrap">
    <nav class="crumb" aria-label="현재 위치"><a href="/">홈</a><span>›</span><span>{label}</span></nav>
    <h1>{label}</h1>
    {f'<p>{lead}</p>' if lead else ''}
  </div>
</section>
''')
        body += parts
    else:
        body.append(rd("sec-price.html"))
        body.append(quick_section())
    header = rd("header.html").replace(f'<a href="{path}">', f'<a href="{path}" class="on" aria-current="page">', 1)
    html = build_head(path, title, desc) + "<body>\n\n" + header + "<main>\n" + "".join(body) + "</main>" + rd("tail.html").replace("{{V}}", V)
    out = os.path.join(ROOT, path.strip("/"), "index.html") if path != "/" else os.path.join(ROOT, "index.html")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(html)
    return out


def sitemap():
    urls = "".join(f"  <url>\n    <loc>{SITE}{p[0]}</loc>\n    <changefreq>{'hourly' if p[0] in ('/', '/chart/', '/product/') else 'weekly'}</changefreq>\n    <priority>{'1.0' if p[0] == '/' else '0.8'}</priority>\n  </url>\n" for p in PAGES)
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "</urlset>\n")


if __name__ == "__main__":
    for p in PAGES:
        print("built", os.path.relpath(build(*p), ROOT))
    sitemap()
    print("built sitemap.xml")
