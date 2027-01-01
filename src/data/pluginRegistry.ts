export type PluginTool = 'codex' | 'deepseek-harness';
export type PluginFilter = 'all' | 'enabled' | 'system' | 'office';
export type PluginBadge = '热门' | '推荐';

export interface PluginEnvField {
  key: string;
  label: string;
  placeholder: string;
  secret?: boolean;
  asArg?: boolean;
}

export interface CapabilityPlugin {
  id: string;
  name: string;
  category: string;
  filterGroup: 'system' | 'office';
  badge?: PluginBadge;
  benefit: string;
  summary: string;
  capabilities: string[];
  examples: [string, string];
  tools: PluginTool[];
  command: string;
  args: string[];
  envFields?: PluginEnvField[];
  recommended?: boolean;
}

export const PLUGIN_FILTERS: { id: PluginFilter; label: string }[] = [
  { id: 'all', label: '全部插件' },
  { id: 'enabled', label: '已开启' },
  { id: 'system', label: '系统与网页' },
  { id: 'office', label: '办公与协作' },
];

export const RECOMMENDED_PLUGIN_IDS = ['desktop-control', 'browser-playwright', 'web-search'];

export const CAPABILITY_PLUGINS: CapabilityPlugin[] = [
  {
    id: 'desktop-control',
    name: '桌面操控助手',
    category: '系统操控',
    filterGroup: 'system',
    badge: '热门',
    benefit: '让 Codex 整理桌面文件，并协助完成本机上的重复操作。',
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
    recommended: true,
  },
  {
    id: 'browser-playwright',
    name: '浏览器自动操作',
    category: '网页自动化',
    filterGroup: 'system',
    badge: '热门',
    benefit: '自动打开网页、抓取公开资料、填表并截取长图。',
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
    recommended: true,
  },
  {
    id: 'web-search',
    name: '实时联网搜索',
    category: '联网检索',
    filterGroup: 'system',
    badge: '推荐',
    benefit: '查询最新价格、行业动态和竞品公开资料。',
    summary: '基于 DuckDuckGo 搜索 MCP，无需额外搜索密钥，即可让 Codex 检索公开网页上的新信息。',
    capabilities: [
      '搜索公开网页并返回标题、摘要和链接',
      '对比多个来源里的价格或发布时间',
      '把检索结果整理成可继续追问的清单',
    ],
    examples: ['查一下这款耳机今天的公开售价区间', '搜最近一周关于跨境物流时效的公开报道'],
    tools: ['codex', 'deepseek-harness'],
    command: 'npx',
    args: ['-y', 'duckduckgo-websearch'],
    recommended: true,
  },
  {
    id: 'office-files',
    name: '本地文档与表格专家',
    category: '办公提效',
    filterGroup: 'office',
    badge: '推荐',
    benefit: '读写你指定文件夹里的表格、文档和 Markdown。',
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
  },
  {
    id: 'im-connector',
    name: '飞书 / 企微协作连接',
    category: '团队协作',
    filterGroup: 'office',
    benefit: '把整理好的日报、周报和任务结果发给团队。',
    summary: '基于飞书官方 MCP。填写应用凭证后，可把整理结果推送到飞书。企业微信需使用对应企业已开通的应用。',
    capabilities: [
      '在授权范围内读取和发送飞书消息',
      '把日报、周报草稿发给指定会话',
      '凭证只写入本机 Codex 配置，不会上传到 QingBox',
    ],
    examples: ['把这份周报摘要发到项目群', '查看我今天飞书里未读的任务提醒'],
    tools: ['codex'],
    command: 'npx',
    args: ['-y', '@larksuiteoapi/lark-mcp', 'mcp'],
    envFields: [
      { key: 'APP_ID', label: 'App ID', placeholder: 'cli_xxxx' },
      { key: 'APP_SECRET', label: 'App Secret', placeholder: '应用密钥', secret: true },
    ],
  },
];

export function pluginToml(plugin: CapabilityPlugin, env: Record<string, string> = {}): string {
  const args = [...plugin.args];
  const envLines: string[] = [];
  for (const field of plugin.envFields ?? []) {
    const value = env[field.key]?.trim();
    if (!value) continue;
    if (field.asArg) args.push(value);
    else envLines.push(`${field.key} = "${value.replace(/"/g, '\\"')}"`);
  }
  const lines = [
    `[mcp_servers.${plugin.id}]`,
    `command = "${plugin.command}"`,
    `args = [${args.map((item) => `"${item.replace(/"/g, '\\"')}"`).join(', ')}]`,
    'startup_timeout_sec = 60',
  ];
  if (envLines.length > 0) {
    lines.push('', `[mcp_servers.${plugin.id}.env]`, ...envLines);
  }
  return lines.join('\n');
}
