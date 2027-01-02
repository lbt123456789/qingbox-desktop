use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::time::Duration;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpRequest {
    pub method: String,
    pub url: String,
    pub headers: Option<HashMap<String, String>>,
    pub body: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpResponse {
    pub status: u16,
    pub ok: bool,
    pub body: String,
}

pub async fn send(req: HttpRequest) -> Result<HttpResponse, String> {
    let url = req.url.trim();
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Err("仅支持 http/https 请求".into());
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .cookie_store(true)
        .danger_accept_invalid_certs(false)
        .build()
        .map_err(|e| format!("无法创建网络客户端：{e}"))?;

    let method = req.method.to_uppercase();
    let mut builder = match method.as_str() {
        "GET" => client.get(url),
        "POST" => client.post(url),
        "PUT" => client.put(url),
        "DELETE" => client.delete(url),
        other => return Err(format!("不支持的请求方法：{other}")),
    };

    if let Some(headers) = req.headers {
        for (key, value) in headers {
            builder = builder.header(key, value);
        }
    }
    if let Some(body) = req.body {
        builder = builder.header("Content-Type", "application/json").body(body);
    }

    let response = builder
        .send()
        .await
        .map_err(|e| format!("请求失败：{e}"))?;
    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|e| format!("读取响应失败：{e}"))?;

    Ok(HttpResponse {
        status: status.as_u16(),
        ok: status.is_success(),
        body,
    })
}

pub fn models_endpoint(base_url: &str) -> Result<String, String> {
    let trimmed = base_url.trim().trim_end_matches('/');
    if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return Err("接口地址需以 http:// 或 https:// 开头".into());
    }
    if trimmed.ends_with("/v1") {
        Ok(format!("{trimmed}/models"))
    } else {
        Ok(format!("{trimmed}/v1/models"))
    }
}

pub async fn fetch_available_models(base_url: &str, api_key: &str) -> Result<Vec<String>, String> {
    let key = api_key.trim();
    if key.is_empty() {
        return Err("尚未获取到可用的 API Key，请先同步令牌或填写密钥。".into());
    }
    let url = models_endpoint(base_url)?;
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .danger_accept_invalid_certs(false)
        .build()
        .map_err(|e| format!("无法创建网络客户端：{e}"))?;

    let response = client
        .get(&url)
        .header("Authorization", format!("Bearer {key}"))
        .send()
        .await
        .map_err(|_| "暂时无法获取可用模型，请检查网络或接口地址后重试。".to_string())?;

    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|_| "读取模型列表失败，请稍后重试。".to_string())?;

    if !status.is_success() {
        return Err(format!(
            "获取可用模型失败（HTTP {}）。可改用自定义模型后继续保存。",
            status.as_u16()
        ));
    }

    let parsed: serde_json::Value = serde_json::from_str(&body)
        .map_err(|_| "模型列表返回了无法识别的内容。可改用自定义模型后继续保存。".to_string())?;
    let mut ids = extract_model_ids(&parsed);
    ids.sort_by(|left, right| model_rank(left).cmp(&model_rank(right)).then(left.cmp(right)));
    ids.dedup();
    if ids.is_empty() {
        return Err("当前接口没有返回可用模型。可改用自定义模型后继续保存。".into());
    }
    Ok(ids)
}

fn extract_model_ids(value: &serde_json::Value) -> Vec<String> {
    let items = if let Some(array) = value.get("data").and_then(|item| item.as_array()) {
        array
    } else if let Some(array) = value.as_array() {
        array
    } else {
        return Vec::new();
    };
    let mut ids = Vec::new();
    for item in items {
        let id = item
            .get("id")
            .and_then(|field| field.as_str())
            .or_else(|| item.as_str())
            .unwrap_or("")
            .trim();
        if !id.is_empty() && !ids.iter().any(|existing| existing == id) {
            ids.push(id.to_string());
        }
    }
    ids
}

fn model_rank(id: &str) -> u8 {
    let lower = id.to_ascii_lowercase();
    if lower.contains("codex") {
        0
    } else if lower.starts_with("gpt-") || lower.contains("gpt") {
        1
    } else {
        2
    }
}

pub async fn ping(url: &str) -> Result<HttpResponse, String> {
    send(HttpRequest {
        method: "GET".into(),
        url: url.to_string(),
        headers: None,
        body: None,
    })
    .await
}

#[derive(Debug, Serialize)]
pub struct RouteLatency {
    pub ok: bool,
    pub latency_ms: Option<u64>,
}

pub async fn probe_route_latency(url: &str) -> RouteLatency {
    let base = url.trim().trim_end_matches('/');
    if !(base.starts_with("http://") || base.starts_with("https://")) {
        return RouteLatency {
            ok: false,
            latency_ms: None,
        };
    }

    let client = match reqwest::Client::builder()
        .timeout(Duration::from_secs(3))
        .build()
    {
        Ok(client) => client,
        Err(_) => {
            return RouteLatency {
                ok: false,
                latency_ms: None,
            }
        }
    };

    let started = std::time::Instant::now();
    match client.get(format!("{base}/api/status")).send().await {
        Ok(response) => RouteLatency {
            ok: response.status().is_success(),
            latency_ms: Some(started.elapsed().as_millis() as u64),
        },
        Err(_) => RouteLatency {
            ok: false,
            latency_ms: None,
        },
    }
}
