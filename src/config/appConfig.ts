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

  /** 充值金额选项，单位为美元，可按实际售卖方案修改 */
  rechargeAmounts: [10, 20, 50, 100, 220, 500, 1000],

  /** 支付方式，可按实际收款方式修改 */
  paymentMethods: [
    {
      id: 'redeem',
      name: '兑换码充值（立即到账）',
      description: '输入兑换码后立即到账',
    },
    {
      id: 'contact',
      name: '微信 / 支付宝（联系晴幼获取兑换码）',
      description: '联系晴幼获取兑换码后再完成充值',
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
