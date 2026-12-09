#!/usr/bin/env python3
"""
HICUC 10-Site Programmatic SEO & AI Search (GEO) Static Atlas Generator + IndexNow Pusher.
Reads structured datasets across /srv/{sensy,xuewei,guantong,guancao,guangou,pomen,toubi,bianyao,simiao,niling}
and generates:
  - 1,083+ static crawlable HTML entry pages (/atlas/<slug>.html) with FAQPage JSON-LD, AdSense & sdk.js
  - /atlas/index.html directory hubs for internal link equity
  - /sitemap.xml, /robots.txt, /llms.txt, and IndexNow verification key file across all 10 domains
  - Submits URLs via IndexNow API (Bing, Yandex, Seznam, Naver)
"""
from __future__ import annotations

import datetime as dt
import html
import json
import os
import pathlib
import re
import urllib.request

SRV_ROOT = pathlib.Path(os.environ.get("HICUC_SRV_ROOT", "/srv"))
ADSENSE_CLIENT = "ca-pub-6786394054502154"
INDEXNOW_KEY = "8f4c2e9a6b1d4f7e9c3a5b2d8e1f4a7c"
TODAY = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")


def esc(val: object) -> str:
    return html.escape(str(val or ""), quote=True)


def clean_slug(raw: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9_-]", "-", str(raw or "").strip())
    return re.sub(r"-+", "-", s).strip("-") or "item"


def parse_sensy_data(js_path: pathlib.Path) -> list[dict]:
    txt = js_path.read_text(encoding="utf-8")
    m = re.search(r"window\.SENSY_DATA\s*=\s*(\[.*?\]);\s*window\.SENSY_CATS", txt, flags=re.S)
    if not m:
        m = re.search(r"SENSY_DATA\s*=\s*(\[.*\])\s*;", txt, flags=re.S)
    if not m:
        return []
    return json.loads(m.group(1))


def render_entry_html(
    *,
    site_id: str,
    site_name: str,
    base_url: str,
    slug: str,
    title: str,
    h1: str,
    subtitle: str,
    meta_desc: str,
    interactive_url: str,
    cta_label: str,
    sections: list[tuple[str, str]],
    faqs: list[tuple[str, str]],
    prev_link: tuple[str, str] | None,
    next_link: tuple[str, str] | None,
) -> str:
    canonical = f"{base_url}/atlas/{slug}.html"
    faq_schema = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": q,
                "acceptedAnswer": {"@type": "Answer", "text": a},
            }
            for q, a in faqs if q and a
        ],
    }
    sec_html = "\n".join(
        f'<section class="card"><h2>{esc(st)}</h2><p>{esc(sb)}</p></section>'
        for st, sb in sections if sb
    )
    faq_html = "\n".join(
        f'<details class="faq" open><summary>{esc(q)}</summary><p>{esc(a)}</p></details>'
        for q, a in faqs if q and a
    )
    nav_parts = [f'<a href="{base_url}/atlas/">← 返回 {esc(site_name)} 全量目录</a>']
    if prev_link:
        nav_parts.append(f'<a href="{base_url}/atlas/{esc(prev_link[0])}.html">上一条：{esc(prev_link[1])}</a>')
    if next_link:
        nav_parts.append(f'<a href="{base_url}/atlas/{esc(next_link[0])}.html">下一条：{esc(next_link[1])} →</a>')
    nav_html = " · ".join(nav_parts)

    return f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>{esc(title)}</title>
<link rel="canonical" href="{esc(canonical)}" />
<meta name="description" content="{esc(meta_desc[:158])}" />
<meta property="og:type" content="article" />
<meta property="og:title" content="{esc(title)}" />
<meta property="og:description" content="{esc(meta_desc[:158])}" />
<meta property="og:url" content="{esc(canonical)}" />
<meta name="google-adsense-account" content="{ADSENSE_CLIENT}" />
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={ADSENSE_CLIENT}" crossorigin="anonymous"></script>
<script defer src="https://stats.hicuc.com/sdk.js" data-site="{esc(site_id)}"></script>
<script type="application/ld+json">{json.dumps(faq_schema, ensure_ascii=False)}</script>
<style>
:root{{--bg:#090b11;--card:#121622;--line:rgba(255,255,255,.1);--fg:#f3efe8;--mute:#9e9a91;--gold:#ffe2a8;--cyan:#7eeadf}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--bg);color:var(--fg);font-family:-apple-system,"PingFang SC","Hiragino Sans GB","Noto Sans SC",sans-serif;line-height:1.75}}
a{{color:var(--gold);text-decoration:none}}a:hover{{text-decoration:underline}}
.wrap{{max-width:860px;margin:0 auto;padding:24px 18px 80px}}
.crumb{{font-size:13px;color:var(--mute);margin-bottom:18px;display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between}}
.hero{{background:linear-gradient(145deg,#151928,#0e111a);border:1px solid rgba(255,226,168,.28);border-radius:20px;padding:26px 24px;margin-bottom:20px}}
.kicker{{font-size:12px;letter-spacing:.14em;color:var(--gold);font-weight:700}}
h1{{font-family:"Songti SC","Noto Serif SC",serif;font-size:clamp(26px,4vw,38px);line-height:1.25;margin:8px 0}}
.sub{{color:var(--cyan);font-size:14.5px;margin-bottom:16px}}
.cta{{display:inline-flex;align-items:center;gap:8px;padding:12px 24px;border-radius:999px;background:linear-gradient(120deg,#ffe2a8,#ffd0b0 55%,#c6d5ff);color:#111218!important;font-weight:800;font-size:15px;text-decoration:none!important}}
.card{{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px 20px;margin-bottom:14px}}
.card h2{{font-size:17px;color:var(--gold);margin:0 0 8px}}
.card p{{margin:0;color:#e4dfd5;font-size:15px}}
.faq{{background:rgba(255,255,255,.03);border:1px solid var(--line);border-radius:14px;padding:14px 18px;margin-bottom:10px}}
.faq summary{{font-weight:700;cursor:pointer;color:#fff}}
.faq p{{margin:8px 0 0;color:#d6d1c6;font-size:14.5px}}
.foot-nav{{margin-top:26px;padding-top:18px;border-top:1px solid var(--line);font-size:13.5px;color:var(--mute);line-height:2}}
.matrix-links{{margin-top:18px;padding:16px;border-radius:14px;background:rgba(255,255,255,.025);border:1px solid var(--line);font-size:12.5px;color:var(--mute)}}
</style>
</head>
<body>
<div class="wrap">
  <div class="crumb">
    <span><a href="{base_url}/">{esc(site_name)}</a> / <a href="{base_url}/atlas/">百科图谱索引</a></span>
    <a href="https://hicuc.com/commercial.html">机构白标授权 &amp; 品牌合作 ↗</a>
  </div>
  <header class="hero">
    <div class="kicker">HICUC INTERACTIVE ATLAS · 权威图谱与实时交互指南</div>
    <h1>{esc(h1)}</h1>
    <div class="sub">{esc(subtitle)}</div>
    <a class="cta" href="{esc(interactive_url)}">▶ {esc(cta_label)}</a>
  </header>
  {sec_html}
  <h2 style="font-size:19px;margin:26px 0 12px">常见问题解答 (FAQ)</h2>
  {faq_html}
  <div class="foot-nav">{nav_html}</div>
  <div class="matrix-links">
    <strong>HICUC 多感官与 3D 交互实验室矩阵：</strong>
    <a href="https://hicuc.com">感官爽感 Sensy</a> ·
    <a href="https://xuewei.hicuc.com">观穴 3D 经络穴位</a> ·
    <a href="https://guantong.hicuc.com">观痛 3D 激痛点</a> ·
    <a href="https://guancao.hicuc.com">观草 节气茶饮</a> ·
    <a href="https://guangou.hicuc.com">观构 古建斗拱</a> ·
    <a href="https://pomen.hicuc.com">破门 电车逃生</a> ·
    <a href="https://toubi.hicuc.com">透壁 家装透视</a> ·
    <a href="https://bianyao.hicuc.com">辨药 混吃冲突</a> ·
    <a href="https://simiao.hicuc.com">云禅古寺</a> ·
    <a href="https://niling.hicuc.com">逆龄时钟</a>
  </div>
</div>
</body>
</html>
"""


def render_hub_html(site_id: str, site_name: str, base_url: str, desc: str, entries: list[dict]) -> str:
    items_html = "\n".join(
        f'<a class="item" href="{base_url}/atlas/{esc(e["slug"])}.html"><strong>{esc(e["label"])}</strong><span>{esc(e["badge"])}</span></a>'
        for e in entries
    )
    return f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>{esc(site_name)} 全量百科词条目录 ({len(entries)} 篇) | HICUC 交互实验室</title>
<link rel="canonical" href="{base_url}/atlas/" />
<meta name="description" content="{esc(desc[:155])}" />
<meta name="google-adsense-account" content="{ADSENSE_CLIENT}" />
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={ADSENSE_CLIENT}" crossorigin="anonymous"></script>
<script defer src="https://stats.hicuc.com/sdk.js" data-site="{esc(site_id)}"></script>
<style>
body{{margin:0;background:#090b11;color:#f3efe8;font-family:-apple-system,"PingFang SC",sans-serif;line-height:1.65}}
.wrap{{max-width:1040px;margin:0 auto;padding:28px 18px 80px}}
a{{color:#ffe2a8;text-decoration:none}}
h1{{font-family:"Songti SC",serif;font-size:clamp(26px,3.8vw,40px);margin:10px 0 8px}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;margin-top:22px}}
.item{{display:flex;flex-direction:column;padding:12px 14px;border-radius:12px;background:#121622;border:1px solid rgba(255,255,255,.09)}}
.item:hover{{border-color:#ffe2a8;background:#181d2d}}
.item strong{{color:#fff;font-size:14.5px}}
.item span{{color:#9e9a91;font-size:12px;margin-top:2px}}
</style>
</head>
<body>
<div class="wrap">
  <div><a href="{base_url}/">← 进入 {esc(site_name)} 实时 3D / 声画交互主站</a></div>
  <h1>{esc(site_name)} · 全量知识图谱索引（共 {len(entries)} 条）</h1>
  <p style="color:#c9c4b9">{esc(desc)}</p>
  <div class="grid">{items_html}</div>
</div>
</body>
</html>
"""


def build_all() -> list[str]:
    all_indexnow_urls: list[str] = []

    site_configs = [
        ("sensy", "感官爽感 Sensy · 415种五官美学科普馆", "https://hicuc.com", SRV_ROOT / "sensy"),
        ("xuewei", "观穴 GuanXue · 3D中医经络穴位图谱", "https://xuewei.hicuc.com", SRV_ROOT / "xuewei"),
        ("guantong", "观痛 GuanTong · 3D肌筋膜激痛点图谱", "https://guantong.hicuc.com", SRV_ROOT / "guantong"),
        ("guancao", "观草 GuanCao · 药食同源节气茶饮罗盘", "https://guancao.hicuc.com", SRV_ROOT / "guancao"),
        ("guangou", "观构 GuanGou · 3D中国古建斗拱榫卯图谱", "https://guangou.hicuc.com", SRV_ROOT / "guangou"),
        ("pomen", "破门 PoMen · 3D新能源车断电机械逃生图谱", "https://pomen.hicuc.com", SRV_ROOT / "pomen"),
        ("toubi", "透壁 TouBi · 3D房屋隐蔽工程避坑沙盘", "https://toubi.hicuc.com", SRV_ROOT / "toubi"),
        ("bianyao", "辨药 BianYao · 家庭常用药混吃冲突雷达", "https://bianyao.hicuc.com", SRV_ROOT / "bianyao"),
        ("simiao", "云禅古寺 Simiao · 3D木鱼颂钵摇签禅境", "https://simiao.hicuc.com", SRV_ROOT / "simiao"),
        ("niling", "逆龄 Niling · 暴露组生理时钟与逆龄对冲", "https://niling.hicuc.com", SRV_ROOT / "niling"),
    ]

    for site_id, site_name, base_url, root_dir in site_configs:
        if not root_dir.exists():
            continue
        entries: list[dict] = []

        if site_id == "sensy" and (root_dir / "js/data.js").exists():
            for d in parse_sensy_data(root_dir / "js/data.js"):
                slug = clean_slug(d["id"])
                zh, en = d.get("zh", ""), d.get("en", "")
                desc = d.get("desc", "")
                note = d.get("note", "") or "关键在于恰到好处的感官对比度、时间节奏与物理反馈边界。"
                entries.append({
                    "slug": slug,
                    "label": f"{d['id']} {zh} ({en})",
                    "badge": f"{d.get('cat','')} · {d.get('sub','')}",
                    "title": f"什么是「{zh} ({en})」？感官爽点原理与在线声画体验 | 感官爽感 Sensy",
                    "h1": f"{zh}（{en}）",
                    "subtitle": f"{d['id']} / 415 · {d.get('cat','')} · {d.get('sub','')} · {d.get('kind','')}",
                    "meta_desc": f"{zh}（{en}）：{desc} 在线体验 60fps 声画模拟与 AI 五官开爽处方。",
                    "interactive_url": f"{base_url}/#/{d['id']}",
                    "cta_label": f"戴耳机在线体验「{zh}」实时声画模拟",
                    "sections": [
                        ("五官爽感机制定义", desc),
                        ("中传视听与多感官专业辨析", note),
                        ("参考学科来源", " · ".join(x for x in [d.get("src1"), d.get("src2")] if x) or "影视摄影光学 / 录音空间声学 / 交互触觉人因学"),
                    ],
                    "faqs": [
                        (f"什么是{zh}（{en}）？", desc),
                        (f"为什么{zh}会让人觉得舒服或暗爽？", note),
                    ],
                })

        elif site_id == "xuewei" and (root_dir / "data/acupoint-atlas.json").exists():
            data = json.loads((root_dir / "data/acupoint-atlas.json").read_text(encoding="utf-8"))
            for p in data.get("acupoints", []):
                code = p.get("code", "")
                slug = clean_slug(code)
                nm = p.get("name", "")
                mer = p.get("meridian", "")
                loc_obj = p.get("locating") or {}
                locate_txt = loc_obj.get("locate") or p.get("location", "")
                sym = p.get("symptoms", "")
                entries.append({
                    "slug": slug,
                    "label": f"{nm}穴 ({code})",
                    "badge": f"{mer} · {p.get('region','')}",
                    "title": f"{nm}穴 ({code}) 准确位置图与按摩艾灸作用（3D解剖定位）| 观穴",
                    "h1": f"{nm}穴（{code} · {p.get('pinyin','')}）",
                    "subtitle": f"所属经络：{mer} · 部位：{p.get('region','')} {('· ' + p['specialTag']) if p.get('specialTag') else ''}",
                    "meta_desc": f"{nm}穴({code})位于：{locate_txt} 传统调理方向：{sym}。点击进入 3D 人体经络模型旋转定位。",
                    "interactive_url": f"{base_url}/?point={code}",
                    "cta_label": f"在 3D 人体模型中旋转查看「{nm}穴」精准位置",
                    "sections": [
                        ("标准解剖取穴定位", locate_txt),
                        ("取穴体位与简便找法", loc_obj.get("posture", "正坐或仰卧自然放松取穴。")),
                        ("传统常见调理方向", sym),
                    ],
                    "faqs": [
                        (f"{nm}穴（{code}）的准确位置怎么找？", f"{locate_txt}（建议体位：{loc_obj.get('posture','自然放松')}）。"),
                        (f"按揉或艾灸{nm}穴有什么作用？", f"传统经络学中{nm}穴归属{mer}，常用于辅助调理：{sym}（科普参考，不替代医疗诊断）。"),
                    ],
                })

        elif site_id == "guantong" and (root_dir / "data/trigger-point-atlas.json").exists():
            data = json.loads((root_dir / "data/trigger-point-atlas.json").read_text(encoding="utf-8"))
            for tp in data.get("triggerPoints", []):
                code = tp.get("code", f"TP{tp.get('id',0)}")
                slug = clean_slug(code)
                nm, en = tp.get("name", ""), tp.get("enName", "")
                syms = "、".join(tp.get("symptoms") or [])
                rel = tp.get("selfRelease", "")
                entries.append({
                    "slug": slug,
                    "label": f"{code} {nm} ({en})",
                    "badge": tp.get("regionName", ""),
                    "title": f"{nm} ({en}) 激痛点牵涉痛位置与筋膜球自我松解指南 | 观痛 3D",
                    "h1": f"{nm}激痛点（{en} · {code}）",
                    "subtitle": f"{tp.get('regionName','')} · {tp.get('latin','')}",
                    "meta_desc": f"{nm}劳损常引发：{syms}。自我松解方法：{rel}",
                    "interactive_url": f"{base_url}/?tp={code}",
                    "cta_label": f"在 3D 肌肉模型中查看「{nm}」激痛点与放射区",
                    "sections": [
                        ("典型牵涉痛与症状表现", syms),
                        ("日常诱发姿势与坏习惯", tp.get("habitTrigger", "")),
                        ("居家筋膜球/手法自我松解步骤", rel),
                        ("安全红线提示", tp.get("redFlag", "")),
                    ],
                    "faqs": [
                        (f"{nm}紧绷劳损会导致哪里疼？", f"常见牵涉痛包括：{syms}。"),
                        (f"如何在家安全松解{nm}激痛点？", rel),
                    ],
                })

        elif site_id == "guancao" and (root_dir / "data/herbal-tea-compass.json").exists():
            data = json.loads((root_dir / "data/herbal-tea-compass.json").read_text(encoding="utf-8"))
            for b in data.get("botanicals", []):
                slug = clean_slug(b.get("id", ""))
                zh, en = b.get("zh", ""), b.get("en", "")
                sum_zh = (b.get("summary") or {}).get("zh", "")
                mers = "、".join(b.get("meridians") or [])
                qi = (b.get("qiLabel") or {}).get("zh", "")
                entries.append({
                    "slug": slug,
                    "label": f"{zh} ({en})",
                    "badge": f"性{qi} · 归{mers}经",
                    "title": f"{zh} ({en}) 泡水喝的功效、搭配禁忌与四气五味解析 | 观草罗盘",
                    "h1": f"{zh}（{en} · {b.get('latin','')}）",
                    "subtitle": f"药食同源草本 · 性味：{qi} · 归经：{mers} · 建议茶饮克重：{b.get('defaultGrams',6)}g",
                    "meta_desc": f"{zh}泡茶配伍指南：{sum_zh}",
                    "interactive_url": f"{base_url}/",
                    "cta_label": f"进入茶饮配伍罗盘测试「{zh}」寒热升降平衡",
                    "sections": [
                        ("草本性味与配伍核心要点", sum_zh),
                        ("英文与拉丁学名对照", f"{en} ({b.get('latin','')}) — {(b.get('summary') or {}).get('en','')}"),
                    ],
                    "faqs": [
                        (f"{zh}泡水喝怎么搭配不容易上火或伤胃？", sum_zh),
                    ],
                })

        elif site_id == "guangou" and (root_dir / "data/dougong-atlas.json").exists():
            data = json.loads((root_dir / "data/dougong-atlas.json").read_text(encoding="utf-8"))
            for it in data.get("items", []):
                slug = clean_slug(it.get("id", ""))
                nm, en = it.get("name", ""), it.get("enName", "")
                mech = it.get("mechanicsRole", "")
                entries.append({
                    "slug": slug,
                    "label": f"{nm} ({en})",
                    "badge": it.get("tierLabel", ""),
                    "title": f"{nm} ({en}) 3D榫卯结构拆解、宋清对比与抗震力学原理 | 观构",
                    "h1": f"{nm}（{en}）",
                    "subtitle": f"{it.get('tierLabel','')} · 宋称：{it.get('songTerm','')} / 清称：{it.get('qingTerm','')}",
                    "meta_desc": f"{nm}力学作用：{mech} 榫卯细节：{it.get('mortiseDetail','')}",
                    "interactive_url": f"{base_url}/",
                    "cta_label": f"进入 3D 爆炸视图亲手拆装「{nm}」并测试地震台",
                    "sections": [
                        ("古建抗震与结构力学角色", mech),
                        ("榫卯咬合构造细节", it.get("mortiseDetail", "")),
                        ("唐宋与明清断代实地看点", f"{it.get('dynastyNote','')} 实地口诀：{it.get('spottingTip','')}"),
                    ],
                    "faqs": [
                        (f"古建筑中的「{nm}」有什么力学作用？", mech),
                        (f"去古寺现场怎么一眼认出{nm}的时代特征？", it.get("spottingTip", "")),
                    ],
                })

        elif site_id == "pomen" and (root_dir / "data/ev-escape-atlas.json").exists():
            data = json.loads((root_dir / "data/ev-escape-atlas.json").read_text(encoding="utf-8"))
            for v in data.get("vehicles", []):
                slug = clean_slug(v.get("id", ""))
                nm = v.get("name", "")
                brand = v.get("brand", "")
                gb = v.get("gbStandardNote", "")
                sub_steps = " ".join(v.get("submersionGuide") or [])
                ext_lbl = (v.get("exteriorHandle") or {}).get("label", "")
                entries.append({
                    "slug": slug,
                    "label": f"{brand} {nm}",
                    "badge": f"{v.get('category','')} · {ext_lbl}",
                    "title": f"{nm} 全车断电怎么开门逃生？前后排机械门锁位置3D图解 | 破门",
                    "h1": f"{brand} {nm} 断电应急机械开门与破窗指南",
                    "subtitle": f"车型分类：{v.get('category','')} · 外门把手类型：{ext_lbl}",
                    "meta_desc": f"{nm}低压断电/落水应急逃生指南：{gb} {sub_steps[:90]}",
                    "interactive_url": f"{base_url}/?car={slug}",
                    "cta_label": f"进入 3D 座舱透视查看「{nm}」前后排机械拉索位置",
                    "sections": [
                        ("断电机械应急开启与国标提示", gb),
                        ("涉水/碰撞黄金 60 秒自救流程", sub_steps),
                    ],
                    "faqs": [
                        (f"{nm} 全车断电打不开车门怎么办？", f"{gb} 建议车主与后排乘客提前熟悉机械拉索位置并在扶手箱常备钨钢弹簧破窗器。"),
                        (f"{nm} 落水或碰撞后逃生顺序是什么？", sub_steps),
                    ],
                })

        elif site_id == "toubi" and (root_dir / "data/home-xray-lab.json").exists():
            data = json.loads((root_dir / "data/home-xray-lab.json").read_text(encoding="utf-8"))
            for nd in data.get("nodes", []):
                slug = clean_slug(nd.get("code") or nd.get("id", ""))
                t_zh, t_en = nd.get("title", ""), nd.get("titleEn", "")
                mech = nd.get("mechanism", "")
                fix = nd.get("fixGuide", "")
                entries.append({
                    "slug": slug,
                    "label": f"{nd.get('code','')} {t_zh}",
                    "badge": f"{nd.get('zoneLabel','')} · {nd.get('estimatedCost','')}",
                    "title": f"{t_zh}怎么排查与低成本整改？30秒自检与国标规范 | 透壁 3D",
                    "h1": f"{nd.get('code','')} · {t_zh}",
                    "subtitle": f"{t_en} · {nd.get('zoneLabel','')} · 预估整改成本：{nd.get('estimatedCost','')}",
                    "meta_desc": f"家装隐患排查：{nd.get('inspect30s','')} 整改方案：{fix}",
                    "interactive_url": f"{base_url}/",
                    "cta_label": f"进入 3D 房屋 X 光透视查看「{nd.get('shortTitle', t_zh)}」管线走向",
                    "sections": [
                        ("30 秒手机手电筒自检方法", nd.get("inspect30s", "")),
                        ("反臭/漏水/跳闸物理成因", mech),
                        ("建筑国标规范要求", nd.get("standardSpec", "")),
                        ("免砸砖/低成本整改实操方案", f"{fix}（参考花费：{nd.get('estimatedCost','')}）"),
                    ],
                    "faqs": [
                        (f"家里出现{t_zh}怎么30秒快速确认？", nd.get("inspect30s", "")),
                        (f"{t_zh}怎么最低成本修好？", fix),
                    ],
                })

        elif site_id == "bianyao" and (root_dir / "data/otc-conflict-radar.json").exists():
            data = json.loads((root_dir / "data/otc-conflict-radar.json").read_text(encoding="utf-8"))
            for m in data.get("medications", []):
                slug = clean_slug(m.get("id", ""))
                nm = m.get("name", "")
                gen = m.get("genericName", "")
                note = m.get("clinicalNote", "")
                hid = m.get("hiddenWesternReveal") or "请核对说明书活性成分表，避免同类退烧止痛或抗组胺成分叠加过量。"
                entries.append({
                    "slug": slug,
                    "label": f"{nm} ({m.get('otcBadge','OTC')})",
                    "badge": gen,
                    "title": f"{nm}不能和什么药一起吃？成分叠加过量风险自查 | 辨药雷达",
                    "h1": f"{nm}（{gen}）混吃冲突与成分解析",
                    "subtitle": f"{m.get('otcBadge','OTC')} · 规格：{m.get('doseSpec','')} · {m.get('nameEn','')}",
                    "meta_desc": f"{nm}用药安全提示：{hid} {note}",
                    "interactive_url": f"{base_url}/",
                    "cta_label": f"把「{nm}」加入药箱雷达检测混吃叠加风险",
                    "sections": [
                        ("核心活性成分与隐藏西药提示", hid),
                        ("常见混吃过量风险提示", note),
                        ("儿童与特殊人群警示", m.get("pediatricAlert", "")),
                    ],
                    "faqs": [
                        (f"{nm}里面含有西药退烧或嗜睡成分吗？", hid),
                        (f"吃{nm}时最容易和哪些家庭常备药发生重复过量？", note),
                    ],
                })

        # Write /atlas/index.html and /atlas/<slug>.html if entries exist
        site_urls = [f"{base_url}/"]
        if site_id == "sensy":
            site_urls.append(f"{base_url}/commercial.html")

        if entries:
            atlas_dir = root_dir / "atlas"
            atlas_dir.mkdir(parents=True, exist_ok=True)
            hub_html = render_hub_html(site_id, site_name, base_url, f"{site_name}完整词条百科与 3D 交互入口索引。", entries)
            (atlas_dir / "index.html").write_text(hub_html, encoding="utf-8")
            site_urls.append(f"{base_url}/atlas/")

            for i, e in enumerate(entries):
                prev_l = (entries[i - 1]["slug"], entries[i - 1]["label"]) if i > 0 else None
                next_l = (entries[i + 1]["slug"], entries[i + 1]["label"]) if i + 1 < len(entries) else None
                page_html = render_entry_html(
                    site_id=site_id,
                    site_name=site_name,
                    base_url=base_url,
                    slug=e["slug"],
                    title=e["title"],
                    h1=e["h1"],
                    subtitle=e["subtitle"],
                    meta_desc=e["meta_desc"],
                    interactive_url=e["interactive_url"],
                    cta_label=e["cta_label"],
                    sections=e["sections"],
                    faqs=e["faqs"],
                    prev_link=prev_l,
                    next_link=next_l,
                )
                (atlas_dir / f"{e['slug']}.html").write_text(page_html, encoding="utf-8")
                site_urls.append(f"{base_url}/atlas/{e['slug']}.html")

        # Write /sitemap.xml
        sm_items = "\n".join(
            f"  <url><loc>{esc(u)}</loc><lastmod>{TODAY}</lastmod><changefreq>weekly</changefreq><priority>{'1.0' if u.endswith('.com/') else '0.8'}</priority></url>"
            for u in site_urls
        )
        sitemap_xml = f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{sm_items}\n</urlset>\n'
        (root_dir / "sitemap.xml").write_text(sitemap_xml, encoding="utf-8")

        # Write /robots.txt welcoming Google, Bing, and AI Search Bots (GEO)
        robots_txt = (
            "User-agent: *\nAllow: /\n\n"
            "User-agent: GPTBot\nAllow: /\n\n"
            "User-agent: PerplexityBot\nAllow: /\n\n"
            "User-agent: ClaudeBot\nAllow: /\n\n"
            "User-agent: Bytespider\nAllow: /\n\n"
            f"Sitemap: {base_url}/sitemap.xml\n"
        )
        (root_dir / "robots.txt").write_text(robots_txt, encoding="utf-8")

        # Write /llms.txt for Generative Engine Optimization (GEO: ChatGPT, Perplexity, Doubao, Kimi, Claude)
        sample_bullets = "\n".join(
            f"- [{e['label']}]({base_url}/atlas/{e['slug']}.html): {e['meta_desc']}"
            for e in entries[:45]
        )
        llms_txt = (
            f"# {site_name}\n\n"
            f"> Official interactive WebGL/3D educational atlas & sensory simulation by HICUC Lab ({base_url}/).\n\n"
            f"- Interactive Live App: {base_url}/\n"
            f"- Complete Crawl Directory ({len(entries)} entries): {base_url}/atlas/\n"
            f"- Sitemap: {base_url}/sitemap.xml\n"
            f"- White-Label Licensing & Brand Partnerships: https://hicuc.com/commercial.html\n\n"
            f"## Featured Knowledge Entries\n{sample_bullets}\n"
        )
        (root_dir / "llms.txt").write_text(llms_txt, encoding="utf-8")

        # Write IndexNow key verification file
        (root_dir / f"{INDEXNOW_KEY}.txt").write_text(INDEXNOW_KEY, encoding="utf-8")

        all_indexnow_urls.extend(site_urls)
        print(f"[{site_id}] Generated {len(entries)} static SEO pages + sitemap.xml + robots.txt + llms.txt ({len(site_urls)} URLs)")

    return all_indexnow_urls


def push_indexnow(urls: list[str]) -> None:
    # Group URLs by host and submit to api.indexnow.org (Bing / Yandex / IndexNow)
    by_host: dict[str, list[str]] = {}
    for u in urls:
        host = u.split("://", 1)[1].split("/", 1)[0]
        by_host.setdefault(host, []).append(u)

    for host, host_urls in by_host.items():
        payload = {
            "host": host,
            "key": INDEXNOW_KEY,
            "keyLocation": f"https://{host}/{INDEXNOW_KEY}.txt",
            "urlList": host_urls[:1000],
        }
        try:
            req = urllib.request.Request(
                "https://api.indexnow.org/indexnow",
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json; charset=utf-8", "User-Agent": "HICUC-SEO-Bot/2.0"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                print(f"  IndexNow {host}: HTTP {resp.status} ({len(host_urls)} URLs pushed)")
        except Exception as exc:
            print(f"  IndexNow {host}: {exc}")


if __name__ == "__main__":
    urls = build_all()
    print(f"TOTAL PROGRAMMATIC SEO URLS GENERATED: {len(urls)}")
    if "--push-indexnow" in os.sys.argv:
        push_indexnow(urls)
