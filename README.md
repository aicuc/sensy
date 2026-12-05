# 感官爽感 · 沉浸模拟馆 (Sensy)

把《感官爽感词库》中的 **415 个感官词条**做成点开就能通过画面、WebAudio 合成声音与交互直接「感到」的全屏小世界。

**在线体验**：https://aicuc.github.io/sensy/  
（建议戴耳机，用鼠标或触屏互动）

## 八大感官模块（149 个独立场景 · 415/415 词条）

| 感官大类 | 词数 | 场景模块 | 代表体验 |
|---|---:|---|---|
| 视觉（自然光影 / 色彩与构图） | 66 | `site/scenes/visual-light.js` | 黄金时刻、水面焦散、极光、散景、三分法、黄金比例 |
| 视觉（显示沉浸 / 动态语言 / 材质） | 61 | `site/scenes/visual-tech.js` | HDR 对比、OLED 深黑、动画十二原则、钻石火彩、分形 |
| 听觉（空间声音 / 音质 / 律动） | 46 | `site/scenes/audio-space.js` | 杜比全景声 7.1.4、双耳 HRTF、复节奏、Swing / Groove |
| 听觉（和声情绪 / 特效 / 声景） | 54 | `site/scenes/audio-music.js` | 张力与释放、Drop、闪烁混响、侧链泵动、ASMR、双耳节拍 |
| 触觉与交互游戏 | 51 | `site/scenes/touch-interact.js` | 段落感压力曲线、天鹅绒/长绒触感、顿帧、震屏、Juice 对比 |
| 嗅觉 | 39 | `site/scenes/smell.js` | 雨后土香、按住深吸呼气通感、前中后调金字塔、香气和弦 |
| 味觉与口感 | 47 | `site/scenes/taste.js` | 回甘时间曲线、鲜味协同、Q弹、流心、爆汁、50Hz 麻感 |
| 空间多感官与心理审美 | 51 | `site/scenes/space-mind.js` | 框景/借景、心流、顿悟时刻、物哀、侘寂金继、Hygge、婴儿图式 |

## 快捷键

- `←` / `→`：切换上一个 / 下一个词条
- `R`：随机体验一个感官词
- `H`：隐藏 / 显示信息卡片
- `M`：静音切换
- `Esc`：返回词库首页

## 本地运行

纯原生 HTML / CSS / JavaScript（WebGL + Canvas2D + WebAudio），零外部依赖、零构建步骤：

```bash
python3 -m http.server 8080 -d site
# 打开 http://localhost:8080
```

## 校验工具

```bash
node tools/validate-map.js
```
