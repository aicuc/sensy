# Sensy 场景开发 API（给场景作者）

目标：为《感官爽感词库》每个词条做一个**全屏沉浸式小模拟**，让人点开 3 秒内“大概感到”这个感觉。
视觉 + WebAudio 合成声音 + 鼠标/触摸交互（必要时 `ctx.haptic` 手机震动）+ 极短的交互提示。

纯原生 JS，无构建、无外部依赖、无网络资源（不准加载图片/音频/字体文件，一切程序化生成）。

## 文件结构

```
site/index.html          已按顺序加载 data.js → core.js → scenes/*.js → app.js
site/js/data.js          window.SENSY_DATA = [{id, zh, en, cat, sub, kind, desc, note, ...}]
site/js/core.js          引擎（只读，勿改）
site/scenes/<group>.js   你负责的文件
```

每个场景文件是一个 IIFE：

```js
(function () {
  const { scene, map } = Sensy;
  const U = Sensy.util;

  scene('vl_sky', (ctx) => { ... });         // 场景名请加你的文件前缀，避免冲突
  scene('vl_caustics', (ctx) => { ... });

  map({
    S001: { scene: 'vl_sky', p: { preset: 'golden' }, hint: '左右拖动，让太阳升降' },
    S002: { scene: 'vl_sky', p: { preset: 'blue' },   hint: '移动鼠标，点亮城市的灯' },
    ...
  });
})();
```

- **一个场景可以服务多个词条**，通过 `p`（params）区分。但同一场景的不同词条必须**明显不同**（不仅是换颜色），要让人看出这个词条的独特点。
- **每个词条必须有 `hint`**：一句 ≤18 字的交互引导（“按住不放…”“快速点击…”“左右拖动…”）。若无交互则写体验引导（“静静看 10 秒”“闭眼听”）。
- 词条清单见 `site/js/data.js` 或分配给你的 id 范围。

## ctx（场景工厂收到的对象）

| 成员 | 说明 |
|---|---|
| `ctx.entry` | 当前词条 `{id, zh, en, cat, sub, kind, desc, note}` |
| `ctx.params` | map 里的 `p` 对象 |
| `ctx.color` | 当前感官大类主色（hex） |
| `ctx.w / ctx.h / ctx.t` | 舞台宽高(CSS px)、当前秒数 |
| `ctx.pointer` | `{x,y}` px, `{nx,ny}` 0..1（y 向下）, `vx,vy` 每帧速度, `down` 是否按下, `moved` 是否移动过 |
| `ctx.onFrame(fn(t, dt))` | 注册每帧回调（t 秒，dt 秒） |
| `ctx.on(type, fn(pointer, event))` | `'down' 'up' 'move' 'key' 'wheel'` |
| `ctx.after(ms, fn)` / `ctx.every(ms, fn)` | 自动清理的定时器（**禁止**直接用 setTimeout/setInterval 做持续逻辑） |
| `ctx.canvas2d(opt)` | 新建全屏 2D 画布，返回 `{canvas, g, w, h, clear(color?)}`；`g` 已按 dpr 缩放，按 CSS px 画。`opt.z` 层级，`opt.scale` 降分辨率 |
| `ctx.shader(frag, {uniforms, scale, z, alpha})` | 全屏片元着色器。见下 |
| `ctx.el` | 位于画布之上的 DOM 容器（z-index 3），可放 HTML 组件（UI 交互类词条用它） |
| `ctx.html(str)` | 设置 `ctx.el.innerHTML` |
| `ctx.css(text)` | 注入样式（退出自动移除）。**选择器务必以你的前缀 class 开头** |
| `ctx.hint(text)` | 动态更换底部提示 |
| `ctx.caption(text, ms)` | 屏幕中上方的大字短句（如“咔！”、“回甘来了…”），自动淡出 |
| `ctx.shake(px, ms)` | 震屏 |
| `ctx.flash(color, ms, opacity)` | 闪白/闪色 |
| `ctx.haptic(pattern)` | 手机振动 `navigator.vibrate` |
| `ctx.onDispose(fn)` | 退出时清理 |
| `ctx.audio` (= `ctx.A`) | 音频工具，见下。`A.ok` 为 false 时所有方法都是空操作 |

退出词条时引擎会自动：停止 rAF、清定时器、移除画布/DOM/样式、淡出并断开所有音频。工厂函数可返回 `{dispose(){}}` 做额外清理。

### 着色器 `ctx.shader(frag, opt)`

引擎会自动在你的源码前加上：

```glsl
precision highp float;
uniform vec2 u_res;     // 像素分辨率
uniform float u_time;   // 秒
uniform vec2 u_mouse;   // 0..1，y 向上
uniform float u_down;   // 0/1
uniform vec3 u_click;   // xy=最近一次按下位置(0..1, y 向上), z=距那次按下的秒数
uniform vec2 u_vel;     // 指针速度 px/帧
varying vec2 v_uv;      // 0..1
#define PI / TAU
float hash(vec2) ; float hash1(float); vec2 hash2(vec2); float noise(vec2); float fbm(vec2);
vec3 hsv2rgb(vec3); vec3 palette(float t, vec3 a, vec3 b, vec3 c, vec3 d);
```

你只需写自定义 uniform 声明和 `void main(){ ... gl_FragColor = ...; }`。
自定义 uniform：`opt.uniforms = { u_foo: 1.0, u_col: [1,0.5,0.2], u_k: () => state.k }`（函数每帧求值；数字→float，数组长度 2/3/4→vec）。
`S = ctx.shader(...)` 返回 `{ set(name, v) }`。重型着色器用 `scale: 0.5~0.75`。循环次数用常量。

### 音频 `const A = ctx.audio`

所有声音都接入 `A.out`（场景总线，退出时自动淡出）。

```js
A.now()                                  // AudioContext 时间
A.mtof(midi)
A.osc(type, freq, {gain, attack, detune, dest}) → {osc, gain, stop(t)}   // 持续音
A.noise('white'|'pink'|'brown', {gain, filter:'lowpass'|'bandpass'|'highpass', freq, q, dest}) → {src, gain, filter, stop()}
A.lfo(audioParam, rate, depth, type)     // 例如 A.lfo(n.filter.frequency, 0.2, 400)
A.tone(freq, {type, when, attack, dur, release, gain, pan, glide, glideTime, filter, freq, q, filterEnv, sustain, decay, dest})  // 一次性音符
A.chord([60,64,67], {midi:true, strum:0.03, dur, type, gain, dest})
A.pluck(freq, {gain, dur, damp, bright, pan, when, dest})   // 拨弦
A.click({freq, q, dur, gain, filter, noise, pan, when, dest}) // 噪声短促脉冲：敲击、咔哒、脆裂、气泡
A.thump({freq, to, dur, gain, when, dest})                  // 底鼓/闷响
A.snare({gain, when}) / A.hat({gain, when})
A.reverb(seconds, decay, wet, dest) → input GainNode         // 把声音 connect 到它，或作为 dest 传入
A.delay(time, feedback, wet, dest) → input GainNode
A.filter(type, freq, q, dest) / A.gain(v, dest) / A.pan(v, dest) → AudioNode
A.ctx                                    // 原生 AudioContext，可自己建节点，但最终必须连到 A.out 或其下游
```

音量建议：持续底噪/氛围 0.03–0.12；一次性音符 0.1–0.3；冲击 ≤0.8。总线已有压缩器。避免刺耳高频持续音。

### 工具 `Sensy.util` / `ctx.util`

`clamp lerp smooth rand randi pick TAU easeInOut easeOut easeIn easeOutBack easeOutElastic hsl(h,s,l,a) seeded(seed) noise2(x,y)→0..1`

## 质量要求（重要）

1. **3 秒见效**：一打开就有画面和声音在发生，不需要先读说明。交互是加分，不是前提。
2. **准确**：模拟要贴合词条释义（desc）与辨析（note）。例如“段落感”要能按下感到阻力转折并听到声音；“回甘”要表现先苦后甜的时间过程；“三分法”要显示三分线和主体位置的对比。
3. **对比法**：很多抽象词用“A/B 对比”最好懂——比如“高刷新率”左右两半 30fps vs 120fps；“无损音频”可切换压缩/无损；“暗角”拖动开关暗角。适合的就用。
4. **嗅觉/味觉**无法直接模拟：用通感（色彩、粒子形态、温度感、声音质感）+ 情景画面 + 交互动作（咬、嚼、吸气、搅拌）+ `ctx.caption` 的极短文字联想来“暗示”。
5. **美感**：深色背景为主，画面完整铺满全屏，配色讲究，动效顺滑（60fps）。底部左侧有一张信息卡（约 460×200px）会盖住画面，主体别放左下角。
6. **性能**：2D 粒子 ≤ 3000；着色器避免超大循环；不要每帧创建大量音频节点（一次性音效限流）。
7. **健壮**：移动端可用（pointer 事件已统一），窗口缩放要自适应（每帧读 `ctx.w/ctx.h` 或 `C.w/C.h`）。不要用 `alert`、不要改全局 body 样式、不要在 window 上留全局变量。
8. 所有文案用简体中文。
