# Changelog

所有重要改动都会记录在此文件。格式参考 [Keep a Changelog](https://keepachangelog.com/)，版本号遵循 [Semantic Versioning](https://semver.org/)。

## [Unreleased]

### Planned

- Intel 与 universal macOS 构建。
- Apple Developer ID 签名与公证流程。
- 自动化测试与 CI 工作流。

## [1.0.0] - 2026-12-16

### Added

- Windows 11 风格标签页、命令栏、地址栏、导航窗格、状态栏与详细信息窗格。
- 文件/文件夹浏览、排序、多种视图、缩略图与预览。
- 新建、重命名、复制、移动、删除、恢复、ZIP 压缩、快捷方式创建。
- 原生拖出文件、拖放操作与冲突解决。
- 递归搜索；默认使用 Spotlight，隐藏文件和外置卷回退到目录遍历。
- 中英文双语界面、主题模式、隐藏文件开关与设置持久化。
- 文件传输进度窗口与压缩完成自动关闭。
- Windows 11 风格框选、修饰键选择、右键选择语义与窗口动画。
- 项目主页、贡献指南、行为准则、安全策略与开源许可证。

### Changed

- 搜索改用 `mdfind`，加入查询防抖与旧任务取消。
- 设置从前端 localStorage 迁移到 Tauri 配置目录的 `settings.json`。
- 界面动画统一为短时淡入、缩放和位移动画，并支持减少动态效果。

### Fixed

- 命令栏下拉框定位、导航重复卷、地址栏编辑态恢复。
- 中英文切换残留、语言/主题持久化失效。
- 框选不可见、空白点击不清除选择、右键未选中文件不更新选择。

[Unreleased]: https://github.com/rowayl/mac-explorer/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/rowayl/mac-explorer/releases/tag/v1.0.0
