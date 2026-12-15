# Explorer for macOS

> A Windows 11-style file explorer for macOS, built with React + TypeScript + Tauri.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Platform: macOS](https://img.shields.io/badge/platform-macOS-111111.svg)](#requirements)
[![Tauri 2](https://img.shields.io/badge/Tauri-2-orange.svg)](https://tauri.app/)
[![React 18](https://img.shields.io/badge/React-18-61dafb.svg)](https://react.dev/)

面向 macOS 的 Windows 11 风格文件管理器。目标是复刻 Windows 11 文件资源管理器的核心交互与视觉层级，同时保持原生文件操作能力。

- GitHub：[rowayl/mac-explorer](https://github.com/rowayl/mac-explorer)
- 项目主页：[https://rowayl.github.io/mac-explorer/](https://rowayl.github.io/mac-explorer/)（源码位于 [`docs/index.html`](docs/index.html)，可作为 GitHub Pages 的 `/docs` 源目录使用）。

## 功能

- Windows 11 风格标签页、命令栏、地址栏、导航窗格与详细信息窗格。
- 文件浏览、排序、网格/列表/详细信息视图、缩略图预览。
- 新建、重命名、复制、移动、删除、恢复、压缩 ZIP、创建快捷方式。
- 原生拖出文件、文件拖放、回收站操作、冲突处理。
- 递归搜索：默认使用 macOS Spotlight，隐藏文件与外置卷回退到目录遍历。
- 中英文界面、主题模式、隐藏文件显示；设置持久化到应用配置目录。
- 进度窗口、压缩完成自动关闭、Windows 11 风格选择框选与键盘操作。

## 目录结构

```text
win11-explorer-mac/
├── docs/                       # 项目介绍页与文档资源
│   ├── assets/                 # 页面静态资源
│   └── index.html              # 响应式项目主页
├── scripts/
│   └── generate_icon.py        # 应用图标源码生成脚本
├── src/                        # React 前端
│   ├── components/             # 界面组件
│   ├── api.ts                  # Tauri 命令封装与事件监听
│   ├── i18n.tsx                # 双向语言层与 DOM 翻译观察器
│   ├── types.ts                # 前端共享类型
│   ├── utils.ts                # 路径、排序、匹配工具
│   ├── App.tsx                 # 应用状态与交互编排
│   ├── styles.css              # 全局样式与 Windows 11 motion 变量
│   └── main.tsx                # 前端入口
├── src-tauri/                  # Rust 后端与打包配置
│   ├── capabilities/           # Tauri 权限声明
│   ├── icons/                  # 应用图标
│   ├── src/                    # Tauri 命令、状态、原生拖放
│   ├── build.rs
│   ├── Cargo.toml
│   └── tauri.conf.json
├── .editorconfig
├── .gitattributes
├── .gitignore
├── CONTRIBUTING.md
├── LICENSE
├── SECURITY.md
├── CHANGELOG.md
├── index.html                  # Vite HTML 入口
├── package.json
└── tsconfig.json
```

## 要求

- macOS 11 或更高版本。
- 当前发布包为 Apple Silicon（arm64）；Intel 与 universal 包需要单独构建。
- 开发构建需要 Node.js 18+、npm、Rust 1.80+、Xcode Command Line Tools。

## 开发

```bash
npm install
npm run dev            # 仅前端开发服务器
npm run typecheck      # TypeScript 类型检查
npm run tauri:dev      # Tauri 桌面开发模式
```

## 构建

```bash
npm run build          # 类型检查 + 前端构建
npm run tauri:build    # 生成 macOS 应用与安装包
```

产物位置：

- 应用：`src-tauri/target/release/bundle/macos/Explorer.app`
- DMG/ZIP：可在上述 Release 目录手动打包，或使用本地 `dist-share` 分发脚本流程。

## 使用说明

首次打开未签名/未公证的本地构建包时，macOS Gatekeeper 可能阻止启动：

1. 右键 `Explorer.app` → 打开 → 确认打开；或
2. 执行 `xattr -cr /Applications/Explorer.app` 后重新打开。

正式分发建议配置 Apple Developer ID 签名与公证。

## 配置与数据

应用设置保存在 Tauri 配置目录的 `settings.json`，包含：

- `theme`: `system` / `light` / `dark`
- `showHidden`: 是否显示隐藏文件
- `locale`: `zh` / `en`

## 架构说明

- 前端负责交互、状态编排和视觉呈现；所有文件系统操作通过 Tauri command 进入 Rust 层。
- Rust 层负责目录遍历、文件元数据、回收站、ZIP、原生拖放、Spotlight 搜索与窗口集成。
- UI 文案通过双向 i18n 观察器同步，避免语言切换后残留旧文案。
- 权限声明集中在 `src-tauri/capabilities/default.json`。

## 已知限制

- 窗口尺寸动画由 macOS/Tauri 原生控制；Web 层只负责视觉状态和过渡一致性。
- Spotlight 搜索依赖系统索引；隐藏文件和外置卷会回退到目录遍历，速度较慢。
- 当前应用包为 ad-hoc 签名，首次运行需要 Gatekeeper 放行。
- Intel macOS 与 universal 构建尚未纳入默认发布流程。

## 贡献

请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

## 安全

请不要在公开 Issue 中报告安全问题。参见 [SECURITY.md](SECURITY.md)。

## 许可证

[MIT](LICENSE) © 2026 rowayl
