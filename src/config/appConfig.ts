/**
 * QingBox 桌面端可编辑业务配置。
 * 修改本文件后重新启动客户端即可生效。
 */
export const appConfig = {
  appName: 'QingBox',
  appVersion: '0.1.0',
  brandByline: 'by 晴幼',

  /** 默认连接本机 New API（qingbox-api）。上线后可改为 https://api.qydw.men */
  defaultServerUrl: 'http://localhost:3000',

  /** New API 额度换算：默认 500000 额度 = 1 美元，可按实际站点调整 */
  quotaPerUnit: 500000,
  quotaUnitLabel: '美元',

  announcement: {
    enabled: true,
    text: '欢迎使用 QingBox 桌面端。完成账号登录、官方工具安装与接入后，即可开始使用。',
    linkLabel: '查看说明',
    linkUrl: 'https://qydw.men',
  },

  support: {
    wechat: '邮件联系后提供',
    email: 'support@qydw.men',
    rechargeGuide:
      '如需兑换码，请通过微信或邮件联系晴幼。获取后在本页输入兑换码即可完成充值，余额会立即刷新。',
  },

  /** 套餐参考卡片，仅供展示，可按实际售卖方案修改 */
  plans: [
    {
      id: 'starter',
      name: '入门参考',
      price: '¥29',
      quotaLabel: '适合首次体验',
      features: ['完成账号开通', '接入 1 款官方工具', '适合轻度日常使用'],
      featured: false,
    },
    {
      id: 'standard',
      name: '标准参考',
      price: '¥99',
      quotaLabel: '适合日常办公',
      features: ['覆盖常用模型调用', '支持 Codex 与 DeepSeek Harness', '适合稳定日常使用'],
      featured: true,
    },
    {
      id: 'pro',
      name: '专业参考',
      price: '¥299',
      quotaLabel: '适合高频使用',
      features: ['更高可用额度', '适合连续项目协作', '优先客服支持'],
      featured: false,
    },
  ],

  tools: {
    defaultModel: 'gpt-4o',
    dshDefaultModel: 'deepseek-chat',
    codex: {
      name: 'Codex',
      cliInstallCommand: 'npm install -g @openai/codex',
      cliInstallUnix: 'curl -fsSL https://chatgpt.com/codex/install.sh | sh',
      cliInstallWindows:
        'powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"',
      desktopDownloadUrl: 'https://chatgpt.com/download/',
      docsUrl: 'https://learn.chatgpt.com/docs/codex/cli',
    },
    dsh: {
      name: 'DeepSeek Harness',
      packageName: '@deepseek-ai/dsh',
      installCommand: 'npm install -g @deepseek-ai/dsh',
      webCommand: 'npx @deepseek-ai/dsh web',
      desktopDownloadUrl: 'https://www.deepseek.com/en/download/',
      webUrl: 'http://127.0.0.1:3080',
      nodeDownloadUrl: 'https://nodejs.org/zh-cn',
    },
  },
} as const;

export type AppConfig = typeof appConfig;
