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

  /**
   * 服务线路。工具接入与启动会使用当前选中线路的地址。
   * 上线后只需改这里的 url，或在工具中心保存新的线路地址。
   */
  routes: [
    {
      id: 'line-1',
      name: '默认连接',
      label: '常用',
      description: '日常使用的账户服务地址',
      url: 'http://localhost:3000',
    },
    {
      id: 'line-2',
      name: '备用连接',
      label: '备用',
      description: '默认连接不可用时使用的账户服务地址',
      url: 'http://localhost:3000',
    },
  ],

  /** New API 额度换算：默认 500000 额度 = 1 美元，可按实际站点调整 */
  quotaPerUnit: 500000,
  quotaUnitLabel: 'USD',
  currencyCode: 'USD',

  /** 余额低于该金额（元）时，显示低余额提醒并引导支付宝充值 */
  lowBalanceThreshold: 5,

  announcement: {
    enabled: true,
    text: '欢迎使用 QingBox 桌面端。完成账号登录、官方工具安装与接入后，即可开始使用。',
    linkLabel: '查看说明',
    linkUrl: 'https://qydw.men',
  },

  support: {
    wechat: '邮件联系后提供',
    email: 'support@qydw.men',
    rechargeGuide: '选择充值金额后，使用支付宝完成付款。支付成功后余额会自动刷新。',
    creditTime: '支付成功后，余额通常会立即到账。如遇延迟，请先刷新订单状态。',
    refundPolicy: '充值到账后，已消耗的额度无法退回。未使用余额如需退款，请联系客服并提供订单号。',
    delayedPayment: '如果支付失败或长时间未到账，请先刷新订单状态。仍未到账时，请联系客服并提供订单号。',
  },

  /**
   * 充值档位。payCny 为支付宝支付金额（人民币），creditUsd 为到账金额（账户美元余额）。
   * 赠送金额 = creditUsd - payCny；为 0 时不展示赠送标签。
   */
  rechargeTiers: [
    { payCny: 50, creditUsd: 50 },
    { payCny: 100, creditUsd: 100 },
    { payCny: 200, creditUsd: 220 },
    { payCny: 500, creditUsd: 560 },
    { payCny: 1000, creditUsd: 1150 },
    { payCny: 2000, creditUsd: 2360 },
    { payCny: 5000, creditUsd: 6000 },
  ],
  rechargeCustomMin: 1,
  rechargeCustomMax: 5000,
  rechargeFeeAmount: 0,

  /** 当前仅开放支付宝 */
  paymentMethods: [
    {
      id: 'alipay',
      name: '支付宝',
      description: '使用支付宝完成充值',
    },
  ],

  /**
   * 支付宝支付网关。
   * gatewayUrl 留空时，演示预览或网关尚未接入前会创建模拟订单。
   * 接入后可填写完整地址，或填写相对路径并配合 createOrderPath。
   */
  alipay: {
    gatewayUrl: '',
    createOrderPath: '/api/user/pay',
    paymentMethod: 'alipay',
  },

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
