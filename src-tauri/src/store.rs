//! Every piece of planner data is one `Rec`. All of them live in `rooted.json`,
//! written atomically, with a dated copy kept in `backups/`.
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    collections::HashMap,
    fs,
    io::{self, Write},
    path::{Path, PathBuf},
};

const KEEP_BACKUPS: usize = 30;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Rec {
    pub id: String,
    pub kind: String,
    /// Milliseconds since 1970 of the last edit. The newest edit wins a sync.
    #[serde(default)]
    pub updated: i64,
    #[serde(default)]
    pub deleted: bool,
    #[serde(default)]
    pub data: Value,
    /// Order in which this device learned about the edit. Never compared across devices.
    #[serde(default)]
    pub seq: u64,
}

impl Rec {
    fn beats(&self, other: &Rec) -> bool {
        // The data text breaks exact ties, so both devices pick the same winner.
        (self.updated, self.deleted, self.data.to_string())
            > (other.updated, other.deleted, other.data.to_string())
    }
}

#[derive(Serialize, Deserialize, Default)]
struct Disk {
    store_id: String,
    seq: u64,
    records: Vec<Rec>,
}

pub struct Store {
    pub dir: PathBuf,
    pub store_id: String,
    pub seq: u64,
    pub recs: HashMap<String, Rec>,
}

fn now() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

pub fn new_id() -> String {
    use chacha20poly1305::aead::{OsRng, rand_core::RngCore};
    let mut b = [0u8; 12];
    OsRng.fill_bytes(&mut b);
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn read(path: &Path) -> io::Result<Disk> {
    Ok(serde_json::from_slice(&fs::read(path)?)?)
}

impl Store {
    pub fn open(dir: PathBuf) -> io::Result<Store> {
        fs::create_dir_all(dir.join("journal"))?;
        fs::create_dir_all(dir.join("backups"))?;
        let main = dir.join("rooted.json");
        let disk = match read(&main) {
            Ok(d) => d,
            Err(e) => {
                let damaged = e.kind() != io::ErrorKind::NotFound;
                if damaged {
                    // Keep the unreadable file: it may still be repairable by hand.
                    fs::rename(&main, dir.join(format!("rooted-damaged-{}.json", now())))?;
                }
                // A restored copy is behind other devices, so it takes a new identity and syncs from scratch.
                backups(&dir)?
                    .iter()
                    .rev()
                    .find_map(|p| read(p).ok())
                    .map(|d| Disk { store_id: new_id(), ..d })
                    .unwrap_or(Disk { store_id: new_id(), ..Default::default() })
            }
        };
        Ok(Store {
            dir,
            store_id: disk.store_id,
            seq: disk.seq,
            recs: disk.records.into_iter().map(|r| (r.id.clone(), r)).collect(),
        })
    }

    // shortcut: rewrites the whole file on each change, move to SQLite if it passes ~20 MB
    fn save(&self) -> io::Result<()> {
        let mut records: Vec<Rec> = self.recs.values().cloned().collect();
        records.sort_by_key(|r| r.seq);
        let bytes = serde_json::to_vec(&Disk { store_id: self.store_id.clone(), seq: self.seq, records })?;
        let main = self.dir.join("rooted.json");
        let today = self
            .dir
            .join("backups")
            .join(format!("rooted-{}.json", chrono::Local::now().format("%Y-%m-%d")));
        if main.exists() && !today.exists() {
            fs::copy(&main, &today)?;
            let all = backups(&self.dir)?;
            for old in &all[..all.len().saturating_sub(KEEP_BACKUPS)] {
                fs::remove_file(old)?;
            }
        }
        let tmp = self.dir.join("rooted.json.tmp");
        let mut f = fs::File::create(&tmp)?;
        f.write_all(&bytes)?;
        f.sync_all()?;
        drop(f);
        fs::rename(tmp, main)
    }

    fn insert(&mut self, mut r: Rec) -> Rec {
        self.seq += 1;
        r.seq = self.seq;
        self.recs.insert(r.id.clone(), r.clone());
        r
    }

    /// Edits made on this device.
    pub fn put(&mut self, edits: Vec<Rec>) -> io::Result<Vec<Rec>> {
        let done: Vec<Rec> = edits
            .into_iter()
            .map(|mut r| {
                r.updated = now().max(self.recs.get(&r.id).map_or(0, |c| c.updated + 1));
                self.insert(r)
            })
            .collect();
        self.save()?;
        Ok(done)
    }

    pub fn add(&mut self, kind: &str, data: Value) -> io::Result<Rec> {
        let rec = Rec { id: format!("{kind}:{}", new_id()), kind: kind.into(), updated: 0, deleted: false, data, seq: 0 };
        Ok(self.put(vec![rec])?.remove(0))
    }

    /// Edits made elsewhere. Returns the ones that changed something here.
    pub fn merge(&mut self, incoming: Vec<Rec>) -> io::Result<Vec<Rec>> {
        let changed: Vec<Rec> = incoming
            .into_iter()
            .filter_map(|r| match self.recs.get(&r.id) {
                Some(cur) if !r.beats(cur) => None,
                _ => Some(self.insert(r)),
            })
            .collect();
        if !changed.is_empty() {
            self.save()?;
        }
        Ok(changed)
    }

    /// A phone that joins a laptop takes the laptop's profile, even if its own was filled in later.
    pub fn yield_profile(&mut self) -> io::Result<()> {
        if let Some(p) = self.recs.get_mut("profile") {
            p.updated = 0;
        }
        self.save()
    }

    pub fn since(&self, seq: u64) -> Vec<Rec> {
        self.recs.values().filter(|r| r.seq > seq).cloned().collect()
    }

    pub fn live(&self, kind: &str) -> impl Iterator<Item = &Rec> {
        self.recs.values().filter(move |r| r.kind == kind && !r.deleted)
    }

    pub fn audio_path(&self, name: &str) -> Result<PathBuf, String> {
        let (stem, ext) = name.rsplit_once('.').ok_or("Bad recording name")?;
        let ok = !stem.is_empty()
            && stem.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
            && ["webm", "m4a", "ogg", "mp4"].contains(&ext);
        if ok { Ok(self.dir.join("journal").join(name)) } else { Err("Bad recording name".into()) }
    }

    pub fn save_audio(&self, name: &str, bytes: &[u8]) -> Result<(), String> {
        self.save_piece(name, bytes, true, true)
    }

    /// The recording only gets its real name once the last piece is in, so a half one is never played or synced.
    pub fn save_piece(&self, name: &str, bytes: &[u8], first: bool, last: bool) -> Result<(), String> {
        let path = self.audio_path(name)?;
        let tmp = path.with_extension("part");
        let write = || {
            let mut f = fs::OpenOptions::new().write(true).create(first).truncate(first).append(!first).open(&tmp)?;
            io::Write::write_all(&mut f, bytes)?;
            if last { fs::rename(&tmp, &path) } else { Ok(()) }
        };
        write().map_err(|e| e.to_string())
    }

    /// Recordings the journal mentions whose file is not on this device.
    pub fn missing_audio(&self) -> Vec<String> {
        self.live("journal")
            .filter_map(|r| r.data["audio"].as_str())
            .filter(|n| self.audio_path(n).is_ok_and(|p| !p.exists()))
            .map(String::from)
            .collect()
    }
}

fn backups(dir: &Path) -> io::Result<Vec<PathBuf>> {
    let mut v: Vec<PathBuf> = fs::read_dir(dir.join("backups"))?
        .filter_map(|e| e.ok().map(|e| e.path()))
        .filter(|p| p.extension().is_some_and(|x| x == "json"))
        .collect();
    v.sort();
    Ok(v)
}

#[cfg(test)]
pub mod tests {
    use super::*;
    use serde_json::json;

    pub fn temp() -> Store {
        Store::open(std::env::temp_dir().join(format!("rooted-test-{}", new_id()))).unwrap()
    }

    #[test]
    fn survives_reopen_and_damage() {
        let mut s = temp();
        s.add("task", json!({"title": "a"})).unwrap();
        s.add("task", json!({"title": "b"})).unwrap(); // the second save makes today's backup
        let (dir, id) = (s.dir.clone(), s.store_id.clone());
        let again = Store::open(dir.clone()).unwrap();
        assert_eq!((again.recs.len(), again.store_id), (2, id.clone()));

        fs::write(dir.join("rooted.json"), "{ broken").unwrap();
        let rescued = Store::open(dir.clone()).unwrap();
        assert_eq!(rescued.recs.len(), 1);
        assert_ne!(rescued.store_id, id);
        assert!(fs::read_dir(&dir).unwrap().any(|e| e.unwrap().file_name().to_string_lossy().contains("damaged")));
    }

    #[test]
    fn newest_edit_wins_whatever_the_order() {
        let (mut a, mut b) = (temp(), temp());
        let first = a.add("task", json!({"title": "old"})).unwrap();
        b.merge(vec![first.clone()]).unwrap();
        let newer = b.put(vec![Rec { data: json!({"title": "new"}), ..first.clone() }]).unwrap();
        assert!(b.merge(vec![first]).unwrap().is_empty());
        a.merge(newer.clone()).unwrap();
        assert_eq!(a.recs[&newer[0].id].data, json!({"title": "new"}));
    }

    #[test]
    fn audio_names_cannot_escape_the_folder() {
        let s = temp();
        for bad in ["../x.webm", "a/b.webm", "a\\b.webm", "x.exe", ".webm", "noext"] {
            assert!(s.audio_path(bad).is_err(), "{bad}");
        }
        assert!(s.audio_path("2027-01-01-abc.webm").is_ok());
    }

    #[test]
    fn a_recording_in_pieces_appears_whole_or_not_at_all() {
        let s = temp();
        let path = s.audio_path("2027-01-01-v.webm").unwrap();
        s.save_piece("2027-01-01-v.webm", b"left over", true, false).unwrap();
        s.save_piece("2027-01-01-v.webm", b"good ", true, false).unwrap();
        assert!(!path.exists());
        s.save_piece("2027-01-01-v.webm", b"night", false, true).unwrap();
        assert_eq!(fs::read(path).unwrap(), b"good night");
        assert!(s.save_piece("2027-01-01-w.webm", b"x", false, true).is_err()); // no beginning
    }
}
