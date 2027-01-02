# Lumi 桌面端（商业轻装版 V1）

Lumi 是晴幼推出的商业桌面客户端，用于官方工具安装、接入配置、账号管理与 API 服务。界面为简体中文，面向需要快速上手的日常用户。

本仓库是 **Tauri 2 + React + TypeScript + Vite + Tailwind CSS** 桌面应用，不是托管网页。GitHub 仓库名仍为 `qingbox-desktop`。

## 功能概览

- 登录 / 注册：注册必须填写邮箱验证码，验证成功后才能登录
- 连接 New API 兼容后端
- 工作台：余额、今日消耗、工具状态与新手三步
- 工具中心：账户服务连接切换与延迟测速，以及 Codex（CLI + 桌面版）、DeepSeek Harness、Claude Code 预告
- Codex 管理：在应用内下载安装、重新检测、在 Lumi 账号 / 官方账号 / 自有 API Key 之间切换，并可重置 Codex。安装会依次尝试国内镜像、系统备选源和官方渠道
- 能力插件：一键为 Codex 开启桌面、浏览器、搜索等能力，并自动备份配置
- 精选素材：可预览、复制、导出的中文模板
- 账户与充值：余额充值、支付宝、充值记录、消费明细与 API Key
- 诊断与帮助：环境体检、常见问题、新手指令模板
- 浏览器预览：执行 `npm run dev` 后可进入「演示预览」，无需本机后端

真实的工具检测、配置备份与写入、启动 / 重启、环境体检由 `src-tauri/` 中的 Tauri 2 Rust 命令完成。

## 修改业务配置

所有可编辑业务配置集中在 [`src/config/appConfig.ts`](src/config/appConfig.ts)：

- `defaultServerUrl`：默认 `http://localhost:3000`，对应本机 New API `qingbox-api`。上线后可改为 `https://api.qydw.men`
- `announcement`：顶部公告文案与链接
- `support`：客服微信 / 邮箱与充值说明
- `rechargeAmounts` / `paymentMethods` / `alipay`：充值金额、支付方式与支付宝网关
- `tools`：Codex 与 DeepSeek Harness 的官方下载地址和安装命令

修改后重新启动客户端即可生效。

## 本地开发（macOS）

需要 Node.js 22+、Rust 1.85 或更高版本的 stable 工具链，以及 Xcode Command Line Tools。

```bash
npm install
npm run tauri dev
```

仅预览界面时：

```bash
npm install
npm run dev
```

浏览器打开 `http://localhost:1420`，点击「进入演示预览」即可查看全部模块。

## 本地打包 macOS `.dmg`

在 Apple Silicon Mac 上：

```bash
npm install
npm run tauri build -- --target aarch64-apple-darwin
```

完成后，安装包位于：

```text
src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/
```

## 通过 GitHub Actions 构建 Windows `.exe`

工作流文件： [`.github/workflows/release.yml`](.github/workflows/release.yml)

触发方式：

1. 推送版本标签，例如 `v0.1.0`
2. 或在 GitHub 仓库的 Actions 页面手动运行 `Release Lumi Desktop`（`workflow_dispatch`）

工作流会分别构建：

- Windows x64 NSIS 安装包（`.exe`）
- macOS Apple Silicon 磁盘镜像（`.dmg`）

产物会上传到对应的草稿 Release。

## 常用命令

```bash
npx tsc --noEmit
npm run build
cd src-tauri && cargo check
```

## 品牌与资源

官方标志已放入 `public/lumi-logo.png` 与 `src-tauri/icons/`，用于界面展示和应用图标。

为避免已安装用户丢失本地设置，以下内部标识保持不变：

- 应用标识 `men.qydw.qingbox`
- 本地存储键名 `qingbox.*`
- Rust 包名 `qingbox` / `qingbox_lib`
- npm 包名 `qingbox-desktop`
- 工具配置中的接入标识 `qingbox`、`QINGBOX_API_KEY` 与 `# BEGIN QINGBOX` 区块标记
