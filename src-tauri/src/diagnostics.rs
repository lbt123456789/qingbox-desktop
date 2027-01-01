use serde::Serialize;

use crate::detect::detect_all;
use crate::http_client;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticItem {
    pub id: String,
    pub title: String,
    pub status: String,
    pub summary: String,
    pub detail: String,
    pub action_label: Option<String>,
    pub action_command: Option<String>,
    pub action_kind: Option<String>,
}

pub async fn run(server_url: &str, quota: Option<i64>) -> Vec<DiagnosticItem> {
    let mut items = Vec::new();
    items.push(check_network().await);
    items.push(check_backend(server_url).await);
    items.push(check_node());
    items.push(check_tools());
    items.push(check_quota(quota));
    items
}

async fn check_network() -> DiagnosticItem {
    match http_client::ping("https://www.baidu.com").await {
        Ok(resp) if resp.ok || resp.status < 500 => DiagnosticItem {
            id: "network".into(),
            title: "本机网络连通性".into(),
            status: "green".into(),
            summary: "网络连接正常".into(),
            detail: "本机可以访问公共网络，后续安装与账号同步可以继续。".into(),
            action_label: None,
            action_command: None,
            action_kind: None,
        },
        Ok(resp) => DiagnosticItem {
            id: "network".into(),
            title: "本机网络连通性".into(),
            status: "yellow".into(),
            summary: "网络可用，但公共站点响应异常".into(),
            detail: format!("探测返回状态码 {}。请检查代理或防火墙设置。", resp.status),
            action_label: Some("复制排查命令".into()),
            action_command: Some("ping www.baidu.com".into()),
            action_kind: Some("copy".into()),
        },
        Err(err) => DiagnosticItem {
            id: "network".into(),
            title: "本机网络连通性".into(),
            status: "red".into(),
            summary: "当前无法访问公共网络".into(),
            detail: format!("{err}。请检查网线、Wi-Fi 或系统代理后再试。"),
            action_label: Some("复制排查命令".into()),
            action_command: Some("ping www.baidu.com".into()),
            action_kind: Some("copy".into()),
        },
    }
}

async fn check_backend(server_url: &str) -> DiagnosticItem {
    let base = server_url.trim().trim_end_matches('/');
    let url = format!("{base}/api/status");
    match http_client::ping(&url).await {
        Ok(resp) if resp.ok => DiagnosticItem {
            id: "backend".into(),
            title: "QingBox 后端服务连通性".into(),
            status: "green".into(),
            summary: "后端服务连接正常".into(),
            detail: format!("已成功访问 {url}。"),
            action_label: None,
            action_command: None,
            action_kind: None,
        },
        Ok(resp) => DiagnosticItem {
            id: "backend".into(),
            title: "QingBox 后端服务连通性".into(),
            status: "yellow".into(),
            summary: "后端有响应，但状态不是成功".into(),
            detail: format!("{url} 返回状态码 {}。请确认服务已启动且地址填写正确。", resp.status),
            action_label: Some("复制服务地址".into()),
            action_command: Some(url),
            action_kind: Some("copy".into()),
        },
        Err(err) => DiagnosticItem {
            id: "backend".into(),
            title: "QingBox 后端服务连通性".into(),
            status: "red".into(),
            summary: "无法连接到 QingBox 后端".into(),
            detail: format!("{err}。请确认本地 qingbox-api 已启动，或检查服务器地址。"),
            action_label: Some("复制服务地址".into()),
            action_command: Some(url),
            action_kind: Some("copy".into()),
        },
    }
}

fn check_node() -> DiagnosticItem {
    let detected = detect_all();
    if detected.node_installed && detected.npm_installed {
        DiagnosticItem {
            id: "node".into(),
            title: "Node.js / npm 环境检测".into(),
            status: "green".into(),
            summary: "Node.js 与 npm 已就绪".into(),
            detail: format!(
                "Node.js {}，npm {}。",
                detected.node_version.unwrap_or_else(|| "已安装".into()),
                detected.npm_version.unwrap_or_else(|| "已安装".into())
            ),
            action_label: None,
            action_command: None,
            action_kind: None,
        }
    } else if detected.node_installed {
        DiagnosticItem {
            id: "node".into(),
            title: "Node.js / npm 环境检测".into(),
            status: "yellow".into(),
            summary: "已安装 Node.js，但未检测到 npm".into(),
            detail: "请重新安装官方 Node.js LTS，安装完成后重新打开 QingBox。".into(),
            action_label: Some("复制安装说明".into()),
            action_command: Some("https://nodejs.org/zh-cn".into()),
            action_kind: Some("copy".into()),
        }
    } else {
        DiagnosticItem {
            id: "node".into(),
            title: "Node.js / npm 环境检测".into(),
            status: "red".into(),
            summary: "未检测到 Node.js".into(),
            detail: "DeepSeek Harness 与部分官方安装方式需要 Node.js。请先安装官方 LTS 版本。".into(),
            action_label: Some("复制官网地址".into()),
            action_command: Some("https://nodejs.org/zh-cn".into()),
            action_kind: Some("copy".into()),
        }
    }
}

fn check_tools() -> DiagnosticItem {
    let detected = detect_all();
    let codex_ok = detected.codex_cli_installed || detected.codex_desktop_installed;
    let dsh_ok = detected.dsh_installed || detected.dsh_desktop_installed;
    let configured = detected.codex_configured || detected.dsh_configured;

    if codex_ok && dsh_ok && configured {
        DiagnosticItem {
            id: "tools".into(),
            title: "Codex 与 DeepSeek Harness 安装及配置".into(),
            status: "green".into(),
            summary: "工具已安装，并检测到接入配置".into(),
            detail: tool_detail(&detected),
            action_label: None,
            action_command: None,
            action_kind: None,
        }
    } else if codex_ok || dsh_ok {
        DiagnosticItem {
            id: "tools".into(),
            title: "Codex 与 DeepSeek Harness 安装及配置".into(),
            status: "yellow".into(),
            summary: "部分工具尚未安装或尚未接入".into(),
            detail: tool_detail(&detected),
            action_label: Some("前往工具中心".into()),
            action_command: None,
            action_kind: Some("tools".into()),
        }
    } else {
        DiagnosticItem {
            id: "tools".into(),
            title: "Codex 与 DeepSeek Harness 安装及配置".into(),
            status: "red".into(),
            summary: "尚未检测到官方工具".into(),
            detail: "请先在工具中心安装 Codex 或 DeepSeek Harness，再执行一键接入。".into(),
            action_label: Some("前往工具中心".into()),
            action_command: None,
            action_kind: Some("tools".into()),
        }
    }
}

fn tool_detail(detected: &crate::detect::ToolDetection) -> String {
    format!(
        "Codex CLI：{}；Codex 桌面版：{}；Codex 配置：{}。DeepSeek Harness：{}；桌面版：{}；配置：{}。",
        yes_no(detected.codex_cli_installed),
        yes_no(detected.codex_desktop_installed),
        yes_no(detected.codex_configured),
        yes_no(detected.dsh_installed),
        yes_no(detected.dsh_desktop_installed),
        yes_no(detected.dsh_configured),
    )
}

fn check_quota(quota: Option<i64>) -> DiagnosticItem {
    match quota {
        Some(value) if value > 0 => DiagnosticItem {
            id: "quota".into(),
            title: "当前账号余额状态".into(),
            status: "green".into(),
            summary: "账号余额充足".into(),
            detail: format!("当前剩余额度为 {value}。可以正常发起工具调用。"),
            action_label: None,
            action_command: None,
            action_kind: None,
        },
        Some(_) => DiagnosticItem {
            id: "quota".into(),
            title: "当前账号余额状态".into(),
            status: "red".into(),
            summary: "账号余额不足".into(),
            detail: "请前往「账户与充值」使用兑换码充值，或联系晴幼获取兑换码。".into(),
            action_label: Some("前往账户与充值".into()),
            action_command: None,
            action_kind: Some("account".into()),
        },
        None => DiagnosticItem {
            id: "quota".into(),
            title: "当前账号余额状态".into(),
            status: "yellow".into(),
            summary: "尚未同步到账号余额".into(),
            detail: "请先登录 QingBox 账号，或在演示预览中查看示例余额。".into(),
            action_label: Some("前往账户与充值".into()),
            action_command: None,
            action_kind: Some("account".into()),
        },
    }
}

fn yes_no(value: bool) -> &'static str {
    if value {
        "已就绪"
    } else {
        "未检测到"
    }
}
