import type { ThemeMode, ThemeStyle } from '../types';

export interface StyleOption {
  id: ThemeStyle;
  group: 'classic' | 'paradigm';
  code?: string;
  name: string;
  shortLabel: string;
  tagline: string;
  archSummary: string;
  previewBg: string;
  recommendedFont?: string;
}

export const STYLE_OPTIONS: StyleOption[] = [
  // ---- 4 Breakthrough Architectural & Art-Direction Paradigms ----
  {
    id: 'editorial',
    group: 'paradigm',
    code: '01',
    name: '外刊巨幕对页',
    shortLabel: '外刊对页',
    tagline: '零侧栏刊物报头 · 巨字动效与批注曲线',
    archSummary: '顶刊报头导航 + 60/40 非对称背词对页 + SVG 记忆曲线',
    previewBg: 'linear-gradient(135deg, #f5efe6 0%, #ece4d7 100%)',
    recommendedFont: 'newsreader',
  },
  {
    id: 'arch-deck',
    group: 'paradigm',
    code: '05',
    name: '建筑网格卡盒',
    shortLabel: '建筑卡盒',
    tagline: '通栏 1px 建筑结构线 · 3层实体发牌卡堆',
    archSummary: '黑白反色建筑导航格 + 实体索引卡堆物理甩牌切卡',
    previewBg: 'linear-gradient(135deg, #f3f1eb 0%, #e5e2d8 100%)',
    recommendedFont: 'space-grotesk',
  },
  {
    id: 'tokyo-tdc',
    group: 'paradigm',
    code: '06',
    name: 'Tokyo TDC 竖排',
    shortLabel: 'TDC 竖排',
    tagline: '右侧竖排书脊 · 毫米坐标裁切与宣纸遮幕',
    archSummary: '竖排书脊导航 + 宣纸遮幕自测 + 朱砂/青瓷落印动效',
    previewBg: 'linear-gradient(135deg, #f6f4ee 0%, #ece9df 100%)',
    recommendedFont: 'lora',
  },
  {
    id: 'dumbar-poster',
    group: 'paradigm',
    code: '09',
    name: 'Dumbar 动态海报',
    shortLabel: '动态海报',
    tagline: '错落音节反向律动带 · 侧滑艺术书版记抽屉',
    archSummary: '全屏展册视野 + Colophon 版记抽屉 + 音节声画律动带',
    previewBg: 'linear-gradient(135deg, #efece6 0%, #141413 100%)',
    recommendedFont: 'outfit',
  },
  {
    id: 'song-celadon',
    group: 'paradigm',
    code: '10',
    name: '当代宋瓷天青',
    shortLabel: '宋瓷天青',
    tagline: '月白生宣 × 汝窑天青水雾晕染 · 单颗朱砂微点',
    archSummary: '65% 呼吸留白顶栏 + 水雾晕染选项 + 温润白瓷飞白曲线卡',
    previewBg: 'linear-gradient(135deg, #f4f3ee 0%, #dce7e8 100%)',
    recommendedFont: 'lora',
  },
  {
    id: 'cinema-monograph',
    group: 'paradigm',
    code: '11',
    name: '独立电影画廊志',
    shortLabel: '电影画廊',
    tagline: 'A24 / MUBI 宽银幕暗房 · 顶光聚光锥与胶片刻度轴',
    archSummary: '2.39:1 宽幅画框 + 电影字幕选项 + 底部 35mm 胶片时间轴',
    previewBg: 'linear-gradient(135deg, #0b0b0d 0%, #232429 100%)',
    recommendedFont: 'newsreader',
  },
  {
    id: 'livepaper-dot',
    group: 'paradigm',
    code: '12',
    name: '墨水点阵 LivePaper',
    shortLabel: '点阵墨水',
    tagline: 'Nothing × Daylight 哑光墨水纸 · 5×7 点阵数显与红点标',
    archSummary: '极简红点圆标侧轨 + 24点环形记忆表盘 + 点阵倒计时模块',
    previewBg: 'linear-gradient(135deg, #f2f1ec 0%, #e6e4dc 100%)',
    recommendedFont: 'inter',
  },
  {
    id: 'endfield-protocol',
    group: 'paradigm',
    code: '13',
    name: '终末地工业终端',
    shortLabel: '终末地',
    tagline: '帝江号洁净白 × 石墨黑块 × 高压警示黄 #FFE600',
    archSummary: '底部切角战术坞 + 右侧 CAD 标尺 + 横向流动 AIC 产线与准星锁定',
    previewBg: 'linear-gradient(135deg, #f1f2f4 0%, #141518 65%, #ffe600 100%)',
    recommendedFont: 'inter',
  },
  // ---- 4 Classic Material Systems ----
  {
    id: 'neumorphism',
    group: 'classic',
    name: '现代拟物 2.0',
    shortLabel: '现代拟物',
    tagline: '温润瓷感浮雕 · 泥塑微光',
    archSummary: '经典悬浮圆角工作台 + 柔和陶瓷浮雕卡片',
    previewBg: 'linear-gradient(135deg, #fff5f0 0%, #f3f0ff 100%)',
  },
  {
    id: 'liquid-glass',
    group: 'classic',
    name: 'Liquid Glass',
    shortLabel: '液态玻璃',
    tagline: '光学折射毛玻璃 · 跟随流光',
    archSummary: '通透光学玻璃折射 + 光标实时流光高光',
    previewBg: 'linear-gradient(135deg, #bae6fd 0%, #c4b5fd 100%)',
  },
  {
    id: 'flat',
    group: 'classic',
    name: '现代平面 Flat',
    shortLabel: '平面风格',
    tagline: '零阴影纯净平面 · 锐利专注',
    archSummary: '零模糊极速平面 + 清晰 1px 秩序分隔',
    previewBg: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
  },
  {
    id: 'geometric',
    group: 'classic',
    name: '几何极简 Swiss',
    shortLabel: '几何极简',
    tagline: '包豪斯点阵网格 · 硬朗切角',
    archSummary: '瑞士网格点阵底纹 + 偏移硬阴影切角',
    previewBg: 'linear-gradient(135deg, #f4f3ef 0%, #dbeafe 100%)',
  },
];

export function isParadigmStyle(style: ThemeStyle): boolean {
  return (
    style === 'editorial' ||
    style === 'arch-deck' ||
    style === 'tokyo-tdc' ||
    style === 'dumbar-poster' ||
    style === 'song-celadon' ||
    style === 'cinema-monograph' ||
    style === 'livepaper-dot' ||
    style === 'endfield-protocol'
  );
}

export function nextThemeStyle(cur: ThemeStyle): ThemeStyle {
  const order: ThemeStyle[] = [
    'endfield-protocol',
    'song-celadon',
    'cinema-monograph',
    'livepaper-dot',
    'editorial',
    'arch-deck',
    'tokyo-tdc',
    'dumbar-poster',
    'neumorphism',
    'liquid-glass',
    'flat',
    'geometric',
  ];
  const idx = order.indexOf(cur);
  return order[(idx + 1) % order.length];
}

export function getStyleShortLabel(style: ThemeStyle): string {
  return STYLE_OPTIONS.find((s) => s.id === style)?.shortLabel || '现代拟物';
}

export interface FontOption {
  id: string;
  name: string;
  category: 'sans' | 'serif';
  labelCn: string;
  desc: string;
  cssFamily: string;
  sample: string;
}

const CN_SANS_FALLBACK = '"PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", "Noto Sans SC", "Hiragino Sans GB", system-ui, sans-serif';
const CN_SERIF_FALLBACK = '"Songti SC", "Noto Serif SC", "Microsoft YaHei UI", "PingFang SC", Georgia, serif';

export const FONT_OPTIONS: FontOption[] = [
  // ---- 非衬线字体 (Sans-Serif) ----
  {
    id: 'plus-jakarta-sans',
    name: 'Plus Jakarta Sans',
    category: 'sans',
    labelCn: '现代温润几何（默认）',
    desc: '开阔优雅的现代无衬线，日常刷词亲和护眼',
    cssFamily: `"Plus Jakarta Sans", ${CN_SANS_FALLBACK}`,
    sample: 'Re•sil•ient — clarity in motion',
  },
  {
    id: 'inter',
    name: 'Inter',
    category: 'sans',
    labelCn: '瑞士清晰屏幕体',
    desc: '专为高密屏幕与音标打造的极致清晰无衬线',
    cssFamily: `"Inter", ${CN_SANS_FALLBACK}`,
    sample: 'E•phem•er•al — razor-sharp legibility',
  },
  {
    id: 'outfit',
    name: 'Outfit',
    category: 'sans',
    labelCn: '圆润几何现代体',
    desc: '现代几何圆润轮廓，大词头轻盈精致',
    cssFamily: `"Outfit", ${CN_SANS_FALLBACK}`,
    sample: 'Cat•a•lyst — effortless geometric rhythm',
  },
  {
    id: 'dm-sans',
    name: 'DM Sans',
    category: 'sans',
    labelCn: '极简人文无衬线',
    desc: '低对比柔和笔画，长时间备考不易视觉疲劳',
    cssFamily: `"DM Sans", ${CN_SANS_FALLBACK}`,
    sample: 'Ser•en•dip•i•ty — calm daily focus',
  },
  {
    id: 'source-sans-3',
    name: 'Source Sans 3',
    category: 'sans',
    labelCn: 'Adobe 词典扫描体',
    desc: '字腔宽展易辨（区分 I / l / 1），快速扫读词义利器',
    cssFamily: `"Source Sans 3", ${CN_SANS_FALLBACK}`,
    sample: 'Il•lu•mi•nate — distinct I, l, and 1',
  },
  {
    id: 'space-grotesk',
    name: 'Space Grotesk',
    category: 'sans',
    labelCn: '包豪斯几何科技体',
    desc: '硬朗现代几何骨架，与「几何极简」风格天作之合',
    cssFamily: `"Space Grotesk", ${CN_SANS_FALLBACK}`,
    sample: 'Par•a•digm — Swiss architectural precision',
  },
  // ---- 衬线字体 (Serif) ----
  {
    id: 'lora',
    name: 'Lora',
    category: 'serif',
    labelCn: '现代书卷衬线体',
    desc: '温润柔和的现代书籍衬线，英文例句如纸质书般舒适',
    cssFamily: `"Lora", ${CN_SERIF_FALLBACK}`,
    sample: 'El•o•quent — literary warmth on screen',
  },
  {
    id: 'merriweather',
    name: 'Merriweather',
    category: 'serif',
    labelCn: '牛津词典厚重衬线',
    desc: '超大 x 字高屏幕衬线，还原经典牛津/朗文纸质词典质感',
    cssFamily: `"Merriweather", ${CN_SERIF_FALLBACK}`,
    sample: 'Per•se•ver•ance — classic dictionary craft',
  },
  {
    id: 'newsreader',
    name: 'Newsreader',
    category: 'serif',
    labelCn: '外刊精读衬线体',
    desc: '经济学人 / 纽约时报长文精读风格，雅思阅读沉浸感拉满',
    cssFamily: `"Newsreader", ${CN_SERIF_FALLBACK}`,
    sample: 'Per•spec•tive — editorial reading clarity',
  },
  {
    id: 'playfair-display',
    name: 'Playfair Display',
    category: 'serif',
    labelCn: '优雅杂志展示衬线',
    desc: '经典高对比优雅衬线，让每个英文大词头宛如杂志封面',
    cssFamily: `"Playfair Display", ${CN_SERIF_FALLBACK}`,
    sample: 'Aes•thet•ic — timeless editorial grace',
  },
  {
    id: 'crimson-pro',
    name: 'Crimson Pro',
    category: 'serif',
    labelCn: '剑桥古典学术衬线',
    desc: '精致典雅的学院派学术衬线，适合高阶词汇与长难句精读',
    cssFamily: `"Crimson Pro", ${CN_SERIF_FALLBACK}`,
    sample: 'Er•u•dite — scholarly Cambridge poise',
  },
];

export function getFontCssFamily(fontId: string): string {
  return FONT_OPTIONS.find((f) => f.id === fontId)?.cssFamily || FONT_OPTIONS[0].cssFamily;
}

export interface GradientPreset {
  id: string;
  name: string;
  subtitle: string;
  recommendedMode: ThemeMode;
  swatch: string;
  lightBg: string;
  darkBg: string;
}

export const GRADIENT_PRESETS: GradientPreset[] = [
  {
    id: 'peach-lavender',
    name: '晨曦白桃 · 弥散',
    subtitle: '柔粉白桃与淡紫丁香的温润弥散（推荐浅色）',
    recommendedMode: 'light',
    swatch: 'linear-gradient(135deg, #ffd8cc 0%, #f9f5ff 50%, #dcd4ff 100%)',
    lightBg:
      'radial-gradient(ellipse 52% 48% at 6% 8%, rgba(255, 198, 178, 0.52), transparent 62%), ' +
      'radial-gradient(ellipse 56% 52% at 94% 90%, rgba(196, 181, 253, 0.46), transparent 64%), ' +
      'radial-gradient(ellipse 40% 36% at 88% 12%, rgba(254, 215, 226, 0.36), transparent 60%), ' +
      'linear-gradient(180deg, #fbf9fc 0%, #f5f3fa 100%)',
    darkBg:
      'radial-gradient(ellipse 52% 48% at 10% 10%, rgba(251, 146, 120, 0.22), transparent 60%), ' +
      'radial-gradient(ellipse 55% 50% at 90% 88%, rgba(139, 92, 246, 0.28), transparent 62%), ' +
      'linear-gradient(180deg, #0d0c16 0%, #11101d 100%)',
  },
  {
    id: 'glacier-mint',
    name: '冰川薄荷 · 弥散',
    subtitle: '清透海盐冰蓝与淡雅薄荷的静谧弥散',
    recommendedMode: 'light',
    swatch: 'linear-gradient(135deg, #bae6fd 0%, #f0fdfa 52%, #a7f3d0 100%)',
    lightBg:
      'radial-gradient(ellipse 52% 48% at 10% 12%, rgba(125, 211, 252, 0.44), transparent 62%), ' +
      'radial-gradient(ellipse 52% 48% at 92% 85%, rgba(110, 231, 183, 0.36), transparent 62%), ' +
      'radial-gradient(ellipse 42% 36% at 78% 14%, rgba(199, 210, 254, 0.38), transparent 60%), ' +
      'linear-gradient(180deg, #f5faff 0%, #eef5fb 100%)',
    darkBg:
      'radial-gradient(ellipse 50% 45% at 14% 12%, rgba(56, 189, 248, 0.25), transparent 60%), ' +
      'radial-gradient(ellipse 50% 48% at 86% 85%, rgba(45, 212, 191, 0.22), transparent 60%), ' +
      'linear-gradient(180deg, #071019 0%, #091522 100%)',
  },
  {
    id: 'iris-sunset',
    name: '鸢尾暮霞 · 弥散',
    subtitle: '柔和晚霞珊瑚橙与奶油鸢尾紫交织',
    recommendedMode: 'light',
    swatch: 'linear-gradient(135deg, #fed7aa 0%, #fbcfe8 50%, #c4b5fd 100%)',
    lightBg:
      'radial-gradient(ellipse 50% 45% at 12% 16%, rgba(253, 186, 116, 0.44), transparent 60%), ' +
      'radial-gradient(ellipse 52% 50% at 52% 8%, rgba(249, 168, 212, 0.36), transparent 60%), ' +
      'radial-gradient(ellipse 54% 48% at 90% 88%, rgba(167, 139, 250, 0.4), transparent 64%), ' +
      'linear-gradient(180deg, #fdf8f6 0%, #f6f2fb 100%)',
    darkBg:
      'radial-gradient(ellipse 50% 45% at 15% 15%, rgba(251, 146, 60, 0.22), transparent 60%), ' +
      'radial-gradient(ellipse 55% 50% at 85% 85%, rgba(192, 132, 252, 0.24), transparent 62%), ' +
      'linear-gradient(180deg, #130c15 0%, #0e0c1a 100%)',
  },
  {
    id: 'midnight-aurora',
    name: '星穹极光 · 深邃',
    subtitle: '午夜墨蓝与星云冰青的液态光带（推荐深色）',
    recommendedMode: 'dark',
    swatch: 'linear-gradient(135deg, #0b1224 0%, #1e3a8a 48%, #0e7490 100%)',
    lightBg:
      'radial-gradient(ellipse 55% 48% at 15% 15%, rgba(147, 197, 253, 0.42), transparent 62%), ' +
      'radial-gradient(ellipse 52% 48% at 88% 82%, rgba(165, 180, 252, 0.4), transparent 62%), ' +
      'linear-gradient(180deg, #eff5fc 0%, #e7eef9 100%)',
    darkBg:
      'radial-gradient(ellipse 54% 40% at 18% 18%, rgba(56, 189, 248, 0.26), transparent 62%), ' +
      'radial-gradient(ellipse 52% 44% at 82% 24%, rgba(99, 102, 241, 0.26), transparent 62%), ' +
      'radial-gradient(ellipse 48% 42% at 50% 92%, rgba(45, 212, 191, 0.2), transparent 64%), ' +
      'linear-gradient(180deg, #060b16 0%, #091121 100%)',
  },
  {
    id: 'matcha-cream',
    name: '抹茶奶霜 · 护眼',
    subtitle: '低饱和度柔和茶青与米白，长时背词极度护眼',
    recommendedMode: 'light',
    swatch: 'linear-gradient(135deg, #d9f99d 0%, #f7fee7 50%, #bae6fd 100%)',
    lightBg:
      'radial-gradient(ellipse 52% 46% at 12% 10%, rgba(190, 242, 100, 0.32), transparent 60%), ' +
      'radial-gradient(ellipse 52% 48% at 88% 88%, rgba(153, 246, 228, 0.38), transparent 62%), ' +
      'linear-gradient(180deg, #f9fbf7 0%, #f2f7f3 100%)',
    darkBg:
      'radial-gradient(ellipse 50% 45% at 14% 14%, rgba(74, 222, 128, 0.16), transparent 60%), ' +
      'radial-gradient(ellipse 50% 48% at 86% 86%, rgba(45, 212, 191, 0.18), transparent 60%), ' +
      'linear-gradient(180deg, #09120f 0%, #0b1613 100%)',
  },
  {
    id: 'pure-porcelain',
    name: '素瓷极简 · 拟物',
    subtitle: '纯粹暖瓷灰底色，展现最纯粹的现代拟物立体感',
    recommendedMode: 'light',
    swatch: 'linear-gradient(135deg, #f8fafc 0%, #eef2f6 50%, #e2e8f0 100%)',
    lightBg: 'linear-gradient(160deg, #f4f6fa 0%, #ecf0f6 100%)',
    darkBg: 'linear-gradient(160deg, #1b1f29 0%, #151922 100%)',
  },
];

export interface AvatarPreset {
  id: string;
  label: string;
  bg: string;
  emoji: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: 'preset:peach', label: '白桃晨光', bg: 'linear-gradient(135deg, #ff9a76 0%, #ff6b6b 100%)', emoji: '✦' },
  { id: 'preset:lavender', label: '鸢尾星辰', bg: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)', emoji: '◈' },
  { id: 'preset:glacier', label: '冰川微风', bg: 'linear-gradient(135deg, #38bdf8 0%, #2dd4bf 100%)', emoji: '❄' },
  { id: 'preset:amber', label: '琥珀暖阳', bg: 'linear-gradient(135deg, #fbbf24 0%, #f97316 100%)', emoji: '☀' },
  { id: 'preset:rose', label: '蔷薇晚霞', bg: 'linear-gradient(135deg, #f472b6 0%, #a855f7 100%)', emoji: '❀' },
  { id: 'preset:emerald', label: '森语青苔', bg: 'linear-gradient(135deg, #34d399 0%, #059669 100%)', emoji: '❖' },
  { id: 'preset:obsidian', label: '墨玉星穹', bg: 'linear-gradient(135deg, #334155 0%, #0f172a 100%)', emoji: '★' },
  { id: 'preset:sky', label: '晴空云朵', bg: 'linear-gradient(135deg, #60a5fa 0%, #818cf8 100%)', emoji: '☁' },
];

export function getGradientCss(presetId: string, mode: ThemeMode): string {
  const found = GRADIENT_PRESETS.find((g) => g.id === presetId) || GRADIENT_PRESETS[0];
  return mode === 'dark' ? found.darkBg : found.lightBg;
}

/**
 * Compresses an uploaded image file to a crisp, lightweight JPEG/WebP Data URL
 * so custom avatars and wallpapers load instantaneously from SQLite or localStorage.
 */
export function compressImageToDataUrl(
  file: File,
  maxWidth: number,
  maxHeight: number,
  quality = 0.84
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片格式不支持'));
      img.onload = () => {
        let { width, height } = img;
        const ratio = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 初始化失败'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
