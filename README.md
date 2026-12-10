# Astra Vocabulary Studio · 星穹智能英语词库工作站

> **v7.1 · Endfield Roguelike (`集成词战略`) · Desktop Native EXE · Knowledge Graph · Behavior Diagnostics**  
> **Designed & Directed by Aeglius**

一套可**完全离线运行**、多账号本地隔离的现代英语词汇学习工作站：内置 **16 套考纲词库与高频词组（80,590 词条 / 24,759 独立词元）**、**双轨艾宾浩斯记忆调度 + 跨词库记忆共享（Global Lexeme）**、**离线词汇知识图谱（238,744 条关联边 / 10,305 条词根拆解）**、**学习行为深度诊断与 7/30/90 天复习负载预测**、**12 套独立设计范式**（含 8 套独立骨架与动效体系），以及全新独立全屏 **终末地洁净实验室风格 Roguelike 肉鸽背词模式「集成词战略」**。

同时支持三种运行形态：
1. **Windows 独立原生无边框桌面端**（Rust + Tauri v2 + PyInstaller 免环境本地引擎）
2. **本地全栈 Web 服务**（FastAPI + SQLite WAL + 磁盘 MP3 音频缓存 + 词库目录热挂载）
3. **GitHub Pages 纯静态离线部署**（浏览器 `IndexedDB` 异步存储，零服务器直接运行）

---

## 目录

- [一、核心亮点一览](#一核心亮点一览)
- [二、技术栈总览](#二技术栈总览)
- [三、系统架构与实现原理](#三系统架构与实现原理)
- [四、内置 16 套考纲词库（80,590 词条）](#四内置-16-套考纲词库80590-词条)
- [五、快速开始（Web / GitHub Pages / Windows 桌面端）](#五快速开始web--github-pages--windows-桌面端)
- [六、自定义词库挂载与导入](#六自定义词库挂载与导入)
- [七、项目目录结构](#七项目目录结构)
- [八、开发者、数据来源致谢与开源声明](#八开发者数据来源致谢与开源声明)

---

## 一、核心亮点一览

### 1. 集成词战略 · Endfield 风格 Roguelike 背词模式（`v7.1`）
- **独立全屏战术界面**：统一采用终末地洁净实验室浅白底（`#F1F2F4` × `#141518` × `#FFE600`）+ CAD 网格 + `45°` 切角面板（支持一键切换夜战暗色舱与 Web Audio 合成微音效），退出时无损还原主站当前主题。
- **4 大出击词域 × 3 套初始构筑流派**：支持当前考纲词域、错词歼灭战、**形近混淆雷区**（直接调用 23.8 万边知识图谱生成形近干扰陷阱题）与全词库高难远征；可选 `破译者`、`过载连击`、`声学侦察` 三大流派。
- **3 大扇区 × 4 列分叉蓝图地图 + 24 张协议藏品**：包含普通遭遇、形近词精英、信号奇遇（盲拼赌博 / 战地医疗）、帝江号补给站、三段式 Boss（`MIMIC-01` / `MONOLITH-02` / `ENTROPY-03`），以及 `LCS 误差偏导盾`、`词源透视镜`、`星图共振器`、`干扰排除协议` 等 24 张可构筑协议藏品。
- **真实学习数据回写**：可自由开关是否将肉鸽答题表现实时同步至艾宾浩斯记忆曲线与个人错词本，结算战绩持久化记录至 `game_runs` 表。

### 2. 双轨艾宾浩斯遗忘曲线 & 跨词库记忆共享（Global Lexeme）
- **错词回炉轨 / 熟词直通轨**：初遇答对直接排入 3/4/5 天熟词轨并沿 `10d → 21d → 45d → 90d` 推进；答错或超时立刻触发本轮 `cursor + 3` 回炉与 30 分钟短期复现，错词本连续答对 2 次自动毕业。
- **跨词库记忆共享**：80,590 条考纲词条归并至 24,759 个唯一英文词元，任意词库学过的词自动共享基础记忆状态，同时保留各自考纲释义与例句，支持「跳过全局已掌握词」专注增量生词。
- **六步单元闭环 + LCS 逐字母拼写 Diff**：`智能认词 → 智能听写 → 智能默写`（各含新课 + 90 分闯关），答错时基于最长公共子序列（LCS）逐字符标出匹配、错拼与漏拼。

### 3. 离线词汇知识图谱（238,744 条关联边 / 10,305 条词根拆解）
- 覆盖 **同根派生、近义辨析、固定搭配、形近易混淆词（SymSpell + Damerau-Levenshtein）** 四类关联。
- 采用无重叠径向 SVG 星图布局，内嵌于词句本独立「知识图谱」页、单词详情弹窗及背词舞台答后展开条，支持任意节点点击跃迁与面包屑回溯。

### 4. 学习行为深度诊断 & 7 / 30 / 90 天负载预测
- 自动统计认词 / 听写 / 默写三轨能力落差、识别「认识但拼不准」「听懂但默不出」清单、按 LCS 自动归类高频错拼模式、分析词性/词长错误率与每日时间-净记忆收益，并按艾宾浩斯级联模型预测未来 **7 / 30 / 90 天**每日复习压力。

### 5. 12 套视觉与空间设计范式（全部支持深浅切换）
- **8 套独立布局、交互与动效范式**：`01 外刊巨幕对页` · `05 建筑网格卡盒` · `06 Tokyo TDC 竖排` · `09 Dumbar 动态海报` · `10 当代宋瓷天青` · `11 独立电影画廊志` · `12 墨水点阵 LivePaper` · `13 终末地工业终端`。
- **4 套经典现代材质**：`现代拟物 2.0` · `Liquid Glass 液态玻璃` · `现代平面 Flat` · `几何极简 Swiss`。
- 内置 **11 套离线 `.woff2` 开源字体**（零外链 CDN），支持自定义弥散渐变/壁纸、动效强度与速率精细调节。

### 6. Windows 原生无边框桌面端（Rust + Tauri v2）
- 无边框自绘 `36px` 顶栏随 12 套范式与深浅模式实时联动，并同步 Windows 11 原生 DWM 圆角与 `1px` 边框色；
- 支持窗口置顶（Pin）、系统托盘、单实例互斥锁、高 DPI `PerMonitorV2` 清晰字形渲染，以及 Win32 **Job Object** 进程树托管（关闭窗口 0 残留后台进程）。

---

## 二、技术栈总览

| 层级 | 核心技术 | 说明 |
| :--- | :--- | :--- |
| **前端 SPA** | React 19 + TypeScript + Vite 8 + Tailwind CSS v4 | 懒加载代码分包、12 范式 CSS 变量矩阵、11 套离线 `.woff2` 字体 |
| **后端服务** | Python 3.10+ + FastAPI + Uvicorn + SQLite 3 (WAL) | 8 个领域路由模块、12 张本地数据表、三层并发缓存音频引擎 |
| **桌面端外壳** | Rust + Tauri v2 + Win32 DWM / Job Object + PyInstaller | `~3.5 MB` 原生无边框窗口壳 + 独立免环境本地后端 Sidecar |
| **离线静态模式** | IndexedDB (`idbStore.ts`) + `standaloneEngine.ts` | GitHub Pages 零后端运行全量 16 套词库、SRS 复习与肉鸽模式 |

---

## 三、系统架构与实现原理

```mermaid
flowchart TB
    UI["SPA / Tauri WebView2<br/>React 19 + 12 空间范式 + 终末地肉鸽独立页"]
    GW["API 自适应网关 frontend/src/lib/api.ts<br/>探测 /api/health 自动路由"]

    UI --> GW
    GW -- "本地 Server / 桌面 Sidecar" --> API["FastAPI 模块化后端 backend/main.py"]
    GW -- "GitHub Pages 纯静态" --> IDB["浏览器离线引擎 standaloneEngine.ts<br/>IndexedDB + ./wordbooks/*.json"]

    API --> DB["SQLite 3 (WAL + FK)<br/>data/astra.db (12 张核心/图谱/肉鸽表)"]
    API --> SRS["双轨艾宾浩斯引擎 backend/ebbinghaus.py"]
    API --> KG["离线知识图谱 backend/lexeme_graph.py<br/>238,744 边 + 10,305 词根"]
    API --> GAME["肉鸽战术局生成 backend/routers/game.py"]
    API --> TTS["三层并发缓存音频 backend/tts_service.py"]
```

---

## 四、内置 16 套考纲词库（80,590 词条）

全部位于 [wordbooks/](wordbooks/) 目录（含音节拆分、多义精解与双语例句）：

| 分类 | 词库名称 | 文件 | 词条数 | 单元数 |
| :--- | :--- | :--- | ---: | ---: |
| **中学升学** | 中考英语核心高频词 | `zhongkao-core.json` | 2,020 | 102 |
| **中学升学** | 高考常见核心 4600 词 | `gaokao-4600.json` | 4,600 | 229 |
| **大学考级** | 大学英语四级 CET-4 核心词 | `cet4-core.json` | 4,600 | 233 |
| **大学考级** | 大学英语六级 CET-6 核心词 | `cet6-core.json` | 4,200 | 210 |
| **大学考级** | 考研英语大纲核心 5500 词 | `kaoyan-core.json` | 5,310 | 266 |
| **留学考试** | 雅思全常见核心词汇 | `ielts-core.json` | 6,528 | 331 |
| **留学考试** | 托福 TOEFL 核心词汇 | `toefl-core.json` | 6,000 | 300 |
| **留学考试** | SAT 学术高频核心词 | `sat-core.json` | 4,200 | 209 |
| **留学考试** | GRE 学术高阶词汇 | `gre-core.json` | 6,500 | 325 |
| **留学考试** | GRE 终极全量 16800 词专项 | `gre-master-18k.json` | 16,800 | 673 |
| **专业商务** | 英语专业四级 TEM-4 核心词 | `tem4-core.json` | 4,023 | 203 |
| **专业商务** | 英语专业八级 TEM-8 高阶词 | `tem8-core.json` | 5,500 | 276 |
| **专业商务** | GMAT 商科逻辑核心词 | `gmat-core.json` | 3,301 | 167 |
| **专业商务** | BEC 职场商务英语核心词 | `bec-business.json` | 2,808 | 141 |
| **高频词组** | 高中 / 高考常见高频词组 | `gaokao-phrases.json` | 2,000 | 103 |
| **高频词组** | 雅思高频学术词组与搭配 | `ielts-phrases.json` | 2,200 | 113 |

---

## 五、快速开始（Web / GitHub Pages / Windows 桌面端）

### 方式 A：本地运行全栈 Web 版（推荐）
环境要求：Python `3.10+`、Node.js `20+`。

- **Windows 一键启动**：直接双击根目录 [start.bat](start.bat)（首次运行自动建 `.venv`、装依赖并编译前端，启动后打开 `http://127.0.0.1:8765`）。
- **手动启动（跨平台通用）**：
```bash
# 1. 构建前端
cd frontend
npm ci && npm run build
cd ..

# 2. 启动后端服务
python -m venv .venv
# Windows: .venv\Scripts\pip install -r requirements.txt
# macOS/Linux: .venv/bin/pip install -r requirements.txt
# 启动 Uvicorn（监听 8765）
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8765
```
> 首次启动自动初始化本地 SQLite 数据库（`data/astra.db`）并创建预置演示账号：`astra` / 密码 `astra123`，也可在登录页随时创建新的本地独立账号。

### 方式 B：GitHub Pages 零服务器部署
仓库已内置 [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml)：
1. 将代码推送至 GitHub 仓库的 `main` 分支；
2. 在仓库 **Settings → Pages → Source** 中选择 **`GitHub Actions`**；
3. 自动构建完成后即可直接通过 Pages 链接访问离线完整版。

### 方式 C：从源码编译 Windows 独立桌面端（`AstraVocabulary.exe`）
环境要求：Windows 10/11、Node.js `20+`、Python `3.10+`、Rust MSVC 工具链（`cargo`）。
```powershell
powershell -ExecutionPolicy Bypass -File .\desktop-tauri\build_desktop.ps1
```
编译产物位于 `build/release-portable/`（包含 `AstraVocabulary.exe`、`engine/astra-engine.exe` 与 `wordbooks/`）。

---

## 六、自定义词库挂载与导入

- **网页导入**：进入 **「学生后台 → 词库导入与挂载」**，支持 `.json` / `.csv` / `.xlsx` / `.txt` 预检导入。
- **目录热挂载**：将词表直接放入 `wordbooks/` 目录，点击「扫描挂载新词本」即可自动切分音节并分单元入库。

CSV 列名示例：
```csv
word,phonetic_us,summary,sentence_en,sentence_cn,unit
resilient,/rɪˈzɪljənt/,adj.有弹性的；能迅速恢复的；有适应力的,She proved remarkably resilient after the setback.,她在遭遇挫折后展现出惊人的恢复力。,Unit1
```

---

## 七、项目目录结构

```text
.
├── backend/                  # FastAPI 模块化后端 + SQLite + 双轨 SRS + 知识图谱 + 肉鸽路由
│   ├── main.py               # 应用装配与静态 SPA 托管
│   ├── engine_entry.py       # 桌面端 PyInstaller Sidecar 入口
│   ├── database.py           # SQLite WAL 12 表结构与 PBKDF2 认证
│   ├── ebbinghaus.py         # 双轨艾宾浩斯记忆调度引擎
│   ├── lexeme_graph.py       # 238,744 边离线词汇知识图谱构建器
│   ├── lexeme_seed.json.gz   # 同根派生 + 10,305 条词根拆解压缩种子
│   ├── tts_service.py        # 三层并发音频缓存引擎
│   ├── wordbook_loader.py    # 多格式词库解析、pyphen 音节拆分与热挂载
│   └── routers/              # auth / wordbooks / study / review / lexeme / game / admin / tts
├── frontend/                 # React 19 + TypeScript + Vite 8 + Tailwind v4 SPA
│   └── src/
│       ├── game/             # Endfield Roguelike 集成词战略独立模块（24 协议/分叉地图/战斗/音效）
│       ├── paradigms/        # 12 大空间设计范式按需懒加载视图
│       ├── components/       # 核心页面、知识图谱画布、诊断面板与桌面自绘顶栏
│       ├── hooks/            # 无头学习引擎 useStudyEngine
│       └── lib/              # API 网关、IndexedDB 离线引擎、LCS 拼写 Diff、四级音频管线
├── desktop-tauri/            # Rust + Tauri v2 原生无边框 Windows 桌面外壳与构建脚本
├── wordbooks/                # 16 套考纲词库与词组 JSON + manifest.json
├── scripts/                  # 开源词库与高频词组 ETL 构建脚本
├── .github/workflows/        # GitHub Pages 自动构建发布工作流
├── start.bat                 # Windows 一键启动脚本
├── requirements.txt          # Python 依赖清单
├── LICENSE                   # MIT License
└── README.md                 # 项目文档
```

---

## 八、开发者、数据来源致谢与开源声明

### 开发者
- **Designed & Directed by Aeglius**
- 代码仓库按 [MIT License](LICENSE) 开源，完全免费、仅用于学习与技术交流，**不做任何商业用途**。

### 词库与语料致谢
- **[skywind3000/ECDICT](https://github.com/skywind3000/ECDICT)**（MIT License）：提供英文词频（BNC / FRQ）、音标、全量中文释义、考纲标签及扩展词池数据。
- **[kajweb/dict](https://github.com/kajweb/dict)**：提供中考、高考、四六级、考研、雅思、托福、SAT、GRE、专四/专八、GMAT、BEC 等考纲分册词单、例句、搭配、同根派生与词根助记原始整理数据。
- 知识图谱中的形近易混淆词边与词缀派生关联由本项目 [backend/lexeme_graph.py](backend/lexeme_graph.py) 基于本地算法离线生成。

### 开源技术与字体致谢
- **前端与桌面端**：[React](https://react.dev/) · [TypeScript](https://www.typescriptlang.org/) · [Vite](https://vite.dev/) · [Tailwind CSS](https://tailwindcss.com/) · [Lucide Icons](https://lucide.dev/) · [Tauri](https://v2.tauri.app/)
- **后端与工具链**：[FastAPI](https://fastapi.tiangolo.com/) · [Uvicorn](https://www.uvicorn.org/) · [SQLite](https://www.sqlite.org/) · [Pyphen](https://pyphen.org/) · [openpyxl](https://openpyxl.readthedocs.io/) · [edge-tts](https://github.com/rany2/edge-tts)
- **离线字体**：内嵌 11 套无衬线与衬线 `.woff2` 字体均来自 [Fontsource](https://fontsource.org/) / [Google Fonts](https://fonts.google.com/)（SIL Open Font License 1.1）。

### 非商用与版权免责声明
- 本项目完全免费、开源，仅用于个人英语学习研究与技术交流，严禁用于任何商业用途。
- 内置词库中源自第三方整理仓库（如 `kajweb/dict`）的例句、助记及音频接口对应内容，其原始版权归各自原出版方或版权方所有；若您认为仓库中任何数据涉及版权问题，请通过 GitHub Issue 联系开发者（Aeglius），核实后将第一时间处理或移除。
