//! Settings that belong to this device only: keys, pairing, assistant choice. Never synced or backed up.
use serde::{Deserialize, Serialize};
use std::{fs, path::Path};

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct Config {
    pub sync_on: bool,
    pub sync_key: String,
    pub mcp_on: bool,
    pub mcp_token: String,
    pub keep_running: bool,
    pub peer: Option<Peer>,
    pub ai: Ai,
}

/// The laptop this phone is paired with.
#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct Peer {
    pub hosts: Vec<String>,
    pub key: String,
    /// Identity of the laptop's data, and of ours, at the last sync.
    pub store_id: String,
    pub mine: String,
    pub since: u64,
    pub pushed: u64,
}

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct Ai {
    /// "", "ollama", "claude", "openai", "gemini", "openrouter" or "laptop"
    pub provider: String,
    pub model: String,
    // shortcut: kept in plain text in the user's private app folder, move to the OS keychain if the PC is shared
    pub key: String,
}

impl Config {
    pub fn load(path: &Path) -> Config {
        fs::read(path)
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or(Config { keep_running: true, ..Default::default() })
    }

    pub fn save(&self, path: &Path) -> Result<(), String> {
        let write = || {
            fs::create_dir_all(path.parent().unwrap())?;
            let tmp = path.with_extension("tmp");
            fs::write(&tmp, serde_json::to_vec_pretty(self)?)?;
            fs::rename(tmp, path)
        };
        write().map_err(|e: std::io::Error| format!("Could not save settings: {e}"))
    }
}
