mod ai;
mod config;
mod mcp;
mod music;
mod store;
mod sync;
mod tools;

use base64::Engine;
use config::Config;
use serde_json::{Value, json};
use std::{ops::Deref, path::PathBuf, sync::{Arc, Mutex}, time::Duration};
use store::{Rec, Store};
use tauri::{AppHandle, Emitter, Manager, State};

#[derive(Clone)]
pub struct App(Arc<Inner>);

pub struct Inner {
    store: Mutex<Store>,
    config: Mutex<Config>,
    config_path: PathBuf,
    seen: Mutex<sync::Seen>,
    syncing: tokio::sync::Mutex<()>,
    /// Whether the phone port and the assistant port are open.
    serving: tokio::sync::Mutex<(bool, bool)>,
    window: Option<AppHandle>,
}

impl Deref for App {
    type Target = Inner;
    fn deref(&self) -> &Inner {
        &self.0
    }
}

impl App {
    fn new(store: Store, config_path: PathBuf, window: Option<AppHandle>) -> App {
        App(Arc::new(Inner {
            store: Mutex::new(store),
            config: Mutex::new(Config::load(&config_path)),
            config_path,
            seen: Default::default(),
            syncing: Default::default(),
            serving: Default::default(),
            window,
        }))
    }

    #[cfg(test)]
    fn test() -> App {
        let store = store::tests::temp();
        let path = store.dir.join("local.json");
        App::new(store, path, None)
    }

    /// Tells the screen about edits it did not make itself.
    fn changed(&self, recs: Vec<Rec>) {
        if let (Some(w), false) = (&self.window, recs.is_empty()) {
            let _ = w.emit("changed", recs);
        }
    }

    /// Something an assistant outside the app asked to be shown.
    fn on_screen(&self, what: &Value) {
        if let Some(w) = &self.window {
            #[cfg(desktop)]
            show(w);
            let _ = w.emit("screen", what);
        }
    }

    fn edit_config(&self, f: impl FnOnce(&mut Config)) -> Result<(), String> {
        let mut cfg = self.config.lock().unwrap();
        f(&mut cfg);
        cfg.save(&self.config_path)
    }

    /// Opens only the ports whose feature is switched on.
    async fn serve(&self) -> Result<(), String> {
        let (sync_on, mcp_on) = {
            let c = self.config.lock().unwrap();
            (c.sync_on, c.mcp_on)
        };
        let mut open = self.serving.lock().await;
        if sync_on && !open.0 {
            sync::serve(self.clone()).await?;
            open.0 = true;
        }
        if mcp_on && !open.1 {
            mcp::serve(self.clone()).await?;
            open.1 = true;
        }
        Ok(())
    }
}

type Res<T> = Result<T, String>;

fn http(wait: Duration) -> reqwest::ClientBuilder {
    let b = reqwest::Client::builder().user_agent("Rooted/1.0").timeout(wait);
    // Android's own certificate checker needs Java glue this app does not ship, so use Mozilla's list there.
    #[cfg(target_os = "android")]
    let b = b.tls_certs_only(webpki_root_certs::TLS_SERVER_ROOT_CERTS.iter().filter_map(|c| reqwest::Certificate::from_der(c).ok()));
    b
}

#[tauri::command]
fn load(app: State<App>) -> Vec<Rec> {
    app.store.lock().unwrap().recs.values().filter(|r| !r.deleted).cloned().collect()
}

#[tauri::command]
fn put(app: State<App>, recs: Vec<Rec>) -> Res<Vec<Rec>> {
    app.store.lock().unwrap().put(recs).map_err(|e| format!("Could not save to disk: {e}"))
}

/// Brings in a backup file. Newer edits already here are kept.
#[tauri::command]
fn import(app: State<App>, text: String) -> Res<usize> {
    let v: Value = serde_json::from_str(&text).map_err(|_| "That file is not a Rooted backup.")?;
    let recs: Vec<Rec> = serde_json::from_value(v["records"].clone()).map_err(|_| "That file is not a Rooted backup.")?;
    let changed = app.store.lock().unwrap().merge(recs).map_err(|e| e.to_string())?;
    let n = changed.len();
    app.changed(changed);
    Ok(n)
}

/// One piece of a recording. A video is too big to hand over in one go on a phone.
#[tauri::command]
fn save_audio(app: State<App>, name: String, b64: String, first: bool, last: bool) -> Res<()> {
    let bytes = base64::engine::general_purpose::STANDARD.decode(b64).map_err(|e| e.to_string())?;
    app.store.lock().unwrap().save_piece(&name, &bytes, first, last)
}

#[tauri::command]
fn load_audio(app: State<App>, name: String) -> Res<tauri::ipc::Response> {
    let path = app.store.lock().unwrap().audio_path(&name)?;
    std::fs::read(path).map(tauri::ipc::Response::new).map_err(|_| "This recording is on your other device. Sync to bring it here.".into())
}

#[tauri::command]
fn status(app: State<App>, handle: AppHandle) -> Value {
    let cfg = app.config.lock().unwrap().clone();
    json!({
        "mobile": cfg!(mobile),
        "dataDir": app.store.lock().unwrap().dir,
        "exe": std::env::current_exe().unwrap_or_default(),
        "syncOn": cfg.sync_on,
        "pairing": if cfg.sync_on { sync::pairing_code(&cfg.sync_key) } else { String::new() },
        "mcpOn": cfg.mcp_on,
        "keepRunning": cfg.keep_running,
        "paired": cfg.peer.map(|p| p.hosts.join(", ")),
        "ai": {"provider": cfg.ai.provider, "model": cfg.ai.model, "hasKey": !cfg.ai.key.is_empty()},
        "autostart": autostart(&handle, None).unwrap_or(false),
    })
}

#[cfg(desktop)]
fn autostart(app: &AppHandle, set: Option<bool>) -> Res<bool> {
    use tauri_plugin_autostart::ManagerExt;
    let a = app.autolaunch();
    match set {
        Some(true) => a.enable(),
        Some(false) => a.disable(),
        None => Ok(()),
    }
    .map_err(|e| e.to_string())?;
    a.is_enabled().map_err(|e| e.to_string())
}

#[cfg(mobile)]
fn autostart(_: &AppHandle, _: Option<bool>) -> Res<bool> {
    Ok(false)
}

#[tauri::command]
fn set_autostart(handle: AppHandle, on: bool) -> Res<bool> {
    autostart(&handle, Some(on))
}

#[tauri::command]
fn set_keep_running(app: State<App>, on: bool) -> Res<()> {
    app.edit_config(|c| c.keep_running = on)
}

/// Turning phone sync on again keeps the old pairing. `new_code` makes paired phones pair again.
#[tauri::command]
async fn set_sync(app: State<'_, App>, on: bool, new_code: bool) -> Res<()> {
    app.edit_config(|c| {
        c.sync_on = on;
        if new_code || c.sync_key.is_empty() {
            c.sync_key = sync::new_key();
        }
    })?;
    app.serve().await
}

#[tauri::command]
async fn set_mcp(app: State<'_, App>, on: bool) -> Res<()> {
    app.edit_config(|c| {
        c.mcp_on = on;
        c.mcp_token = sync::new_key();
    })?;
    app.serve().await
}

/// An empty key keeps the stored one, unless the provider changed.
#[tauri::command]
fn set_ai(app: State<App>, provider: String, model: String, key: String) -> Res<()> {
    app.edit_config(|c| {
        if !key.is_empty() || provider != c.ai.provider {
            c.ai.key = key.trim().into();
        }
        c.ai.provider = provider;
        c.ai.model = model;
    })
}

#[tauri::command]
async fn list_models(app: State<'_, App>) -> Res<Vec<String>> {
    let cfg = app.config.lock().unwrap().ai.clone();
    ai::models(&cfg).await
}

#[tauri::command]
async fn chat(app: State<'_, App>, messages: Vec<ai::Msg>) -> Res<ai::Reply> {
    let cfg = app.config.lock().unwrap().ai.clone();
    ai::chat(&app, &cfg, messages).await
}

#[tauri::command]
async fn pair(app: State<'_, App>, handle: AppHandle, code: String) -> Res<()> {
    #[cfg(target_os = "android")]
    handle.state::<Health>().0.run_mobile_plugin_async::<Value>("lan", ()).await.map_err(|e| e.to_string())?;
    #[cfg(not(target_os = "android"))]
    let _ = handle;
    sync::pair(&app, &code).await
}

#[tauri::command]
fn unpair(app: State<App>) -> Res<()> {
    app.edit_config(|c| c.peer = None)
}

#[tauri::command]
async fn sync_now(app: State<'_, App>) -> Res<usize> {
    sync::sync_now(&app).await
}

/// Searches a public food or recipe database. Goes through Rust because Open Food Facts asks apps to name themselves.
#[tauri::command]
async fn lookup(what: String, query: String) -> Res<Value> {
    let (url, param) = match what.as_str() {
        "food" => ("https://search.openfoodfacts.org/search?page_size=12&fields=code,product_name,brands,nutriments", "q"),
        "recipe" => ("https://www.themealdb.com/api/json/v1/1/search.php", "s"),
        _ => return Err("Unknown search".into()),
    };
    let fail = |_| "The online search did not answer. Try again in a moment.".to_string();
    let client = http(Duration::from_secs(15)).build().map_err(fail)?;
    client.get(url).query(&[(param, query)]).send().await.and_then(|r| r.error_for_status()).map_err(fail)?.json().await.map_err(fail)
}

/// Copies the phone's data to its shared Documents folder, which survives removing the app.
#[tauri::command]
fn backup_to_documents(app: State<App>) -> Res<String> {
    let src = app.store.lock().unwrap().dir.clone();
    let dst = PathBuf::from("/storage/emulated/0/Documents/Rooted");
    let copy = || -> std::io::Result<()> {
        std::fs::create_dir_all(dst.join("journal"))?;
        let day = chrono::Local::now().format("%Y-%m");
        std::fs::copy(src.join("rooted.json"), dst.join(format!("rooted-{day}.json")))?;
        for f in std::fs::read_dir(src.join("journal"))? {
            let f = f?;
            let to = dst.join("journal").join(f.file_name());
            if !to.exists() {
                std::fs::copy(f.path(), to)?;
            }
        }
        Ok(())
    };
    copy().map_err(|e| format!("Could not copy to Documents: {e}"))?;
    Ok("Documents/Rooted".into())
}

#[cfg(target_os = "android")]
struct Health(tauri::plugin::PluginHandle<tauri::Wry>);

/// Asks Health Connect for permission if needed, then reads the last `days` days.
#[tauri::command]
async fn read_watch(handle: AppHandle, days: u32, ask: bool) -> Res<Value> {
    #[cfg(target_os = "android")]
    return handle.state::<Health>().0.run_mobile_plugin_async("read", json!({"days": days, "ask": ask})).await.map_err(|e| e.to_string());
    #[cfg(not(target_os = "android"))]
    {
        let _ = (handle, days, ask);
        Err("Connect your watch in Rooted on your phone.".into())
    }
}

/// Keeps the phone's clock and battery readable on the page behind them.
#[tauri::command]
async fn set_bars(handle: AppHandle, dark: bool) -> Res<()> {
    #[cfg(target_os = "android")]
    handle.state::<Health>().0.run_mobile_plugin_async::<Value>("bars", json!({"dark": dark})).await.map_err(|e| e.to_string())?;
    #[cfg(not(target_os = "android"))]
    let _ = (handle, dark);
    Ok(())
}

#[cfg(desktop)]
fn show(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

#[cfg(desktop)]
fn tray(app: &AppHandle) -> tauri::Result<()> {
    use tauri::{menu::{Menu, MenuItem}, tray::{MouseButton, TrayIconBuilder, TrayIconEvent}};
    let open = MenuItem::with_id(app, "open", "Open Rooted", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    TrayIconBuilder::new()
        .icon(app.default_window_icon().unwrap().clone())
        .tooltip("Rooted")
        .menu(&Menu::with_items(app, &[&open, &quit])?)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, e| if e.id() == "quit" { app.exit(0) } else { show(app) })
        .on_tray_icon_event(|t, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, .. } = e {
                show(t.app_handle())
            }
        })
        .build(app)?;
    Ok(())
}

/// The folder survives an uninstall. It is not in Documents, which OneDrive often uploads.
fn data_dir(app: &AppHandle) -> tauri::Result<PathBuf> {
    if let Some(d) = std::env::var_os("ROOTED_DATA") {
        return Ok(d.into());
    }
    if cfg!(mobile) { Ok(app.path().app_data_dir()?.join("Rooted")) } else { Ok(app.path().home_dir()?.join("Rooted")) }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(desktop)]
    if std::env::args().any(|a| a == "--mcp") {
        // The same folder as app_config_dir, which needs a running app to ask.
        let settings = if cfg!(target_os = "macos") { std::env::home_dir().map(|h| h.join("Library/Application Support")) } else { std::env::var_os("APPDATA").map(PathBuf::from) };
        return mcp::bridge(settings.unwrap_or_default().join("app.rooted.planner").join("local.json"));
    }

    let builder = tauri::Builder::default();
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .plugin(tauri_plugin_autostart::init(Default::default(), Some(vec!["--hidden"])));
    #[cfg(mobile)]
    let builder = builder.plugin(tauri_plugin_barcode_scanner::init());
    #[cfg(target_os = "android")]
    let builder = builder.plugin(
        tauri::plugin::Builder::<tauri::Wry>::new("health")
            .setup(|app, api| {
                app.manage(Health(api.register_android_plugin("app.rooted.planner", "HealthPlugin")?));
                Ok(())
            })
            .build(),
    )
    .plugin(
        tauri::plugin::Builder::<tauri::Wry>::new("music")
            .setup(|app, api| {
                app.manage(music::Player(api.register_android_plugin("app.rooted.planner", "MusicPlugin")?));
                Ok(())
            })
            .build(),
    );

    builder
        .plugin(tauri_plugin_notification::init())
        .setup(|t| {
            let handle = t.handle().clone();
            let app = App::new(Store::open(data_dir(&handle)?)?, t.path().app_config_dir()?.join("local.json"), Some(handle.clone()));
            t.manage(app.clone());
            #[cfg(desktop)]
            {
                tray(&handle)?;
                if !std::env::args().any(|a| a == "--hidden") {
                    show(&handle);
                }
                tauri::async_runtime::spawn(async move {
                    if let Err(e) = app.serve().await {
                        let _ = handle.emit("trouble", e);
                    }
                });
            }
            Ok(())
        })
        .on_window_event(|w, e| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = e {
                if cfg!(desktop) && w.state::<App>().config.lock().unwrap().keep_running {
                    api.prevent_close();
                    let _ = w.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            load, put, import, save_audio, load_audio, status, set_autostart, set_keep_running, set_sync, set_mcp,
            set_ai, list_models, chat, pair, unpair, sync_now, lookup, backup_to_documents, read_watch, set_bars, music::music, music::music_do
        ])
        .build(tauri::generate_context!())
        .expect("Rooted could not start")
        .run(|_app, _event| {
            // Clicking the Dock icon brings back a closed window.
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = _event { show(_app) }
        });
}
