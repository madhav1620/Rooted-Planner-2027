//! What is playing, from Spotify or any other player. The system or the player itself says so,
//! so there is no Spotify login, no key and nothing sent anywhere.
use crate::Res;
use serde_json::Value;
use tauri::AppHandle;

#[cfg(target_os = "android")]
pub struct Player(pub tauri::plugin::PluginHandle<tauri::Wry>);

/// `have` is the song whose picture the page already holds, so it is not sent again.
#[tauri::command]
pub async fn music(handle: AppHandle, have: String) -> Res<Value> {
    #[cfg(target_os = "android")]
    return tauri::Manager::state::<Player>(&handle).0.run_mobile_plugin_async("now", serde_json::json!({"have": have})).await.map_err(|e| e.to_string());
    #[cfg(not(target_os = "android"))]
    {
        let _ = handle;
        tauri::async_runtime::spawn_blocking(move || laptop::now(&have)).await.map_err(|e| e.to_string())?
    }
}

#[tauri::command]
pub async fn music_do(handle: AppHandle, what: String) -> Res<()> {
    #[cfg(target_os = "android")]
    return tauri::Manager::state::<Player>(&handle).0.run_mobile_plugin_async::<Value>("press", serde_json::json!({"what": what})).await.map(|_| ()).map_err(|e| e.to_string());
    #[cfg(not(target_os = "android"))]
    {
        let _ = handle;
        tauri::async_runtime::spawn_blocking(move || laptop::press(&what)).await.map_err(|e| e.to_string())?
    }
}

#[cfg(windows)]
mod laptop {
    use base64::{Engine, engine::general_purpose::STANDARD as B64};
    use serde_json::{Value, json};
    use windows::{
        Media::Control::{
            GlobalSystemMediaTransportControlsSession as Session, GlobalSystemMediaTransportControlsSessionManager as Sessions,
            GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
        },
        Storage::Streams::DataReader,
        core::Result,
    };

    /// Something playing beats something paused, and Spotify beats a browser tab.
    pub fn rank(app: &str, playing: bool, paused: bool) -> u8 {
        let app = app.to_lowercase();
        if app.contains("rooted") || !(playing || paused) { return 0 } // a journal entry is not music
        1 + 2 * playing as u8 + app.contains("spotify") as u8
    }

    fn pick() -> Result<Option<(Session, bool)>> {
        let mut best = (0, None);
        for s in Sessions::RequestAsync()?.join()?.GetSessions()? {
            let state = s.GetPlaybackInfo()?.PlaybackStatus()?;
            let playing = state == Status::Playing;
            let r = rank(&s.SourceAppUserModelId()?.to_string(), playing, state == Status::Paused);
            if r > best.0 { best = (r, Some((s, playing))) }
        }
        Ok(best.1)
    }

    fn picture(s: &Session) -> Result<String> {
        let file = s.TryGetMediaPropertiesAsync()?.join()?.Thumbnail()?.OpenReadAsync()?.join()?;
        let size = file.Size()? as u32;
        let reader = DataReader::CreateDataReader(&file)?;
        reader.LoadAsync(size)?.join()?;
        let mut bytes = vec![0; size as usize];
        reader.ReadBytes(&mut bytes)?;
        Ok(format!("data:{};base64,{}", file.ContentType()?, B64.encode(bytes)))
    }

    fn read(have: &str) -> Result<Value> {
        let Some((s, playing)) = pick()? else { return Ok(Value::Null) };
        let p = s.TryGetMediaPropertiesAsync()?.join()?;
        let (title, artist) = (p.Title()?.to_string(), p.Artist()?.to_string());
        if title.is_empty() { return Ok(Value::Null) }
        let line = s.GetTimelineProperties()?;
        let seconds = |ticks: i64| ticks as f64 / 1e7;
        // Players only say where they are now and then, so count on from the last time.
        let since = if playing { (chrono::Utc::now().timestamp_millis() as f64 / 1000.0 + 11_644_473_600.0 - seconds(line.LastUpdatedTime()?.UniversalTime)).clamp(0.0, 86_400.0) } else { 0.0 };
        let art = if have == format!("{title}\n{artist}") { None } else { picture(&s).ok() };
        let app = s.SourceAppUserModelId()?.to_string();
        let app = if app.to_lowercase().contains("spotify") { "Spotify".into() } else { app.trim_end_matches(".exe").to_string() };
        Ok(json!({"title": title, "artist": artist, "app": app, "playing": playing, "at": seconds(line.Position()?.Duration) + since, "length": seconds(line.EndTime()?.Duration), "art": art}))
    }

    pub fn now(have: &str) -> Result2<Value> {
        read(have).map(|track| json!({"allowed": true, "track": track})).map_err(|e| e.message())
    }

    pub fn press(what: &str) -> Result2<()> {
        if what == "open" {
            // explorer hands spotify: to whichever app owns it, and never reports an error worth showing.
            return std::process::Command::new("explorer").arg("spotify:").spawn().map(|_| ()).map_err(|e| e.to_string());
        }
        let go = || -> Result<()> {
            if let Some((s, _)) = pick()? {
                match what {
                    "toggle" => s.TryTogglePlayPauseAsync()?.join()?,
                    "next" => s.TrySkipNextAsync()?.join()?,
                    "back" => s.TrySkipPreviousAsync()?.join()?,
                    _ => false,
                };
            }
            Ok(())
        };
        go().map_err(|e| e.message())
    }
    type Result2<T> = std::result::Result<T, String>;

    #[cfg(test)]
    #[test]
    fn spotify_playing_wins_and_our_own_sound_never_does() {
        let order = [rank("Spotify.exe", true, false), rank("Chrome", true, false), rank("Spotify.exe", false, true), rank("Chrome", false, true)];
        assert!(order.is_sorted_by(|a, b| a > b), "{order:?}");
        assert_eq!((rank("app.rooted.planner", true, false), rank("Spotify.exe", false, false)), (0, 0));
    }
}

/// A Mac keeps "what is playing" to itself, so this asks the two music apps that answer: Spotify and Apple Music.
// shortcut: music in a browser tab is not seen on a Mac, use Apple's private MediaRemote if that is ever missed
#[cfg(target_os = "macos")]
mod laptop {
    use base64::{Engine, engine::general_purpose::STANDARD as B64};
    use serde_json::{Value, json};
    use std::{process::Command, sync::Mutex, time::Duration};

    /// Playing beats paused, and Spotify beats Apple Music. Neither is ever opened just to ask.
    const ASK: &str = r#"function run([what]) {
        let best = null, app = null, rank = 0, refused = false;
        for (const name of ['Spotify', 'Music']) try {
            const a = Application(name);
            if (!a.running()) continue;
            const state = a.playerState(), r = state === 'playing' ? 2 : state === 'paused' ? 1 : 0;
            if (r <= rank) continue;
            const t = a.currentTrack, spotify = name === 'Spotify';
            best = { title: t.name(), artist: t.artist(), app: spotify ? name : 'Apple Music', playing: r === 2, at: a.playerPosition(), length: spotify ? t.duration() / 1000 : t.duration(), art: spotify ? t.artworkUrl() : null };
            [app, rank] = [a, r];
        } catch (e) { refused = refused || e.errorNumber === -1743; }
        if (app && what === 'toggle') app.playpause();
        if (app && what === 'next') app.nextTrack();
        if (app && what === 'back') app.previousTrack();
        return JSON.stringify({ allowed: !refused || !!best, track: best });
    }"#;

    fn script(args: &[&str]) -> Result<String, String> {
        let out = Command::new("osascript").args(args).output().map_err(|e| e.to_string())?;
        if out.status.success() { Ok(String::from_utf8_lossy(&out.stdout).trim().into()) } else { Err(String::from_utf8_lossy(&out.stderr).trim().into()) }
    }

    fn data_url(bytes: &[u8]) -> String {
        format!("data:image/{};base64,{}", if bytes.starts_with(&[0xff, 0xd8]) { "jpeg" } else { "png" }, B64.encode(bytes))
    }

    /// AppleScript prints a picture as «data JPEGffd8…», in hex.
    fn picture(printed: &str) -> Option<String> {
        let hex = printed.strip_prefix("«data ")?.strip_suffix('»')?.get(4..)?;
        let bytes: Option<Vec<u8>> = (0..hex.len()).step_by(2).map(|i| u8::from_str_radix(hex.get(i..i + 2)?, 16).ok()).collect();
        bytes.filter(|b| !b.is_empty()).map(|b| data_url(&b))
    }

    fn cover(track: &Value) -> Option<String> {
        let Some(url) = track["art"].as_str() else {
            return picture(&script(&["-e", "tell application \"Music\" to get raw data of artwork 1 of current track"]).ok()?);
        };
        if !url.starts_with("https://") { return None }
        let bytes = tauri::async_runtime::block_on(async {
            crate::http(Duration::from_secs(5)).build()?.get(url).send().await?.error_for_status()?.bytes().await
        });
        bytes.ok().map(|b| data_url(&b))
    }

    pub fn now(have: &str) -> Result<Value, String> {
        // The first question waits until the person answers the Mac's own "Rooted wants to control Spotify".
        static ONE: Mutex<()> = Mutex::new(());
        let Ok(_one) = ONE.try_lock() else { return Err("Still asking".into()) };
        let mut v: Value = serde_json::from_str(&script(&["-l", "JavaScript", "-e", ASK])?).map_err(|e| e.to_string())?;
        if let Some(t) = v.get_mut("track").filter(|t| t.is_object()) {
            let same = have == format!("{}\n{}", t["title"].as_str().unwrap_or_default(), t["artist"].as_str().unwrap_or_default());
            t["art"] = if same { Value::Null } else { json!(cover(t)) };
        }
        Ok(v)
    }

    pub fn press(what: &str) -> Result<(), String> {
        let go = |to: &str| Command::new("open").arg(to).status().is_ok_and(|s| s.success());
        match what {
            "open" => if go("spotify:") { Ok(()) } else { Err("Spotify is not installed on this Mac.".into()) },
            "allow" => { go("x-apple.systempreferences:com.apple.preference.security?Privacy_Automation"); Ok(()) }
            _ => script(&["-l", "JavaScript", "-e", ASK, what]).map(|_| ()),
        }
    }

    #[cfg(test)]
    #[test]
    fn reads_what_the_mac_answers() {
        assert_eq!(picture("«data JPEGFFD8FF»").unwrap(), format!("data:image/jpeg;base64,{}", B64.encode([0xff, 0xd8, 0xff])));
        assert_eq!((picture("missing value"), picture("«data JPEGF»"), picture("«data JPEG»")), (None, None, None));
        let v = now("").unwrap(); // the script itself has to run
        assert!(v["allowed"].is_boolean() && v.get("track").is_some(), "{v}");
    }
}

#[cfg(not(any(windows, target_os = "macos", target_os = "android")))]
mod laptop {
    pub fn now(_: &str) -> Result<serde_json::Value, String> { Ok(serde_json::json!({"allowed": true, "track": null})) }
    pub fn press(_: &str) -> Result<(), String> { Err("Music works on Windows, Mac and Android.".into()) }
}
