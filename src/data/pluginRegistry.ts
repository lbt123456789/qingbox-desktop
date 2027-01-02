export type PluginTool = 'codex' | 'deepseek-harness';
export type PluginFilter = 'all' | 'enabled' | 'system' | 'office';
export type PluginRuntime = 'npx' | 'uv' | 'none';

export interface PluginEnvField {
  key: string;
  label: string;
  placeholder: string;
  secret?: boolean;
  asArg?: boolean;
}

export interface PluginConfigField {
  key: string;
  label: string;
  placeholder: string;
  helper?: string;
  secret?: boolean;
  required?: boolean;
  input?: 'text' | 'password' | 'url';
}

export interface CapabilityPlugin {
  id: string;
  name: string;
  category: string;
  filterGroup: 'system' | 'office';
  benefit: string;
  summary: string;
  purpose: string;
  environment: string;
  permissions: string[];
  capabilities: string[];
  examples: [string, string];
  tools: PluginTool[];
  command: string;
  args: string[];
  requiredRuntime: PluginRuntime;
  envFields?: PluginEnvField[];
  configFields?: PluginConfigField[];
}

export const PLUGIN_FILTERS: { id: PluginFilter; label: string }[] = [
  { id: 'all', label: '全部插件' },
  { id: 'enabled', label: '已开启' },
  { id: 'system', label: '系统与网页' },
  { id: 'office', label: '办公与协作' },
];

export const CAPABILITY_PLUGINS: CapabilityPlugin[] = [
  {
    id: 'desktop-control',
    name: '桌面操控助手',
    category: '系统操控',
    filterGroup: 'system',
    benefit: '让 Codex 整理桌面文件，并协助完成本机上的重复操作。',
    purpose: '让已连接的工具查看并整理本机文件，协助完成重复的桌面操作。',
    environment: '需要本机已安装 Node.js / npx。',
    permissions: ['读取和整理你指定的本机文件夹', '在你确认后执行本机命令'],
    summary: '基于 Desktop Commander MCP，让 Codex 查看并整理本机文件、执行桌面相关操作，减少来回切换窗口。',
    capabilities: [
      '列出、移动和整理指定文件夹中的文件',
      '读取常见文档，协助改文件名和归档',
      '在你确认后执行本机命令并返回结果',
    ],
    examples: ['帮我把桌面上的发票 PDF 按月份放进对应文件夹', '看看下载文件夹里有哪些超过 100MB 的文件'],
    tools: ['codex', 'deepseek-harness'],
    command: 'npx',
    args: ['-y', '@wonderwhy-er/desktop-commander@latest'],
    requiredRuntime: 'npx',
  },
  {
    id: 'browser-playwright',
    name: '浏览器自动操作',
    category: '网页自动化',
    filterGroup: 'system',
    benefit: '自动打开网页、抓取公开资料、填表并截取长图。',
    purpose: '让已连接的工具操作浏览器，完成公开网页上的重复步骤。',
    environment: '需要本机已安装 Node.js / npx。',
    permissions: ['打开网页并读取页面上的公开信息', '按你的说明填写表单、点击按钮并截图'],
    summary: '基于 Playwright MCP，让 Codex 操作浏览器完成公开网页上的重复步骤。',
    capabilities: [
      '打开指定网页并读取页面上的公开信息',
      '按你的说明填写表单、点击按钮',
      '截取页面或整页长图，方便留档',
    ],
    examples: ['打开这个商品页，把标题、价格和评价数整理成表', '帮我截一张这个帮助中心页面的长图'],
    tools: ['codex', 'deepseek-harness'],
    command: 'npx',
    args: ['-y', '@playwright/mcp@latest'],
    requiredRuntime: 'npx',
  },
  {
    id: 'web-search',
    name: '实时联网搜索',
    category: '联网检索',
    filterGroup: 'system',
    benefit: '查询最新价格、行业动态和竞品公开资料。',
    purpose: '让已连接的工具检索公开网页上的新信息。',
    environment: '需要 Node.js / npx，以及你自己申请的搜索 API Key。',
    permissions: ['使用你填写的搜索 API Key 访问 Tavily 或 Brave 搜索服务', '把密钥写入本机 Codex 配置'],
    summary: '填写搜索 API Key 后，让 Codex 检索公开网页上的新信息。密钥只写入本机 Codex 配置。',
    capabilities: [
      '搜索公开网页并返回标题、摘要和链接',
      '对比多个来源里的价格或发布时间',
      '把检索结果整理成可继续追问的清单',
    ],
    examples: ['查一下这款耳机今天的公开售价区间', '搜最近一周关于跨境物流时效的公开报道'],
    tools: ['codex', 'deepseek-harness'],
    command: 'npx',
    args: ['-y', 'tavily-mcp@latest'],
    requiredRuntime: 'npx',
    configFields: [
      {
        key: 'TAVILY_API_KEY',
        label: '搜索 API Key（Tavily / Brave）',
        placeholder: '粘贴你在 Tavily 或 Brave 申请到的密钥',
        helper: '还没有密钥时，可先到 tavily.com 或 brave.com/search/api 免费申请。密钥只保存在这台电脑上。',
        secret: true,
        required: true,
        input: 'password',
      },
    ],
  },
  {
    id: 'office-files',
    name: '本地文档与表格专家',
    category: '办公提效',
    filterGroup: 'office',
    benefit: '读写你指定文件夹里的表格、文档和 Markdown。',
    purpose: '让已连接的工具读取和汇总你指定文件夹里的本地资料。',
    environment: '需要本机已安装 Node.js / npx，并指定允许访问的文件夹。',
    permissions: ['只访问你指定的本机文件夹', '读取文档并把汇总结果写回该文件夹'],
    summary: '基于官方 Filesystem MCP，只允许访问你指定的文件夹，适合批量查看和汇总本地资料。',
    capabilities: [
      '读取指定文件夹中的 Markdown、文本和导出表格',
      '按文件名或内容查找资料',
      '把汇总结果写回你允许的文件夹',
    ],
    examples: ['读取这个文件夹里的销售表，汇总每个店铺的本月金额', '找出文件夹里所有提到延期交付的文档'],
    tools: ['codex', 'deepseek-harness'],
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-filesystem'],
    requiredRuntime: 'npx',
    envFields: [
      {
        key: 'ALLOWED_DIR',
        label: '允许访问的文件夹',
        placeholder: '例如 /Users/你的名字/Documents/QingBox',
        asArg: true,
      },
    ],
  },
  {
    id: 'context7-docs',
    name: '最新技术文档库',
    category: '开发提效',
    filterGroup: 'office',
    benefit: '写代码和配环境时，优先查阅最新官方文档。',
    purpose: '让已连接的工具查阅当前公开的官方技术文档。',
    environment: '需要本机已安装 Node.js / npx。',
    permissions: ['访问公开的官方文档服务', '读取文档内容并整理成步骤'],
    summary: '基于 Context7 MCP，让 Codex 拉取当前官方文档，减少过时参数和旧写法。',
    capabilities: [
      '按库名查找最新官方文档',
      '核对函数参数、配置项和版本差异',
      '把查到的写法整理成可直接使用的步骤',
    ],
    examples: ['查一下当前版本的 Next.js 如何配置环境变量', '对照官方文档，看看这个接口现在的必填参数'],
    tools: ['codex', 'deepseek-harness'],
    command: 'npx',
    args: ['-y', '@upstash/context7-mcp'],
    requiredRuntime: 'npx',
  },
  {
    id: 'im-connector',
    name: '飞书 / 企微协作连接',
    category: '团队协作',
    filterGroup: 'office',
    benefit: '把整理好的日报、周报和任务结果发给团队。',
    purpose: '把整理结果发送到你配置的飞书或企业微信群。',
    environment: '需要 Node.js / npx，以及飞书或企业微信群机器人的 Webhook 地址。',
    permissions: ['向你填写的群机器人地址发送消息', '把地址和签名密钥写入本机 Codex 配置'],
    summary: '填写飞书或企业微信群机器人的 Webhook 地址后，可把整理结果推送到对应群聊。地址只写入本机 Codex 配置。',
    capabilities: [
      '把日报、周报草稿发到已配置的群机器人',
      '支持飞书和企业微信的自定义机器人地址',
      '地址和签名密钥只写入本机，不会上传到 QingBox',
    ],
    examples: ['把这份周报摘要发到项目群', '把今天的待办整理结果发到企业微信群'],
    tools: ['codex'],
    command: 'npx',
    args: ['-y', 'codebell'],
    requiredRuntime: 'npx',
    configFields: [
      {
        key: 'WEBHOOK_URL',
        label: '飞书 / 企微机器人 Webhook 地址',
        placeholder: 'https://open.feishu.cn/open-apis/bot/v2/hook/...',
        helper: '在飞书或企业微信群设置里添加自定义机器人，复制完整的 Webhook 地址即可。',
        required: true,
        input: 'url',
      },
      {
        key: 'BOT_SIGN_SECRET',
        label: '签名密钥（可选）',
        placeholder: '如果机器人开启了签名校验，再填写这一项',
        helper: '没有开启签名校验时可以留空。',
        secret: true,
        required: false,
        input: 'password',
      },
    ],
  },
];

export function pluginLaunchFields(plugin: CapabilityPlugin): Array<PluginEnvField | PluginConfigField> {
  return [...(plugin.envFields ?? []), ...(plugin.configFields ?? [])];
}

export function requiredConfigFields(plugin: CapabilityPlugin): PluginConfigField[] {
  return (plugin.configFields ?? []).filter((field) => field.required !== false);
}

export function isPluginConfigured(plugin: CapabilityPlugin, env: Record<string, string> = {}): boolean {
  const required = requiredConfigFields(plugin);
  const requiredEnv = plugin.envFields ?? [];
  return (
    required.every((field) => Boolean(env[field.key]?.trim())) &&
    requiredEnv.every((field) => Boolean(env[field.key]?.trim()))
  );
}

export function resolvePluginCommand(plugin: CapabilityPlugin, env: Record<string, string> = {}): {
  command: string;
  args: string[];
} {
  if (plugin.id === 'web-search' && looksLikeBraveKey(env.TAVILY_API_KEY)) {
    return { command: 'npx', args: ['-y', '@modelcontextprotocol/server-brave-search'] };
  }
  return { command: plugin.command, args: [...plugin.args] };
}

export function pluginToml(plugin: CapabilityPlugin, env: Record<string, string> = {}): string {
  const launch = resolvePluginCommand(plugin, env);
  const args = [...launch.args];
  const envLines: string[] = [];
  for (const field of pluginLaunchFields(plugin)) {
    const value = env[field.key]?.trim();
    if (!value) continue;
    if ('asArg' in field && field.asArg) args.push(value);
    else envLines.push(`${field.key} = "${value.replace(/"/g, '\\"')}"`);
  }
  for (const [key, value] of Object.entries(mappedPluginEnv(plugin, env))) {
    if (!envLines.some((line) => line.startsWith(`${key} = `))) {
      envLines.push(`${key} = "${value.replace(/"/g, '\\"')}"`);
    }
  }
  const lines = [
    `[mcp_servers.${plugin.id}]`,
    `command = "${launch.command}"`,
    `args = [${args.map((item) => `"${item.replace(/"/g, '\\"')}"`).join(', ')}]`,
    'startup_timeout_sec = 60',
  ];
  if (envLines.length > 0) {
    lines.push('', `[mcp_servers.${plugin.id}.env]`, ...envLines);
  }
  return lines.join('\n');
}

export function mappedPluginEnv(plugin: CapabilityPlugin, env: Record<string, string>): Record<string, string> {
  const mapped: Record<string, string> = {};
  if (plugin.id === 'web-search') {
    const key = env.TAVILY_API_KEY?.trim();
    if (key && looksLikeBraveKey(key)) mapped.BRAVE_API_KEY = key;
  }
  if (plugin.id === 'im-connector') {
    const url = env.WEBHOOK_URL?.trim();
    if (url) {
      if (isFeishuWebhook(url)) mapped.FEISHU_WEBHOOK_URL = url;
      else if (isWecomWebhook(url)) mapped.WECHAT_WEBHOOK_URL = url;
      else {
        mapped.FEISHU_WEBHOOK_URL = url;
        mapped.WECHAT_WEBHOOK_URL = url;
      }
    }
    const secret = env.BOT_SIGN_SECRET?.trim();
    if (secret) mapped.FEISHU_BOT_SECRET = secret;
  }
  return mapped;
}

function looksLikeBraveKey(value?: string): boolean {
  const key = value?.trim() ?? '';
  return /^BSA/i.test(key);
}

function isFeishuWebhook(url: string): boolean {
  return /feishu\.cn|larksuite\.com|larkoffice\.com/i.test(url);
}

function isWecomWebhook(url: string): boolean {
  return /weixin\.qq\.com|wecom/i.test(url);
}
