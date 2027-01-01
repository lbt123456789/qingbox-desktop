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
