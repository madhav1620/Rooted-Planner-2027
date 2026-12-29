//! Phone and laptop talk directly over the local network. The laptop listens, the phone calls.
//! The pairing QR code carries a random key; every message is encrypted with it, so being able
//! to decrypt a message is also what proves the sender is paired.
use crate::{App, ai, config::Peer, store::Rec};
use axum::{Router, body::Bytes, extract::{DefaultBodyLimit, State}, http::StatusCode, routing::post};
use base64::{Engine, engine::general_purpose::{STANDARD as B64, URL_SAFE_NO_PAD as B64URL}};
use chacha20poly1305::{AeadCore, KeyInit, XChaCha20Poly1305, XNonce, aead::{Aead, OsRng, Payload}};
use futures_util::{StreamExt, stream};
use serde::{Deserialize, Serialize};
use std::{collections::HashMap, net::{IpAddr, Ipv4Addr, UdpSocket}, time::Duration};

/// Tests use their own, so they also run while Rooted is open.
pub const PORT: u16 = if cfg!(test) { 27279 } else { 27270 };
const CLOCK_SLACK_MS: i64 = 10 * 60 * 1000;

#[derive(Serialize, Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
enum Ask {
    Hello,
    Sync { store_id: String, since: u64, records: Vec<Rec> },
    GetAudio { name: String },
    PutAudio { name: String, b64: String },
    Chat { messages: Vec<ai::Msg> },
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Answer {
    Ok,
    Sync { store_id: String, seq: u64, records: Vec<Rec>, need: Vec<String> },
    Audio(Option<String>),
    Chat(ai::Reply),
    Error(String),
}

#[derive(Serialize, Deserialize)]
struct Stamped {
    at: i64,
    ask: Ask,
}

pub fn new_key() -> String {
    B64URL.encode(XChaCha20Poly1305::generate_key(&mut OsRng))
}

fn cipher(key: &str) -> Result<XChaCha20Poly1305, String> {
    let bytes = B64URL.decode(key).map_err(|_| "The pairing code is damaged")?;
    XChaCha20Poly1305::new_from_slice(&bytes).map_err(|_| "The pairing code is damaged".into())
}

fn seal(c: &XChaCha20Poly1305, aad: &[u8], msg: &impl Serialize) -> Result<Vec<u8>, String> {
    let nonce = XChaCha20Poly1305::generate_nonce(&mut OsRng);
    let msg = serde_json::to_vec(msg).map_err(|e| e.to_string())?;
    let body = c.encrypt(&nonce, Payload { msg: &msg, aad }).map_err(|_| "Could not encrypt")?;
    Ok([nonce.as_slice(), &body].concat())
}

fn open<T: for<'a> Deserialize<'a>>(c: &XChaCha20Poly1305, aad: &[u8], bytes: &[u8]) -> Option<T> {
    let (nonce, body) = bytes.split_at_checked(24)?;
    let msg = c.decrypt(XNonce::from_slice(nonce), Payload { msg: body, aad }).ok()?;
    serde_json::from_slice(&msg).ok()
}

/// An answer only opens against the request it answers.
fn answer_aad(request: &[u8]) -> Vec<u8> {
    [b"res", &request[..24]].concat()
}

// ---------- laptop side ----------

#[derive(Default)]
pub struct Seen(HashMap<[u8; 24], i64>);

pub async fn serve(app: App) -> Result<(), String> {
    let listener = tokio::net::TcpListener::bind((Ipv4Addr::UNSPECIFIED, PORT))
        .await
        .map_err(|e| format!("Phone sync could not start on port {PORT}: {e}"))?;
    let router = Router::new()
        .route("/", post(handle))
        .layer(DefaultBodyLimit::max(64 << 20))
        .with_state(app);
    tokio::spawn(async move { axum::serve(listener, router).await });
    Ok(())
}

async fn handle(State(app): State<App>, body: Bytes) -> Result<Vec<u8>, StatusCode> {
    let key = {
        let cfg = app.config.lock().unwrap();
        if !cfg.sync_on {
            return Err(StatusCode::NOT_FOUND);
        }
        cfg.sync_key.clone()
    };
    let c = cipher(&key).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let ask: Stamped = open(&c, b"req", &body).ok_or(StatusCode::UNAUTHORIZED)?;

    let now = chrono::Utc::now().timestamp_millis();
    let fresh = (now - ask.at).abs() < CLOCK_SLACK_MS;
    let first_time = {
        let mut seen = app.seen.lock().unwrap();
        seen.0.retain(|_, at| now - *at < 2 * CLOCK_SLACK_MS);
        seen.0.insert(body[..24].try_into().unwrap(), now).is_none()
    };
    let answer = if !fresh {
        Answer::Error("The clocks on your phone and laptop are more than 10 minutes apart. Set both to automatic time.".into())
    } else if !first_time {
        return Err(StatusCode::CONFLICT);
    } else {
        reply(&app, ask.ask).await.unwrap_or_else(Answer::Error)
    };
    seal(&c, &answer_aad(&body), &answer).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}

async fn reply(app: &App, ask: Ask) -> Result<Answer, String> {
    Ok(match ask {
        Ask::Hello => Answer::Ok,
        Ask::Sync { store_id, since, records } => {
            let (answer, changed) = {
                let mut s = app.store.lock().unwrap();
                let since = if store_id == s.store_id && since <= s.seq { since } else { 0 };
                let out = s.since(since); // before merging, so the phone's own edits are not echoed
                let changed = s.merge(records).map_err(|e| e.to_string())?;
                (Answer::Sync { store_id: s.store_id.clone(), seq: s.seq, records: out, need: s.missing_audio() }, changed)
            };
            app.changed(changed);
            answer
        }
        Ask::GetAudio { name } => {
            let path = app.store.lock().unwrap().audio_path(&name)?;
            Answer::Audio(std::fs::read(path).ok().map(|b| B64.encode(b)))
        }
        Ask::PutAudio { name, b64 } => {
            let bytes = B64.decode(b64).map_err(|e| e.to_string())?;
            app.store.lock().unwrap().save_audio(&name, &bytes)?;
            Answer::Ok
        }
        Ask::Chat { messages } => {
            let cfg = app.config.lock().unwrap().ai.clone();
            if cfg.provider == "laptop" {
                return Err("Choose an assistant on the laptop first.".into());
            }
            Answer::Chat(ai::chat(app, &cfg, messages).await?)
        }
    })
}

/// `rooted:1:<key>:<ip>,<ip>` for the QR code.
pub fn pairing_code(key: &str) -> String {
    format!("rooted:1:{key}:{}", local_ips().iter().map(|i| i.to_string()).collect::<Vec<_>>().join(","))
}

fn local_ips() -> Vec<IpAddr> {
    // Connecting a UDP socket sends nothing; it only asks which address the system would use.
    let ip = UdpSocket::bind("0.0.0.0:0").and_then(|s| s.connect("192.0.2.1:9").and_then(|_| s.local_addr()));
    ip.map(|a| vec![a.ip()]).unwrap_or_default()
}

// ---------- phone side ----------

async fn call_host(host: &str, key: &str, ask: Ask, wait: Duration) -> Result<Answer, String> {
    let c = cipher(key)?;
    let body = seal(&c, b"req", &Stamped { at: chrono::Utc::now().timestamp_millis(), ask })?;
    let aad = answer_aad(&body);
    let http = crate::http(wait)
        .no_proxy()
        .connect_timeout(Duration::from_millis(1500))
        .build()
        .map_err(|e| e.to_string())?;
    let res = http
        .post(format!("http://{host}:{PORT}/"))
        .body(body)
        .send()
        .await
        .map_err(|_| "Your laptop is not reachable. Check that Rooted is open there and both are on the same Wi-Fi.".to_string())?;
    if res.status() == reqwest::StatusCode::UNAUTHORIZED {
        return Err("The laptop has a new pairing code. Pair again.".into());
    }
    let bytes = res.error_for_status().map_err(|e| e.to_string())?.bytes().await.map_err(|e| e.to_string())?;
    match open(&c, &aad, &bytes).ok_or("The laptop sent an answer that could not be read")? {
        Answer::Error(e) => Err(e),
        a => Ok(a),
    }
}

/// Routers hand out new addresses. If the last one fails, look for the laptop nearby.
async fn find_host(peer: &Peer) -> Option<String> {
    let last: Ipv4Addr = peer.hosts.first()?.parse().ok()?;
    let mine = local_ips().into_iter().find_map(|i| match i { IpAddr::V4(v) => Some(v), _ => None })?;
    if last.octets()[..3] != mine.octets()[..3] {
        return None; // on another network, so do not probe strangers
    }
    let [a, b, c, _] = mine.octets();
    let key = peer.key.clone();
    let mut hits = stream::iter((1..255).map(|d| format!("{a}.{b}.{c}.{d}")))
        .map(|h| {
            let key = key.clone();
            async move { call_host(&h, &key, Ask::Hello, Duration::from_secs(2)).await.ok().map(|_| h) }
        })
        .buffer_unordered(64)
        .filter_map(|h| async { h })
        .boxed();
    hits.next().await
}

async fn call(app: &App, ask: Ask, wait: Duration) -> Result<Answer, String> {
    let peer = app.config.lock().unwrap().peer.clone().ok_or("Pair with your laptop first.")?;
    let host = peer.hosts.first().ok_or("Pair with your laptop first.")?;
    call_host(host, &peer.key, ask, wait).await
}

pub async fn pair(app: &App, code: &str) -> Result<(), String> {
    let parts: Vec<&str> = code.trim().split(':').collect();
    let ["rooted", "1", key, hosts] = parts[..] else {
        return Err("That is not a Rooted pairing code.".into());
    };
    cipher(key)?;
    let mut last = Err("The pairing code has no address. Connect the laptop to Wi-Fi and try again.".to_string());
    for h in hosts.split(',').filter(|h| h.parse::<IpAddr>().is_ok()) {
        last = call_host(h, key, Ask::Hello, Duration::from_secs(5)).await.map(|_| h.to_string());
        if last.is_ok() {
            break;
        }
    }
    let peer = Peer { hosts: vec![last?], key: key.into(), ..Default::default() };
    app.store.lock().unwrap().yield_profile().map_err(|e| format!("Could not save: {e}"))?;
    app.edit_config(|c| c.peer = Some(peer))
}

pub async fn sync_now(app: &App) -> Result<usize, String> {
    let _one_at_a_time = app.syncing.lock().await;
    let mut peer = app.config.lock().unwrap().peer.clone().ok_or("Pair with your laptop first.")?;
    if call(app, Ask::Hello, Duration::from_secs(5)).await.is_err() {
        if let Some(h) = find_host(&peer).await {
            peer.hosts = vec![h];
            let p = peer.clone();
            app.edit_config(|c| c.peer = Some(p))?;
        }
    }
    let mut total = 0;
    let need = loop {
        let (records, sent_to) = {
            let s = app.store.lock().unwrap();
            if peer.mine != s.store_id {
                // This device's own data was replaced, so exchange everything again.
                (peer.mine, peer.pushed, peer.since) = (s.store_id.clone(), 0, 0);
            }
            (s.since(peer.pushed), s.seq)
        };
        let ask = Ask::Sync { store_id: peer.store_id.clone(), since: peer.since, records };
        let Answer::Sync { store_id, seq, records, need } = call(app, ask, Duration::from_secs(60)).await? else {
            return Err("Unexpected answer from the laptop".into());
        };
        let new_laptop_store = store_id != peer.store_id;
        let changed = {
            let mut s = app.store.lock().unwrap();
            let untouched = s.seq == sent_to;
            let changed = s.merge(records).map_err(|e| e.to_string())?;
            peer.pushed = if new_laptop_store { 0 } else if untouched { s.seq } else { sent_to };
            changed
        };
        total += changed.len();
        app.changed(changed);
        peer.since = seq;
        peer.store_id = store_id;
        let p = peer.clone();
        app.edit_config(|c| c.peer = Some(p))?;
        if !new_laptop_store {
            break need;
        }
    };
    for name in need {
        let bytes = app.store.lock().unwrap().audio_path(&name).ok().and_then(|p| std::fs::read(p).ok());
        if let Some(b) = bytes {
            call(app, Ask::PutAudio { name, b64: B64.encode(b) }, Duration::from_secs(120)).await?;
        }
    }
    let missing = app.store.lock().unwrap().missing_audio();
    for name in missing {
        if let Answer::Audio(Some(b64)) = call(app, Ask::GetAudio { name: name.clone() }, Duration::from_secs(120)).await? {
            let bytes = B64.decode(b64).map_err(|e| e.to_string())?;
            app.store.lock().unwrap().save_audio(&name, &bytes)?;
        }
    }
    Ok(total)
}

pub async fn chat_on_laptop(app: &App, messages: Vec<ai::Msg>) -> Result<ai::Reply, String> {
    match call(app, Ask::Chat { messages }, Duration::from_secs(180)).await? {
        Answer::Chat(r) => Ok(r),
        _ => Err("Unexpected answer from the laptop".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[tokio::test]
    async fn two_devices_end_up_the_same() {
        let (laptop, phone) = (App::test(), App::test());
        let key = new_key();
        laptop.edit_config(|c| { c.sync_on = true; c.sync_key = key.clone() }).unwrap();
        serve(laptop.clone()).await.unwrap();

        laptop.store.lock().unwrap().add("task", json!({"title": "from laptop"})).unwrap();
        {
            let mut s = phone.store.lock().unwrap();
            s.save_audio("2027-01-01-a.webm", b"voice").unwrap();
            s.add("journal", json!({"audio": "2027-01-01-a.webm"})).unwrap();
        }
        // The phone was set up later and left blank. The laptop's profile has to win.
        for (app, name) in [(&laptop, "Sam"), (&phone, "")] {
            let me = Rec { id: "profile".into(), kind: "profile".into(), updated: 0, deleted: false, data: json!({"name": name}), seq: 0 };
            app.store.lock().unwrap().put(vec![me]).unwrap();
        }
        let wrong = format!("rooted:1:{}:127.0.0.1", new_key());
        assert!(pair(&phone, &wrong).await.unwrap_err().contains("Pair again"));
        pair(&phone, &format!("rooted:1:{key}:127.0.0.1")).await.unwrap();
        sync_now(&phone).await.unwrap();

        let same = || {
            let (l, p) = (laptop.store.lock().unwrap(), phone.store.lock().unwrap());
            let strip = |s: &crate::store::Store| {
                let mut v: Vec<_> = s.recs.values().map(|r| Rec { seq: 0, ..r.clone() }).collect();
                v.sort_by(|a, b| a.id.cmp(&b.id));
                v
            };
            assert_eq!(strip(&l), strip(&p));
            l.recs.len()
        };
        assert_eq!(same(), 3);
        assert_eq!(phone.store.lock().unwrap().recs["profile"].data["name"], "Sam");
        assert!(laptop.store.lock().unwrap().missing_audio().is_empty());
        assert_eq!(sync_now(&phone).await.unwrap(), 0, "a second sync has nothing to do");

        // Delete on one side, add on the other, both offline from each other.
        let gone = laptop.store.lock().unwrap().live("task").next().unwrap().clone();
        phone.store.lock().unwrap().put(vec![Rec { deleted: true, ..gone }]).unwrap();
        laptop.store.lock().unwrap().add("water", json!({"ml": 250})).unwrap();
        sync_now(&phone).await.unwrap();
        assert_eq!(same(), 4);
        assert_eq!(laptop.store.lock().unwrap().live("task").count(), 0);

        // The laptop loses its data: the phone gives everything back.
        {
            let fresh = crate::store::tests::temp();
            *laptop.store.lock().unwrap() = fresh;
        }
        sync_now(&phone).await.unwrap();
        assert_eq!(same(), 4);

        // A recorded message cannot be played back.
        let c = cipher(&key).unwrap();
        let body = seal(&c, b"req", &Stamped { at: chrono::Utc::now().timestamp_millis(), ask: Ask::Hello }).unwrap();
        let send = || reqwest::Client::new().post(format!("http://127.0.0.1:{PORT}/")).body(body.clone()).send();
        assert_eq!(send().await.unwrap().status(), 200);
        assert_eq!(send().await.unwrap().status(), 409);
    }
}
