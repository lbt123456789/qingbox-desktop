import { isPreview } from './preview';
import { invokeCommand, isTauriRuntime } from './tauri';

export interface RuntimeStatus {
  id: string;
  label: string;
  installed: boolean;
  version: string | null;
  installCommand: string;
  downloadUrl: string;
}

export interface RuntimeGroup {
  id: 'node' | 'uv';
  label: string;
  ready: boolean;
  version: string | null;
  missing: RuntimeStatus[];
  installCommand: string;
  downloadUrl: string;
}

const NODE_DOWNLOAD = 'https://nodejs.org/zh-cn/download';
const UV_DOWNLOAD = 'https://docs.astral.sh/uv/getting-started/installation/';

export async function checkPluginRuntimes(): Promise<RuntimeStatus[]> {
  if (!isTauriRuntime()) return demoRuntimeStatus();
  try {
    return await invokeCommand<RuntimeStatus[]>('check_plugin_runtimes');
  } catch {
    return demoRuntimeStatus();
  }
}

export function groupRuntimeStatus(items: RuntimeStatus[]): RuntimeGroup[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const node = byId.get('node');
  const npx = byId.get('npx');
  const uv = byId.get('uv');
  const uvx = byId.get('uvx');
  const nodeMissing = [node, npx].filter((item): item is RuntimeStatus => Boolean(item && !item.installed));
  const uvMissing = [uv, uvx].filter((item): item is RuntimeStatus => Boolean(item && !item.installed));

  return [
    {
      id: 'node',
      label: 'Node.js / npx',
      ready: nodeMissing.length === 0 && Boolean(node?.installed && npx?.installed),
      version: node?.version ?? npx?.version ?? null,
      missing: nodeMissing,
      installCommand: node?.installCommand ?? npx?.installCommand ?? demoNodeInstallCommand(),
      downloadUrl: node?.downloadUrl ?? NODE_DOWNLOAD,
    },
    {
      id: 'uv',
      label: 'uv / uvx',
      ready: uvMissing.length === 0 && Boolean(uv?.installed),
      version: uv?.version ?? uvx?.version ?? null,
      missing: uvMissing,
      installCommand: uv?.installCommand ?? uvx?.installCommand ?? demoUvInstallCommand(),
      downloadUrl: uv?.downloadUrl ?? UV_DOWNLOAD,
    },
  ];
}

export function runtimeReady(items: RuntimeStatus[], required: 'npx' | 'uv' | 'none'): boolean {
  if (required === 'none') return true;
  const groups = groupRuntimeStatus(items);
  if (required === 'npx') return groups.find((group) => group.id === 'node')?.ready ?? false;
  return groups.find((group) => group.id === 'uv')?.ready ?? false;
}

function demoRuntimeStatus(): RuntimeStatus[] {
  const missing = isPreview('missingdeps');
  return [
    {
      id: 'node',
      label: 'Node.js',
      installed: !missing,
      version: missing ? null : 'v22.14.0',
      installCommand: demoNodeInstallCommand(),
      downloadUrl: NODE_DOWNLOAD,
    },
    {
      id: 'npx',
      label: 'npx',
      installed: !missing,
      version: missing ? null : '10.9.2',
      installCommand: demoNodeInstallCommand(),
      downloadUrl: NODE_DOWNLOAD,
    },
    {
      id: 'uv',
      label: 'uv',
      installed: !missing,
      version: missing ? null : 'uv 0.6.14',
      installCommand: demoUvInstallCommand(),
      downloadUrl: UV_DOWNLOAD,
    },
    {
      id: 'uvx',
      label: 'uvx',
      installed: !missing,
      version: missing ? null : 'uvx 0.6.14',
      installCommand: demoUvInstallCommand(),
      downloadUrl: UV_DOWNLOAD,
    },
  ];
}

function demoNodeInstallCommand(): string {
  const platform = navigator.platform.toLowerCase();
  if (platform.includes('win')) return 'winget install OpenJS.NodeJS.LTS';
  if (platform.includes('mac')) return 'brew install node';
  return 'curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs';
}

function demoUvInstallCommand(): string {
  const platform = navigator.platform.toLowerCase();
  if (platform.includes('win')) {
    return 'powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"';
  }
  return 'curl -LsSf https://astral.sh/uv/install.sh | sh';
}
