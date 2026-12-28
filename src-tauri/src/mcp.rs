//! MCP for assistants on this computer. `rooted.exe --mcp` speaks MCP over stdin and stdout, and
//! passes each message to the running app, so there is only ever one writer of the data.
use crate::{App, config::Config, tools};
use axum::{Router, body::Bytes, extract::State, http::{HeaderMap, StatusCode}, routing::post};
use serde_json::{Value, json};
use std::net::Ipv4Addr;

const PORT: u16 = 27271;

pub async fn serve(app: App) -> Result<(), String> {
    let listener = tokio::net::TcpListener::bind((Ipv4Addr::LOCALHOST, PORT))
        .await
        .map_err(|e| format!("Assistant access could not start on port {PORT}: {e}"))?;
    let router = Router::new().route("/mcp", post(handle)).with_state(app);
    tokio::spawn(async move { axum::serve(listener, router).await });
    Ok(())
}

async fn handle(State(app): State<App>, headers: HeaderMap, body: Bytes) -> Result<Vec<u8>, StatusCode> {
    let cfg = app.config.lock().unwrap().clone();
    let auth = headers.get("authorization").and_then(|v| v.to_str().ok());
    // A web page can reach localhost too. It cannot know the token.
    if !cfg.mcp_on || cfg.mcp_token.is_empty() || auth != Some(&format!("Bearer {}", cfg.mcp_token)) {
        return Err(StatusCode::UNAUTHORIZED);
    }
    let msg = serde_json::from_slice(&body).map_err(|_| StatusCode::BAD_REQUEST)?;
    Ok(answer(&app, &msg).map(|v| v.to_string().into_bytes()).unwrap_or_default())
}

/// Notifications get no answer.
fn answer(app: &App, msg: &Value) -> Option<Value> {
    let id = msg.get("id")?;
    let result = match msg["method"].as_str().unwrap_or_default() {
        "initialize" => json!({
            "protocolVersion": msg["params"]["protocolVersion"].as_str().unwrap_or("2025-06-18"),
            "capabilities": {"tools": {}},
            "serverInfo": {"name": "rooted", "version": env!("CARGO_PKG_VERSION")},
            "instructions": "Rooted is the person's daily planner. Call get_day before changing a day."
        }),
        "ping" => json!({}),
        "tools/list" => json!({"tools": tools::list()}),
        "tools/call" => {
            let out = tools::run(app, msg["params"]["name"].as_str().unwrap_or_default(), &msg["params"]["arguments"]);
            let (text, bad) = match out {
                Ok(v) => {
                    if let Some(s) = v.get("screen") { app.on_screen(s) }
                    (v.to_string(), false)
                }
                Err(e) => (e, true),
            };
            json!({"content": [{"type": "text", "text": text}], "isError": bad})
        }
        m => return Some(json!({"jsonrpc": "2.0", "id": id, "error": {"code": -32601, "message": format!("Unknown method {m}")}})),
    };
    Some(json!({"jsonrpc": "2.0", "id": id, "result": result}))
}

/// The `--mcp` process.
#[cfg(desktop)]
pub fn bridge(config: std::path::PathBuf) {
    use std::io::{BufRead, Write};
    let rt = tokio::runtime::Runtime::new().unwrap();
    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let send = |line: String| {
        let token = Config::load(&config).mcp_token;
        rt.block_on(async {
            let r = http.post(format!("http://127.0.0.1:{PORT}/mcp")).bearer_auth(token).body(line).send().await;
            match r {
                Ok(r) if r.status().is_success() => r.text().await.map_err(|e| e.to_string()),
                Ok(_) => Err("Turn on assistant access in Rooted: Settings, then AI assistants.".into()),
                Err(_) => Err("Rooted is not running. Open it and try again.".to_string()),
            }
        })
    };
    for line in std::io::stdin().lock().lines().map_while(Result::ok).filter(|l| !l.trim().is_empty()) {
        let id = serde_json::from_str::<Value>(&line).ok().and_then(|v| v.get("id").cloned());
        let out = send(line).unwrap_or_else(|e| match id {
            Some(id) => json!({"jsonrpc": "2.0", "id": id, "error": {"code": -32000, "message": e}}).to_string(),
            None => String::new(),
        });
        if !out.is_empty() {
            println!("{out}");
            let _ = std::io::stdout().flush();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn speaks_the_protocol() {
        let app = App::test();
        let ask = |m: &str, p: Value| answer(&app, &json!({"jsonrpc": "2.0", "id": 7, "method": m, "params": p}));
        assert_eq!(ask("initialize", json!({"protocolVersion": "2025-03-26"})).unwrap()["result"]["protocolVersion"], "2025-03-26");
        assert!(ask("tools/list", json!({})).unwrap()["result"]["tools"].as_array().unwrap().len() > 10);
        let r = ask("tools/call", json!({"name": "add_task", "arguments": {"title": "Call Dad"}})).unwrap();
        assert_eq!((&r["id"], &r["result"]["isError"]), (&json!(7), &json!(false)));
        assert_eq!(ask("tools/call", json!({"name": "nope"})).unwrap()["result"]["isError"], true);
        assert_eq!(ask("other", json!({})).unwrap()["error"]["code"], -32601);
        assert!(answer(&app, &json!({"jsonrpc": "2.0", "method": "notifications/initialized"})).is_none());
    }
}
