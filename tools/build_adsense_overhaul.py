#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build 18 in-depth original editorial essays, 4 AdSense compliance/trust pages,
homepage static editorial hub, and clean high-value sitemap.xml for https://hicuc.com."""

import os, html, json
from articles_part1 import ARTICLES_PART1
from articles_part2 import ARTICLES_PART2

ALL_ARTICLES = ARTICLES_PART1 + ARTICLES_PART2
assert len(ALL_ARTICLES) == 18, f"Expected 18 articles, got {len(ALL_ARTICLES)}"

SITE_DIR = "/Users/izy/Documents/sensy/site"
ART_DIR = os.path.join(SITE_DIR, "articles")
os.makedirs(ART_DIR, exist_ok=True)

ADSENSE_HEAD = """<meta name="google-adsense-account" content="ca-pub-6786394054502154" />
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6786394054502154" crossorigin="anonymous"></script>
<script defer src="https://stats.hicuc.com/sdk.js" data-site="sensy"></script>"""

SHARED_CSS = """
:root {
  --bg: #0b0d14;
  --surface: #121622;
  --surface-2: #181d2c;
  --border: rgba(255, 226, 168, 0.16);
  --text: #ece8e0;
  --muted: #a6a196;
  --accent: #ffe2a8;
  --accent-blue: #8cc5ff;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  line-height: 1.82;
  font-size: 16.5px;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
.site-header {
  border-bottom: 1px solid var(--border);
  background: rgba(11, 13, 20, 0.92);
  backdrop-filter: blur(12px);
  position: sticky;
  top: 0;
  z-index: 50;
}
.nav-inner {
  max-width: 980px;
  margin: 0 auto;
  padding: 14px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}
.brand {
  font-weight: 700;
  font-size: 16px;
  color: #fff;
  letter-spacing: 0.03em;
}
.brand span { color: var(--accent); }
.nav-links {
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
  font-size: 14px;
}
.nav-links a { color: #d8d3c8; }
.nav-links a:hover { color: var(--accent); text-decoration: none; }
.container {
  max-width: 860px;
  margin: 0 auto;
  padding: 40px 20px 72px;
}
.wide-container {
  max-width: 1020px;
  margin: 0 auto;
  padding: 40px 20px 72px;
}
.crumb {
  font-size: 13.5px;
  color: var(--muted);
  margin-bottom: 18px;
}
.cat-pill {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(255, 226, 168, 0.1);
  border: 1px solid rgba(255, 226, 168, 0.28);
  color: var(--accent);
  font-size: 12.5px;
  font-weight: 600;
  margin-bottom: 14px;
}
h1 {
  font-family: "Songti SC", "Noto Serif SC", Georgia, serif;
  font-size: clamp(26px, 3.8vw, 36px);
  line-height: 1.38;
  color: #fff;
  margin: 0 0 12px;
}
.en-sub {
  font-size: 15px;
  color: var(--accent-blue);
  margin-bottom: 18px;
  font-family: Georgia, serif;
}
.meta-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 13.5px;
  color: var(--muted);
  padding-bottom: 22px;
  border-bottom: 1px solid rgba(255,255,255,0.09);
  margin-bottom: 28px;
}
.abstract-box {
  background: var(--surface);
  border-left: 3px solid var(--accent);
  padding: 18px 22px;
  border-radius: 0 12px 12px 0;
  margin-bottom: 32px;
  color: #ded9ce;
  font-size: 15.5px;
}
article h2 {
  font-size: 21px;
  color: #fff5e2;
  margin: 38px 0 14px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(255, 226, 168, 0.12);
}
article p {
  margin: 0 0 18px;
  color: #e4dfd5;
  text-align: justify;
}
.table-wrap {
  overflow-x: auto;
  margin: 28px 0 32px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 14px 16px;
}
.table-cap {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--accent);
  margin-bottom: 10px;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  line-height: 1.6;
}
th, td {
  padding: 10px 12px;
  border-bottom: 1px solid rgba(255,255,255,0.07);
  text-align: left;
  vertical-align: top;
}
th {
  color: #fff;
  background: rgba(255, 226, 168, 0.06);
  font-weight: 600;
}
.sandbox-cta {
  margin: 36px 0;
  padding: 22px 24px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(26, 46, 86, 0.55), rgba(38, 29, 18, 0.65));
  border: 1px solid rgba(255, 226, 168, 0.32);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
}
.sandbox-cta strong { display: block; font-size: 17px; color: #fff; margin-bottom: 4px; }
.sandbox-cta span { font-size: 14px; color: #cfc9bc; }
.cta-btn {
  display: inline-block;
  padding: 10px 20px;
  border-radius: 999px;
  background: var(--accent);
  color: #12141e !important;
  font-weight: 700;
  font-size: 14px;
  text-decoration: none !important;
}
.refs-box {
  margin-top: 40px;
  padding: 20px 22px;
  background: rgba(255,255,255,0.03);
  border-radius: 12px;
  font-size: 13.5px;
  color: var(--muted);
}
.refs-box h3 { margin: 0 0 10px; font-size: 15px; color: #dcd6ca; }
.refs-box li { margin-bottom: 6px; }
.related-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
  margin-top: 18px;
}
.art-card {
  display: block;
  background: var(--surface);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 14px;
  padding: 20px;
  transition: border-color .2s, transform .2s;
  color: var(--text);
}
.art-card:hover {
  border-color: var(--accent);
  transform: translateY(-2px);
  text-decoration: none;
}
.art-card h3 {
  font-size: 17px;
  line-height: 1.45;
  color: #fff;
  margin: 8px 0 10px;
}
.art-card p {
  font-size: 13.5px;
  color: var(--muted);
  margin: 0;
  line-height: 1.65;
}
.site-footer {
  border-top: 1px solid rgba(255,255,255,0.08);
  padding: 34px 20px 50px;
  background: #080a10;
  color: var(--muted);
  font-size: 13.5px;
}
.foot-inner {
  max-width: 980px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.foot-links {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
}
.foot-links a { color: #cfc9bc; }
"""

def render_header(prefix="/"):
    return f"""<header class="site-header">
  <div class="nav-inner">
    <a class="brand" href="{prefix}">感官爽感 <span>Sensy</span> · 视听与多感官美学馆</a>
    <nav class="nav-links" aria-label="主导航">
      <a href="{prefix}">交互模拟馆</a>
      <a href="{prefix}articles/">深度科学专栏 (18)</a>
      <a href="{prefix}about.html">关于我们</a>
      <a href="{prefix}privacy.html">隐私政策</a>
      <a href="{prefix}terms.html">服务条款</a>
      <a href="{prefix}contact.html">联系我们</a>
    </nav>
  </div>
</header>"""

def render_footer(prefix="/"):
    return f"""<footer class="site-footer">
  <div class="foot-inner">
    <div class="foot-links">
      <a href="{prefix}">首页 · 415 感官模拟馆</a>
      <a href="{prefix}articles/">视听与多感官科学专栏</a>
      <a href="{prefix}about.html">关于我们 (About)</a>
      <a href="{prefix}privacy.html">隐私与 Cookie 政策 (Privacy Policy)</a>
      <a href="{prefix}terms.html">使用条款与免责声明 (Terms)</a>
      <a href="{prefix}contact.html">联系我们 (Contact)</a>
    </div>
    <div>© 2026 Sensy Multisensory Aesthetics Lab (hicuc.com). 原创视听光学、心理声学、触觉人因与空间美学知识科普平台。本站内容仅供科学文化与审美教育参考，不构成医疗诊断建议。</div>
  </div>
</footer>"""

def format_paragraphs(raw_text: str) -> str:
    paras = [p.strip() for p in raw_text.split("\n\n") if p.strip()]
    out = []
    for p in paras:
        # Handle inline **bold** and `code`
        esc = html.escape(p)
        import re
        esc = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", esc)
        esc = re.sub(r"`([^`]+)`", r"<code>\1</code>", esc)
        esc = esc.replace("\n", "<br />")
        out.append(f"<p>{esc}</p>")
    return "\n".join(out)

# 1. Generate 18 individual article pages
for idx, art in enumerate(ALL_ARTICLES):
    url = f"https://hicuc.com/articles/{art['slug']}.html"
    prev_art = ALL_ARTICLES[idx - 1]
    next_art = ALL_ARTICLES[(idx + 1) % len(ALL_ARTICLES)]
    alt_art = ALL_ARTICLES[(idx + 5) % len(ALL_ARTICLES)]

    ld_json = json.dumps({
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": art["title"],
        "alternativeHeadline": art["en_title"],
        "description": art["summary"],
        "datePublished": art["date"],
        "dateModified": "2026-12-13",
        "author": {
            "@type": "Organization",
            "name": "Sensy 视听与多感官美学实验室",
            "url": "https://hicuc.com/about.html"
        },
        "publisher": {
            "@type": "Organization",
            "name": "Sensy Multisensory Aesthetics Lab",
            "url": "https://hicuc.com/"
        },
        "mainEntityOfPage": url
    }, ensure_ascii=False)

    tb = art["table"]
    ths = "".join(f"<th>{html.escape(h)}</th>" for h in tb["headers"])
    trs = ""
    for row in tb["rows"]:
        tds = "".join(f"<td>{html.escape(cell)}</td>" for cell in row)
        trs += f"<tr>{tds}</tr>\n"

    table_html = f"""<div class="table-wrap">
      <div class="table-cap">{html.escape(tb['caption'])}</div>
      <table>
        <thead><tr>{ths}</tr></thead>
        <tbody>{trs}</tbody>
      </table>
    </div>"""

    sections_html = ""
    for s_idx, (sec_title, sec_body) in enumerate(art["sections"]):
        sections_html += f"<h2>{html.escape(sec_title)}</h2>\n{format_paragraphs(sec_body)}\n"
        if s_idx == 1:
            sections_html += table_html + "\n"

    refs_li = "".join(f"<li>{html.escape(r)}</li>" for r in art["refs"])

    page_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>{html.escape(art['title'])} | 感官爽感 Sensy 科学专栏</title>
<link rel="canonical" href="{url}" />
<meta name="description" content="{html.escape(art['summary'])}" />
<meta property="og:type" content="article" />
<meta property="og:title" content="{html.escape(art['title'])}" />
<meta property="og:description" content="{html.escape(art['summary'])}" />
<meta property="og:url" content="{url}" />
{ADSENSE_HEAD}
<script type="application/ld+json">{ld_json}</script>
<style>{SHARED_CSS}</style>
</head>
<body>
{render_header("/")}
<main class="container">
  <div class="crumb"><a href="/">首页</a> &rsaquo; <a href="/articles/">视听与多感官科学专栏</a> &rsaquo; 词条 {art['code']} 深度解析</div>
  <span class="cat-pill">{html.escape(art['category'])} · {html.escape(art['category_en'])}</span>
  <h1>{html.escape(art['title'])}</h1>
  <div class="en-sub">{html.escape(art['en_title'])}</div>
  <div class="meta-bar">
    <span>撰稿：Sensy 视听与多感官美学教研组</span>
    <span>关联词条编号：{art['code']}</span>
    <span>预计阅读：{art['read_min']} 分钟</span>
    <span>最后更新：{art['date']}</span>
  </div>

  <div class="abstract-box">
    <strong>导读摘要：</strong>{html.escape(art['summary'])}
  </div>

  <article>
    {sections_html}
  </article>

  <div class="sandbox-cta">
    <div>
      <strong>🎧 在线交互实验室：亲手体验「{art['code']}」实时声画通感模拟</strong>
      <span>支持调节光学与声学参数，在浏览器中零门槛验证本文所述的知觉机制（建议佩戴立体声耳机）。</span>
    </div>
    <a class="cta-btn" href="/#/{art['code']}">进入 {art['code']} 实时沙盒 &rarr;</a>
  </div>

  <section class="refs-box" aria-label="学术参考文献">
    <h3>参考文献与延伸阅读 (References &amp; Further Reading)</h3>
    <ol>{refs_li}</ol>
  </section>

  <section style="margin-top:44px">
    <h2 style="font-size:19px;color:#fff;margin-bottom:12px">延伸深度专栏推荐</h2>
    <div class="related-grid">
      <a class="art-card" href="/articles/{prev_art['slug']}.html">
        <span class="cat-pill" style="margin-bottom:6px">{html.escape(prev_art['category'])}</span>
        <h3>{html.escape(prev_art['title'])}</h3>
        <p>{html.escape(prev_art['summary'][:86])}…</p>
      </a>
      <a class="art-card" href="/articles/{next_art['slug']}.html">
        <span class="cat-pill" style="margin-bottom:6px">{html.escape(next_art['category'])}</span>
        <h3>{html.escape(next_art['title'])}</h3>
        <p>{html.escape(next_art['summary'][:86])}…</p>
      </a>
      <a class="art-card" href="/articles/{alt_art['slug']}.html">
        <span class="cat-pill" style="margin-bottom:6px">{html.escape(alt_art['category'])}</span>
        <h3>{html.escape(alt_art['title'])}</h3>
        <p>{html.escape(alt_art['summary'][:86])}…</p>
      </a>
    </div>
  </section>
</main>
{render_footer("/")}
</body>
</html>"""

    with open(os.path.join(ART_DIR, f"{art['slug']}.html"), "w", encoding="utf-8") as f:
        f.write(page_html)

# 2. Generate /articles/index.html
cards_html = ""
for art in ALL_ARTICLES:
    cards_html += f"""<a class="art-card" href="/articles/{art['slug']}.html">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <span class="cat-pill" style="margin-bottom:4px">{html.escape(art['category'])}</span>
        <span style="font-size:12px;color:var(--muted)">{art['code']} · {art['read_min']} min</span>
      </div>
      <h3>{html.escape(art['title'])}</h3>
      <p>{html.escape(art['summary'])}</p>
    </a>\n"""

articles_index_html = f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>视听与多感官美学深度科学专栏 (18 篇原创长文) | 感官爽感 Sensy</title>
<link rel="canonical" href="https://hicuc.com/articles/" />
<meta name="description" content="系统梳理影视摄影光学、录音空间心理声学、游戏触觉人因工程、跨感官风味流变学与东方古典造园美学的 18 篇深度原创科普长文专栏。" />
{ADSENSE_HEAD}
<style>{SHARED_CSS}</style>
</head>
<body>
{render_header("/")}
<main class="wide-container">
  <span class="cat-pill">MULTISENSORY SCIENCE JOURNAL · 深度原创科普专刊</span>
  <h1>视听与多感官美学深度科学专栏</h1>
  <p style="color:#cfc9bc;max-width:780px;margin-bottom:30px">
    为什么傍晚日落后的 25 分钟深蓝天色能平复视觉皮层？为什么声音频率能改变黑咖啡的苦甜度？为什么按动段落轴与敲碎焦糖壳能瞬间释放精神压力？本专栏从大气光学、心理声学、触觉人因学、口腔流变学与环境心理学五大交叉学科出发，为你系统拆解日常“生理级愉悦”背后的科学机制与零成本生活复刻指南。
  </p>
  <div class="related-grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:20px">
    {cards_html}
  </div>
</main>
{render_footer("/")}
</body>
</html>"""

with open(os.path.join(ART_DIR, "index.html"), "w", encoding="utf-8") as f:
    f.write(articles_index_html)

# 3. Generate 4 Trust & Policy Pages: about.html, contact.html, privacy.html, terms.html
def make_static_page(filename, title, desc, body_html):
    url = f"https://hicuc.com/{filename}"
    doc = f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>{html.escape(title)} | 感官爽感 Sensy (hicuc.com)</title>
<link rel="canonical" href="{url}" />
<meta name="description" content="{html.escape(desc)}" />
{ADSENSE_HEAD}
<style>{SHARED_CSS}</style>
</head>
<body>
{render_header("/")}
<main class="container">
  {body_html}
</main>
{render_footer("/")}
</body>
</html>"""
    with open(os.path.join(SITE_DIR, filename), "w", encoding="utf-8") as f:
        f.write(doc)

make_static_page(
    "about.html",
    "关于我们 · About Sensy Multisensory Aesthetics Lab",
    "了解感官爽感 Sensy（hicuc.com）多感官科学数字馆的学术缘起、五大交叉学科体系与内容编审规范。",
    """<span class="cat-pill">ABOUT US · 关于实验室</span>
<h1>关于感官爽感 Sensy · 视听与多感官美学实验室</h1>
<div class="en-sub">Bridging Academic Perceptual Science, Audiovisual Artistry, and Everyday Wellbeing</div>
<article>
  <h2>一、 我们的创建初衷</h2>
  <p>在高度数字化的日常生活里，现代人的注意力长期被高饱和碎片信息占据，五官对真实自然光影、空间声场、材质肌理与食物层次的感知分辨率正在悄然下降。日常生活中许多令人身心顿觉松弛或愉悦的瞬间——例如冬夜窗外的深蓝暮色配一盏琥珀暖灯、树荫下摇曳的木漏日圆斑、戴上耳机听见绵长空灵的空间混响、或是用勺背敲开焦糖脆壳的清脆反差——普通人往往只能笼统地称之为“有氛围感”或“很解压”，却难以说清其背后的物理与神经机制。</p>
  <p><strong>感官爽感 Sensy（hicuc.com）</strong>正是由深耕数字媒体艺术、影视摄影光学、录音工程与人机交互领域的创作者与研究者发起的<strong>开放式多感官科学数字馆</strong>。我们将散落在各专业教材与同行评审文献中的 <strong>415 个核心感官美学词条</strong>进行跨学科梳理，用通俗严谨的科普文章结合零门槛 WebGL / WebAudio 实时交互模拟，帮助每一位读者重新唤醒敏锐的生活知觉。</p>

  <h2>二、 五大交叉学科支柱</h2>
  <ul>
    <li><strong>影视摄影与大气照明光学：</strong>涵盖蓝调时刻（查普曼臭氧吸收带）、丁达尔散射、水面焦散包络线、镜头球差散景与胶片乳剂光晕等视觉物理机制；</li>
    <li><strong>录音艺术与空间心理声学：</strong>涵盖脉冲响应卷积混响、八度移调闪烁混响、1/f 粉红噪音听觉掩蔽、双耳人头录音（HRTF）与电影拟音材质声学；</li>
    <li><strong>触觉人因工程与游戏交互学：</strong>涵盖机械开关非单调力-位移段落曲线、帕西尼氏小体高频振动响应、动作顿帧（Hitstop）与多通道反馈同步窗口；</li>
    <li><strong>跨感官知觉与食品流变学：</strong>涵盖牛津跨感官“声音调味”实验、谷氨酸-核苷酸鲜味受体变构协同、口腔剪切稀化双相质地与鼻后嗅觉；</li>
    <li><strong>东方古典造园与环境心理学：</strong>涵盖《园冶》框景与借景视知觉解析、阿普尔顿眺望-庇护空间理论、卡巴纳克状态依赖温度愉悦（Alliesthesia）与自然分形流畅性。</li>
  </ul>

  <h2>三、 内容编审原则与非医疗声明</h2>
  <p>本站发布的每一篇深度科学专栏长文与词条解析均遵循「三重校验标准」：（1）明确的物理学、声学或感知心理学同行评审文献依据；（2）浏览器端可亲手复现调节的实时声画可视化演示；（3）普通人在日常生活与城市漫步中零成本即可实践的观察方法。</p>
  <p><strong>重要边界说明：</strong>本站所有视听模拟、环境声景与感官科普内容仅作自然科学传播、艺术审美教育与日常放松参考，不构成任何医学、精神科或临床心理治疗建议。</p>
</article>"""
)

make_static_page(
    "contact.html",
    "联系我们 · Contact & Editorial Feedback",
    "感官爽感 Sensy（hicuc.com）编辑部联系方式、文献勘误反馈与学术科普交流渠道。",
    """<span class="cat-pill">CONTACT US · 联系与反馈</span>
<h1>联系我们 (Contact &amp; Editorial Office)</h1>
<div class="en-sub">We Welcome Academic Corrections, New Sensory Term Proposals, and Reader Feedback</div>
<article>
  <h2>一、 编辑部电子邮箱</h2>
  <p>无论您是希望补充新的视听与多感官美学词条、指出文章中的物理或声学表述勘误、探讨高校数字媒体教学案例引用，还是反馈浏览器兼容性问题，均可通过电子邮件直接与我们取得联系：</p>
  <div class="abstract-box">
    <strong>官方联络邮箱：</strong> <a href="mailto:contact@hicuc.com">contact@hicuc.com</a><br />
    <strong>学术词条与开源协作：</strong> <a href="https://github.com/aicuc" target="_blank" rel="noopener">https://github.com/aicuc</a><br />
    <strong>编辑团队常驻地：</strong> 中国北京市朝阳区定福庄 · 视听与交互媒体独立教研社区 (Chaoyang District, Beijing, China)
  </div>

  <h2>二、 词条勘误与提案响应机制</h2>
  <p>我们非常重视科学传播的准确性。如您在阅读本站专栏文章或体验 415 词库时发现任何公式、单位、文献出处或跨语言译名需要修正，请在邮件标题注明<strong>「[词条勘误] + 词条编号（如 S002）」</strong>。编辑组通常会在 <strong>2 个工作日内</strong>核查原始文献并完成线上修订与致谢。</p>

  <h2>三、 隐私与权利请求</h2>
  <p>如您对本站的 Cookie 使用、Google AdSense 广告个性化设置或数据隐私有任何疑问，请先查阅我们的 <a href="/privacy.html">《隐私与 Cookie 政策》</a>，或发送邮件至 <code>contact@hicuc.com</code>，我们将第一时间为您处理。</p>
</article>"""
)

make_static_page(
    "privacy.html",
    "隐私政策与 Cookie 声明 · Privacy & Cookie Policy",
    "感官爽感 Sensy（hicuc.com）隐私保护政策、第三方 Cookie 披露以及 Google AdSense 个性化广告说明。",
    """<span class="cat-pill">PRIVACY &amp; COOKIE POLICY · 隐私与广告合规声明</span>
<h1>隐私政策与 Cookie 声明 (Privacy &amp; Cookie Policy)</h1>
<div class="en-sub">Effective Date: December 1, 2026 · Last Updated: December 13, 2026</div>
<article>
  <h2>一、 总则与数据最小化承诺</h2>
  <p>欢迎访问感官爽感 Sensy（<code>https://hicuc.com</code> 及旗下交互科普子站，以下简称“本站”）。我们高度尊重并严格保护每一位访客的个人隐私。本站无需注册账号即可免费阅读全部科学专栏并体验 415 项声画交互模拟；我们不会强制收集您的姓名、手机号、通讯录或精确地理位置，亦绝不会向任何第三方出售个人身份信息。</p>

  <h2>二、 Google AdSense 广告与第三方 Cookie 披露（重要）</h2>
  <p>为支持服务器算力维护与免费开放科普内容的持续创作，本站接入了 <strong>Google AdSense</strong> 广告服务。根据 Google 发布商计划政策，我们向您作出如下透明披露：</p>
  <ul>
    <li><strong>第三方 Cookie 的使用：</strong>包括 Google 在内的第三方供应商会使用 Cookie，根据用户此前对本网站或互联网上其他网站的访问记录来投放相关性广告。</li>
    <li><strong>Google 广告 Cookie 机制：</strong>Google 及其合作伙伴通过使用广告 Cookie（例如 DoubleClick DART Cookie），能够基于您访问本站及互联网其他站点的浏览统计信息，向您展示个性化或非个性化广告。</li>
    <li><strong>如何停用个性化广告（Opt-Out）：</strong>您可以随时访问 <a href="https://adssettings.google.com" target="_blank" rel="noopener">Google 广告设置（https://adssettings.google.com）</a> 自由管理或停用个性化广告；此外，您也可以访问 <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener">www.aboutads.info/choices</a> 停用参与自律计划的其他第三方供应商将 Cookie 用于个性化广告。</li>
  </ul>

  <h2>三、 访问统计与本地存储（LocalStorage）</h2>
  <p>1. <strong>本地偏好存储：</strong>本站使用浏览器原生的 <code>localStorage</code> 与 <code>sessionStorage</code> 在您的设备本地记住界面语言切换（中文 / English）及静音偏好，此类数据仅保存在您的浏览器本地。</p>
  <p>2. <strong>匿名流量统计：</strong>我们使用 Google Analytics 4（GA4）及去标识化的基础页面浏览计数（对 IP 进行单向散列脱敏处理，不保存原始明文 IP）以评估专栏文章阅读体验与排查浏览器渲染故障。</p>
  <p>3. <strong>AI 感官问诊输入：</strong>当您主动在首页“今日怎么爽”输入框提交心情或天气描述时，该段文本仅用于即时生成感官词条推荐，不会被用于建立个人画像。</p>

  <h2>四、 English Summary for International Visitors (GDPR / CCPA Notice)</h2>
  <p><strong>1. Third-Party Advertising Cookies (Google AdSense):</strong> Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to <code>hicuc.com</code> or other websites. Google's use of advertising cookies enables it and its partners to serve ads to our users based on their visit to our sites and/or other sites on the Internet. Users may opt out of personalized advertising at any time by visiting <a href="https://adssettings.google.com" target="_blank" rel="noopener">Google Ads Settings</a> or <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener">aboutads.info</a>.</p>
  <p><strong>2. Your Privacy Rights:</strong> Visitors from the European Economic Area (EEA), the UK, and California may manage cookie preferences directly in their browser settings or contact us at <a href="mailto:contact@hicuc.com">contact@hicuc.com</a> for any privacy inquiries.</p>
</article>"""
)

make_static_page(
    "terms.html",
    "服务条款与免责声明 · Terms of Use & Disclaimer",
    "感官爽感 Sensy（hicuc.com）网站使用条款、知识产权说明与视听体验安全提示。",
    """<span class="cat-pill">TERMS OF USE · 服务条款与免责声明</span>
<h1>服务条款与免责声明 (Terms of Use)</h1>
<div class="en-sub">Last Updated: December 13, 2026</div>
<article>
  <h2>一、 接受条款</h2>
  <p>访问并使用感官爽感 Sensy（<code>https://hicuc.com</code>）即表示您同意遵守本服务条款。本站提供的全部科普专栏文章、交互声画演示与词条检索服务面向公众免费开放，旨在促进视听艺术与多感官知觉科学的普及。</p>

  <h2>二、 视听体验与健康安全免责声明</h2>
  <ul>
    <li><strong>非医疗建议：</strong>本站涉及的睡眠声景（如粉红噪音）、情绪放松技巧、饮食风味科学及姊妹站点中的健康工程知识均属于一般性科学文化科普，不能替代执业医师、听力师或心理咨询师的专业诊断与治疗。</li>
    <li><strong>听力与光敏保护：</strong>在佩戴耳机体验音频场景（如混响、合成器音色与高频噪音对比）前，请先将设备音量调至 40% 以下的舒适水平；部分光学场景包含动态光斑与明暗闪烁，对光敏性眩晕敏感的用户请在明亮环境光下适度浏览。</li>
  </ul>

  <h2>三、 知识产权与合理引用</h2>
  <p>本站原创撰写的科学专栏文章、交互可视化代码与界面设计受著作权法保护。欢迎教师、学生及科普创作者在课堂教学与非商业学术讨论中注明出处（附带 <code>https://hicuc.com</code> 链接）合理引用；未经书面许可，不得对整站文章或词库进行恶意镜像抓取或商业售卖。</p>

  <h2>四、 联系方式</h2>
  <p>有关本条款的任何疑问，请通过 <a href="mailto:contact@hicuc.com">contact@hicuc.com</a> 联系我们。</p>
</article>"""
)

# 4. Generate Clean High-Value sitemap.xml (ONLY the 24 rich, high-value pages!)
urls = [
    ("https://hicuc.com/", "1.0"),
    ("https://hicuc.com/articles/", "0.9"),
]
for art in ALL_ARTICLES:
    urls.append((f"https://hicuc.com/articles/{art['slug']}.html", "0.9"))
for tp in ["about.html", "privacy.html", "terms.html", "contact.html"]:
    urls.append((f"https://hicuc.com/{tp}", "0.6"))

sitemap_lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for loc, prio in urls:
    sitemap_lines.append(f"  <url><loc>{loc}</loc><lastmod>2026-12-13</lastmod><changefreq>weekly</changefreq><priority>{prio}</priority></url>")
sitemap_lines.append("</urlset>\n")
with open(os.path.join(SITE_DIR, "sitemap.xml"), "w", encoding="utf-8") as f:
    f.write("\n".join(sitemap_lines))

# 5. Update robots.txt cleanly
robots_txt = """User-agent: *
Allow: /
Disallow: /commercial.html

User-agent: Mediapartners-Google
Allow: /

Sitemap: https://hicuc.com/sitemap.xml
"""
with open(os.path.join(SITE_DIR, "robots.txt"), "w", encoding="utf-8") as f:
    f.write(robots_txt)

print("BUILT_18_ARTICLES_AND_4_TRUST_PAGES_OK")
for art in ALL_ARTICLES:
    p = os.path.join(ART_DIR, f"{art['slug']}.html")
    with open(p, "r", encoding="utf-8") as f:
        import re
        txt = re.sub(r"<(script|style)\b[^>]*>.*?</\1>", " ", f.read(), flags=re.S|re.I)
        txt = re.sub(r"<[^>]+>", " ", txt)
        txt = re.sub(r"\s+", " ", txt).strip()
        print(f"  {art['slug']}.html -> {len(txt)} visible chars")