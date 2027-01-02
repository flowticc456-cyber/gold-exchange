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
V = "11"  # CSS/JS 캐시 갱신용 버전


def rd(name):
    with open(os.path.join(P, name), encoding="utf-8") as f:
        return f.read()


PAGES = [
    # path, 메뉴 이름(페이지 제목), title, description, 머리 설명, sections
    ("/", "홈",
     "한국평가금거래소 | 오늘 금시세 · 금값 · 금매입 · 골드바",
     "한국평가금거래소(KOREA EVALUATION GOLD) 강서본점 - 오늘의 금시세(순금 1돈·18K·14K), 은시세, 백금시세. 금·은·백금·다이아몬드·명품시계 24시간 매입·판매. 마곡역 4번 출구 앞.",
     "", ["home"]),
    ("/price/", "국내시세",
     "국내 금시세 · 오늘 순금 1돈 가격 | 한국평가금거래소",
     "오늘의 국내 금시세(순금·18K·14K·백금·은, 살 때·팔 때), 제품별 매입시세, 1개월·3개월·1년 시세 추이와 내 금 예상 매입가 계산기.",
     "오늘의 살 때·팔 때 시세와 제품별 매입시세, 시세 추이를 확인하세요.", ["price"]),
    ("/world/", "국외시세",
     "국제 금시세 · 금·은·백금·환율 실시간 차트 | 한국평가금거래소",
     "국제 금·은·백금 시세(USD/oz)와 원/달러 환율, 실시간 국제 시세 차트.",
     "국내 시세의 기준이 되는 국제 금·은·백금 시세와 원/달러 환율입니다.", ["world"]),
    ("/appraisal/", "감정·매입",
     "감정·매입 · 금·은·백금·명품시계 매입 | 한국평가금거래소",
     "순금·18K·14K·골드바·백금·다이아몬드, 금니·유품 등 고금, 명품시계·명품주얼리(까르띠에·부쉐론·그라프·반클리프·다미아니)까지. 보는 앞에서 감정하고 당일 시세로 매입합니다. 매입 절차와 준비물 안내.",
     "보는 앞에서 순도와 중량을 확인하고, 오늘 시세대로 매입합니다.", ["appraisal"]),
    ("/product/", "제품안내",
     "제품안내 · 골드바·실버바·돌반지 가격 | 한국평가금거래소",
     "오늘 금시세 기준 골드바(3.75g·10g·37.5g·100g·1kg), 실버바, 순금 돌반지 예상 가격.",
     "골드바·실버바·순금 돌반지를 오늘 금시세 기준으로 안내합니다.", ["product"]),
    ("/news/", "뉴스센터",
     "뉴스센터 · 오늘의 금시세 뉴스 | 한국평가금거래소",
     "금값·금시세 관련 최신 뉴스를 모아 보여드립니다.",
     "금값과 금시세에 관한 최신 기사를 모았습니다.", ["news"]),
    ("/branch/", "오시는길",
     "오시는길 · 강서본점 (마곡역 4번 출구) | 한국평가금거래소",
     "한국평가금거래소 강서본점: 서울특별시 강서구 공항대로 186, 로뎀타워 1층 (마곡역 4번 출구 앞). 24시간 매입·판매, 오후 8시 이후 예약.",
     "서울특별시 강서구 공항대로 186, 로뎀타워 1층 · 마곡역 4번 출구 앞", ["branch"]),
    ("/franchise/", "창업안내",
     "창업안내 · 가맹 상담 | 한국평가금거래소",
     "한국평가금거래소 창업·가맹 상담 안내. 문의를 남겨주시면 창업 조건과 절차를 안내해 드립니다.",
     "한국평가금거래소와 함께할 파트너 상담을 받고 있습니다.", ["franchise"]),
    ("/faq/", "자주묻는질문",
     "자주묻는질문 · 금 매입·판매 FAQ | 한국평가금거래소",
     "금 시세 산정 방식, 보증서 없는 금 매입, 금니·파손 제품, 24시간 거래와 예약, 명품시계 매입 기준 등 자주 묻는 질문.",
     "궁금하신 점을 먼저 확인해 보세요.", ["faq"]),
    ("/contact/", "문의하기",
     "문의하기 · 금 매입 상담 | 한국평가금거래소",
     "전화 02-6954-0182 · 010-5704-0182, 카카오톡 ID kegold. 금·은·백금·명품시계 매입과 골드바 구매 상담을 남겨주세요.",
     "남겨주시면 빠르게 연락드리겠습니다.", ["contact"]),
    ("/about/", "회사소개",
     "회사소개 | 한국평가금거래소",
     "투명한 시세, 보는 앞에서 감정, 즉시 지급을 원칙으로 하는 한국평가금거래소 강서본점을 소개합니다. 대표 안종국.",
     "믿고 맡길 수 있는 금 거래를 약속합니다.", ["about"]),
]

# 예전 주소 → 새 주소 (검색엔진·즐겨찾기 연결 유지)
REDIRECTS = {"/chart/": "/price/", "/items/": "/appraisal/", "/deal/": "/appraisal/"}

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


def build(path, label, title, desc, lead, secs):
    board = rd("part-board.html")
    body = []
    if path != "/":
        tabs = ""
        if path in ("/price/", "/world/"):
            tabs = '<nav class="subtabs" aria-label="시세조회">' + "".join(
                f'<a href="{h}"{" class=\"on\" aria-current=\"page\"" if h == path else ""}>{t}</a>'
                for h, t in (("/price/", "국내시세"), ("/world/", "국외시세"))) + "</nav>"
        crumb = '<a href="/">홈</a><span>›</span>' + ('<a href="/price/">시세조회</a><span>›</span>' if tabs else "") + f"<span>{label}</span>"
        body.append(f'''<section class="page-head">
  <div class="wrap">
    <nav class="crumb" aria-label="현재 위치">{crumb}</nav>
    <h1>{label}</h1>
    {f'<p>{lead}</p>' if lead else ''}
    {tabs}
  </div>
</section>
''')
    for sname in secs:
        body.append(rd(f"sec-{sname}.html").replace("{{BOARD}}", board))
    header = rd("header.html")
    group = "/price/" if path in ("/price/", "/world/") else path
    header = header.replace(f'<a href="{group}" data-group="price">', f'<a href="{group}" data-group="price" class="on" aria-current="page">', 1) if group == "/price/" \
        else header.replace(f'<a href="{path}">', f'<a href="{path}" class="on" aria-current="page">', 1)
    if path in ("/price/", "/world/"):
        header = header.replace(f'<a href="{path}">', f'<a href="{path}" class="on">', 1)
    html = build_head(path, title, desc) + "<body>\n\n" + header + "<main>\n" + "".join(body) + "</main>" + rd("tail.html").replace("{{V}}", V)
    out = os.path.join(ROOT, path.strip("/"), "index.html") if path != "/" else os.path.join(ROOT, "index.html")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(html)
    return out


def redirect_page(old, new):
    out = os.path.join(ROOT, old.strip("/"), "index.html")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(f'''<!DOCTYPE html>
<html lang="ko"><head><meta charset="UTF-8"><title>페이지 이동 | 한국평가금거래소</title>
<meta name="robots" content="noindex,follow"><link rel="canonical" href="{SITE}{new}">
<meta http-equiv="refresh" content="0; url={new}"><script>location.replace("{new}")</script></head>
<body><p><a href="{new}">새 페이지로 이동합니다</a></p></body></html>
''')
    return out


def sitemap():
    urls = "".join(f"  <url>\n    <loc>{SITE}{p[0]}</loc>\n    <changefreq>{'hourly' if p[0] in ('/', '/price/', '/world/', '/product/', '/news/') else 'weekly'}</changefreq>\n    <priority>{'1.0' if p[0] == '/' else '0.8'}</priority>\n  </url>\n" for p in PAGES)
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "</urlset>\n")


if __name__ == "__main__":
    for p in PAGES:
        print("built", os.path.relpath(build(*p), ROOT))
    for o, n in REDIRECTS.items():
        print("redirect", os.path.relpath(redirect_page(o, n), ROOT))
    sitemap()
    print("built sitemap.xml")
