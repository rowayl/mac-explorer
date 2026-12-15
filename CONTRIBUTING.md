# Contributing

感谢参与本项目。为了保证 Windows 11 交互一致性并降低回归风险，请按以下流程提交改动。

## 开始前

1. Fork 仓库并创建分支：`git checkout -b feat/<topic>` 或 `fix/<topic>`。
2. 安装 Node.js 18+、Rust 1.80+、Xcode Command Line Tools。
3. 执行 `npm install`。

## 开发流程

```bash
npm run typecheck
npm run tauri:dev
npm run build
cargo check --manifest-path src-tauri/Cargo.toml
npm run tauri:build
```

## 改动范围

- 前端 UI：`src/`
- Tauri 命令与原生集成：`src-tauri/src/`
- 权限声明：`src-tauri/capabilities/default.json`
- 应用配置：`src-tauri/tauri.conf.json`
- 项目文档：`docs/`、根目录 Markdown 文件

新增能力时，必须同步更新对应文档和权限声明。

## 提交规范

建议使用 Conventional Commits：

- `feat: add universal macOS build`
- `fix: restore rubber-band selection`
- `docs: refresh contributor guide`
- `refactor: split settings commands`
- `chore: tidy ignore rules`

## 交互回归清单

涉及界面改动时，请至少验证：

- 浅色/深色主题与中文/英文切换。
- 标签页新建、关闭与切换。
- 地址栏面包屑 ↔ 绝对路径编辑切换。
- 点击空白清除选择、拖动框选、`Shift`/`Ctrl`/`Cmd` 选择。
- 复制、移动、删除、重命名、ZIP 压缩与冲突处理。
- 搜索：普通文件、隐藏文件、清空搜索恢复目录浏览。
- 最大化/还原窗口与弹窗动画。

## Pull Request

PR 中请说明：

- 改动目的与影响范围。
- 验证过的 macOS 版本与架构。
- 是否需要额外权限或新增依赖。
- 相关 Issue 编号（如有）。

未通过类型检查或 Rust 检查的 PR 不会被合并。
