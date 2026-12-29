//! SQLite catalog: sources selected by the user, streaming content fingerprints,
//! no audio bytes stored in the database; track deletion never deletes originals.
use crate::decoder::inspect_audio;
use crate::formats::allowed;
use base64::{engine::general_purpose::STANDARD, Engine as _};
use maxound_core::{loudness::Loudness, AudioResult, Level, Track};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    fs::{self, File},
    io::Read,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Row {
    pub id: String,
    pub source: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub album_artist: String,
    pub folder: String,
    pub track: u32,
    pub disc: u32,
    pub genre: String,
    pub year: String,
    pub duration: f64,
    pub size: u64,
    pub added: u64,
    pub favorite: bool,
    pub cover: bool,
    pub edited: bool,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub tracks: Vec<Row>,
    pub imported: usize,
    pub duplicates: usize,
    pub errors: Vec<String>,
}
#[derive(Serialize)]
pub struct Artwork {
    pub mime: String,
    pub base64: String,
}
pub struct Catalog {
    db: Connection,
}
const FIELDS:&str="id,title,artist,album,album_artist,folder,track,disc,genre,year,duration,size,added,favorite,cover,edited";
fn row(r: &rusqlite::Row<'_>) -> rusqlite::Result<Row> {
    Ok(Row {
        id: r.get(0)?,
        source: "rust".into(),
        title: r.get(1)?,
        artist: r.get(2)?,
        album: r.get(3)?,
        album_artist: r.get(4)?,
        folder: r.get(5)?,
        track: r.get(6)?,
        disc: r.get(7)?,
        genre: r.get(8)?,
        year: r.get(9)?,
        duration: r.get(10)?,
        size: r.get(11)?,
        added: r.get(12)?,
        favorite: r.get(13)?,
        cover: r.get(14)?,
        edited: r.get(15)?,
    })
}
fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
fn hash_file(path: &Path) -> AudioResult<String> {
    let mut f = File::open(path).map_err(|e| e.to_string())?;
    let mut buf = [0u8; 65536];
    let mut h = Sha256::new();
    loop {
        let n = f.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        h.update(&buf[..n])
    }
    let digest: String = h.finalize().iter().map(|b| format!("{b:02x}")).collect();
    Ok(format!("rust:{digest}"))
}
pub fn walk_selected(path: &Path, out: &mut Vec<PathBuf>, depth: u32) {
    if depth > 32 || out.len() >= 100000 {
        return;
    }
    let Ok(meta) = fs::symlink_metadata(path) else {
        return;
    };
    if meta.file_type().is_symlink() {
        return;
    }
    if meta.is_file() {
        if allowed(path) {
            out.push(path.to_path_buf())
        }
        return;
    }
    if meta.is_dir() {
        if let Ok(dir) = fs::read_dir(path) {
            for entry in dir.flatten() {
                if out.len() >= 100000 { break; }
                walk_selected(&entry.path(), out, depth + 1)
            }
        }
    }
}
impl Catalog {
    pub fn open(path: &Path) -> AudioResult<Self> {
        if let Some(parent) = path.parent().filter(|p| !p.as_os_str().is_empty()) {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?
        }
        let db = Connection::open(path).map_err(|e| e.to_string())?;
        db.execute_batch("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;
            CREATE TABLE IF NOT EXISTS tracks (
            id TEXT PRIMARY KEY,path TEXT NOT NULL UNIQUE,title TEXT NOT NULL,artist TEXT NOT NULL,album TEXT NOT NULL,
            album_artist TEXT NOT NULL,folder TEXT NOT NULL,track INTEGER NOT NULL,disc INTEGER NOT NULL,genre TEXT NOT NULL,year TEXT NOT NULL,
            duration REAL NOT NULL,size INTEGER NOT NULL,added INTEGER NOT NULL,favorite INTEGER NOT NULL DEFAULT 0,
            cover INTEGER NOT NULL DEFAULT 0,edited INTEGER NOT NULL DEFAULT 0);
            CREATE INDEX IF NOT EXISTS tracks_album ON tracks(album,artist,disc,track);
            CREATE TABLE IF NOT EXISTS loudness(id TEXT PRIMARY KEY,lufs REAL,peak REAL);
            CREATE TABLE IF NOT EXISTS kv(store TEXT NOT NULL,id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(store,id));
            CREATE TABLE IF NOT EXISTS history(id TEXT PRIMARY KEY,track_id TEXT NOT NULL,title TEXT NOT NULL,artist TEXT NOT NULL,album TEXT NOT NULL,started_at INTEGER NOT NULL,last_at INTEGER NOT NULL,frames INTEGER NOT NULL,rate INTEGER NOT NULL);
            CREATE INDEX IF NOT EXISTS history_date ON history(started_at DESC,id);").map_err(|e|e.to_string())?;
        Ok(Self { db })
    }
    pub fn list(&self) -> AudioResult<Vec<Row>> {
        let sql = format!("SELECT {FIELDS} FROM tracks ORDER BY title COLLATE NOCASE");
        let mut stmt = self.db.prepare(&sql).map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], row)
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;
        Ok(rows)
    }
    pub fn resolve(&self, id: &str) -> AudioResult<Track> {
        let (id, path, title, album, artist, lufs, peak) = self
            .db
            .query_row(
                "SELECT t.id,t.path,t.title,t.album,CASE WHEN t.album_artist<>'' THEN t.album_artist ELSE t.artist END,l.lufs,l.peak
                 FROM tracks t LEFT JOIN loudness l ON l.id=t.id WHERE t.id=?1",
                [id],
                |r| Ok((r.get::<_, String>(0)?, r.get(1)?, r.get(2)?, r.get::<_, String>(3)?, r.get::<_, String>(4)?, r.get::<_, Option<f64>>(5)?, r.get::<_, Option<f64>>(6)?)),
            )
            .map_err(|e| e.to_string())?;
        let level = match (lufs, peak) {
            (Some(lufs), Some(peak)) => Some(Level {
                track_lufs: lufs as f32,
                album_lufs: self.album_lufs(&album, &artist)?.map(|v| v as f32),
                peak_db: peak as f32,
            }),
            _ => None,
        };
        Ok(Track { id, path, title, level })
    }
    /// Album loudness: energy mean of its measured tracks (ReplayGain-style
    /// approximation of measuring the album as one programme).
    fn album_lufs(&self, album: &str, artist: &str) -> AudioResult<Option<f64>> {
        if album.trim().is_empty() {
            return Ok(None);
        }
        let mut q = self
            .db
            .prepare_cached(
                "SELECT l.lufs FROM tracks t JOIN loudness l ON l.id=t.id WHERE t.album=?1
                 AND (CASE WHEN t.album_artist<>'' THEN t.album_artist ELSE t.artist END)=?2 AND l.lufs IS NOT NULL",
            )
            .map_err(|e| e.to_string())?;
        let values = q
            .query_map(params![album, artist], |r| r.get::<_, f64>(0))
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;
        Ok(album_mean(&values))
    }
    /// Tracks not measured yet (oldest first). Unmeasurable ones are stored with
    /// NULL loudness so they are not retried on every start.
    pub fn loudness_pending(&self, limit: usize) -> AudioResult<Vec<(String, String)>> {
        let mut q = self
            .db
            .prepare("SELECT t.id,t.path FROM tracks t LEFT JOIN loudness l ON l.id=t.id WHERE l.id IS NULL ORDER BY t.added LIMIT ?1")
            .map_err(|e| e.to_string())?;
        let rows = q
            .query_map([limit as i64], |r| Ok((r.get(0)?, r.get(1)?)))
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;
        Ok(rows)
    }
    pub fn set_loudness(&self, id: &str, value: Option<Loudness>) -> AudioResult<()> {
        let (lufs, peak) = match value {
            Some(l) => (Some(l.lufs), Some(if l.peak > 0. { 20. * (l.peak as f64).log10() } else { -120. })),
            None => (None, None),
        };
        self.db
            .execute("INSERT OR REPLACE INTO loudness(id,lufs,peak) VALUES(?1,?2,?3)", params![id, lufs, peak])
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
    /// (measured, total) for the settings screen.
    pub fn loudness_progress(&self) -> AudioResult<(u64, u64)> {
        self.db
            .query_row("SELECT (SELECT count(*) FROM tracks t JOIN loudness l ON l.id=t.id),(SELECT count(*) FROM tracks)", [], |r| {
                Ok((r.get::<_, i64>(0)?.max(0) as u64, r.get::<_, i64>(1)?.max(0) as u64))
            })
            .map_err(|e| e.to_string())
    }
    fn ingest(&self, path: &Path) -> AudioResult<bool> {
        let canonical = fs::canonicalize(path).map_err(|e| e.to_string())?;
        if !allowed(&canonical) {
            return Err("Formato no admitido".into());
        }
        // Track paths are stored and replayed as UTF-8 text. A lossy conversion
        // would persist a path that can never be opened again.
        let path = canonical
            .to_str()
            .ok_or("Ruta con caracteres no UTF-8 no admitida")?
            .to_owned();
        let id = hash_file(&canonical)?;
        let folder = canonical
            .parent()
            .unwrap_or(Path::new(""))
            .to_string_lossy()
            .into_owned();
        let existing: Option<String> = self
            .db
            .query_row("SELECT path FROM tracks WHERE id=?1", [&id], |r| r.get(0))
            .optional()
            .map_err(|e| e.to_string())?;
        if let Some(old) = existing {
            // If an identical file moved, repair path; do not create duplicate rows.
            if old != path && !Path::new(&old).exists() {
                // The new location may still hold a stale row for different
                // contents (file replaced in place); `path` is UNIQUE, so drop
                // that row in the same transaction before repairing.
                let tx = self.db.unchecked_transaction().map_err(|e| e.to_string())?;
                tx.execute("DELETE FROM tracks WHERE path=?1 AND id<>?2", params![path, id])
                    .map_err(|e| e.to_string())?;
                tx.execute(
                    "UPDATE tracks SET path=?1,folder=?2 WHERE id=?3",
                    params![path, folder, id],
                )
                .map_err(|e| e.to_string())?;
                tx.commit().map_err(|e| e.to_string())?;
            }
            return Ok(false);
        }
        let (tags, duration) = inspect_audio(&canonical, true)?;
        let size = fs::metadata(&canonical).map_err(|e| e.to_string())?.len();
        // Same path with changed contents is a new identity. Never remove file.
        // Delete + insert are atomic so a failed insert cannot lose the row.
        let tx = self.db.unchecked_transaction().map_err(|e| e.to_string())?;
        tx.execute("DELETE FROM tracks WHERE path=?1", [&path])
            .map_err(|e| e.to_string())?;
        tx.execute("INSERT INTO tracks(id,path,title,artist,album,album_artist,folder,track,disc,genre,year,duration,size,added,favorite,cover,edited) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,0,?15,0)",
            params![id,path,tags.title,tags.artist,tags.album,tags.album_artist,folder,tags.track,tags.disc,tags.genre,tags.year,duration.unwrap_or(0.),size,now_ms(),tags.artwork.is_some()]).map_err(|e|e.to_string())?;
        tx.commit().map_err(|e| e.to_string())?;
        Ok(true)
    }
    pub fn import(&self, selected: &[PathBuf]) -> AudioResult<ImportResult> {
        let mut files = Vec::new();
        for path in selected {
            walk_selected(path, &mut files, 0)
        }
        let mut imported = 0;
        let mut duplicates = 0;
        let mut errors = Vec::new();
        for path in files {
            match self.ingest(&path) {
                Ok(true) => imported += 1,
                Ok(false) => duplicates += 1,
                Err(e) => {
                    if errors.len() < 100 {
                        errors.push(format!(
                            "{}: {e}",
                            path.file_name().unwrap_or_default().to_string_lossy()
                        ))
                    }
                }
            }
        }
        Ok(ImportResult {
            tracks: self.list()?,
            imported,
            duplicates,
            errors,
        })
    }
    pub fn update(&self, t: &Row) -> AudioResult<()> {
        self.db.execute("UPDATE tracks SET title=?1,artist=?2,album=?3,album_artist=?4,folder=?5,track=?6,disc=?7,genre=?8,year=?9,favorite=?10,edited=?11 WHERE id=?12",params![t.title,t.artist,t.album,t.album_artist,t.folder,t.track,t.disc,t.genre,t.year,t.favorite,t.edited,t.id]).map_err(|e|e.to_string())?;
        Ok(())
    }
    pub fn remove(&self, id: &str) -> AudioResult<()> {
        self.db
            .execute("DELETE FROM tracks WHERE id=?1", [id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }
    pub fn artwork(&self, id: &str) -> AudioResult<Option<Artwork>> {
        let track = self.resolve(id)?;
        let (tags, _) = inspect_audio(Path::new(&track.path), true)?;
        Ok(tags.artwork.as_ref().map(|(mime, b)| Artwork {
            mime: mime.clone(),
            base64: STANDARD.encode(b),
        }))
    }
    /// Persist only newly emitted frames. Existing history is unaffected by track deletion.
    pub fn merge_history(&mut self, records: &[crate::history::Entry]) -> AudioResult<()> {
        if records.is_empty() {
            return Ok(());
        }
        let tx = self.db.transaction().map_err(|e| e.to_string())?;
        for r in records {
            tx.execute("INSERT INTO history(id,track_id,title,artist,album,started_at,last_at,frames,rate) VALUES(?1,?2,?3,COALESCE((SELECT artist FROM tracks WHERE id=?2),''),COALESCE((SELECT album FROM tracks WHERE id=?2),''),?4,?5,?6,?7) ON CONFLICT(id) DO UPDATE SET frames=history.frames+excluded.frames,started_at=MIN(history.started_at,excluded.started_at),last_at=MAX(history.last_at,excluded.last_at)",params![r.id,r.track_id,r.title,r.started_at,r.last_at,r.frames,r.rate]).map_err(|e|e.to_string())?;
        }
        tx.commit().map_err(|e| e.to_string())
    }
    pub fn history_page(
        &self,
        offset: u32,
        limit: u32,
        query: &str,
    ) -> AudioResult<serde_json::Value> {
        let query = query.to_lowercase();
        let total:u64=self.db.query_row("SELECT COUNT(*) FROM history WHERE instr(lower(title||' '||artist||' '||album),?1)>0",[&query],|r|r.get(0)).map_err(|e|e.to_string())?;
        let mut stmt=self.db.prepare("SELECT id,track_id,title,artist,album,started_at,last_at,frames,rate FROM history WHERE instr(lower(title||' '||artist||' '||album),?1)>0 ORDER BY started_at DESC,id DESC LIMIT ?2 OFFSET ?3").map_err(|e|e.to_string())?;
        let rows=stmt.query_map(params![query,limit.clamp(1,500),offset],|r|{
            let frames:u64=r.get(7)?;let rate:u64=r.get(8)?;
            Ok(serde_json::json!({"id":r.get::<_,String>(0)?,"trackId":r.get::<_,String>(1)?,"title":r.get::<_,String>(2)?,"artist":r.get::<_,String>(3)?,"album":r.get::<_,String>(4)?,"startedAt":r.get::<_,u64>(5)?,"lastAt":r.get::<_,u64>(6)?,"elapsedMs":frames.saturating_mul(1000)/rate.max(1),"source":"rust"}))
        }).map_err(|e|e.to_string())?.collect::<Result<Vec<_>,_>>().map_err(|e|e.to_string())?;
        Ok(serde_json::json!({"rows":rows,"total":total}))
    }
    pub fn clear_history(&self) -> AudioResult<()> {
        self.db
            .execute("DELETE FROM history", [])
            .map_err(|e| e.to_string())?;
        Ok(())
    }
    fn check_store(store: &str) -> AudioResult<()> {
        if ["playlists", "settings"].contains(&store) {
            Ok(())
        } else {
            Err("Almacén no permitido".into())
        }
    }
    pub fn put(&self, store: &str, id: &str, payload: &serde_json::Value) -> AudioResult<()> {
        Self::check_store(store)?;
        let text = payload.to_string();
        if text.len() > 10 * 1024 * 1024 {
            return Err("Registro demasiado grande".into());
        }
        self.db.execute("INSERT INTO kv(store,id,payload) VALUES(?1,?2,?3) ON CONFLICT(store,id) DO UPDATE SET payload=excluded.payload",params![store,id,text]).map_err(|e|e.to_string())?;
        Ok(())
    }
    pub fn get(&self, store: &str, id: &str) -> AudioResult<Option<serde_json::Value>> {
        Self::check_store(store)?;
        let text: Option<String> = self
            .db
            .query_row(
                "SELECT payload FROM kv WHERE store=?1 AND id=?2",
                params![store, id],
                |r| r.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;
        text.map(|v| serde_json::from_str(&v).map_err(|e| e.to_string()))
            .transpose()
    }
    pub fn all(&self, store: &str) -> AudioResult<Vec<serde_json::Value>> {
        Self::check_store(store)?;
        let mut stmt = self
            .db
            .prepare("SELECT payload FROM kv WHERE store=?1 ORDER BY id")
            .map_err(|e| e.to_string())?;
        let texts = stmt
            .query_map([store], |r| r.get::<_, String>(0))
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;
        texts
            .iter()
            .map(|v| serde_json::from_str(v).map_err(|e| e.to_string()))
            .collect()
    }
    pub fn delete(&self, store: &str, id: &str) -> AudioResult<()> {
        Self::check_store(store)?;
        self.db
            .execute(
                "DELETE FROM kv WHERE store=?1 AND id=?2",
                params![store, id],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn history_upsert_page_clear() {
        let mut db = Catalog::open(Path::new(":memory:")).unwrap();
        let e = crate::history::Entry {
            id: "visit".into(),
            track_id: "removed".into(),
            title: "Song".into(),
            started_at: 1000,
            last_at: 2000,
            frames: 1000,
            rate: 1000,
        };
        db.merge_history(&[e.clone()]).unwrap();
        db.merge_history(&[e]).unwrap();
        let p = db.history_page(0, 20, "song").unwrap();
        assert_eq!(p["total"], 1);
        assert_eq!(p["rows"][0]["elapsedMs"], 2000);
        assert_eq!(
            db.history_page(1, 20, "").unwrap()["rows"]
                .as_array()
                .unwrap()
                .len(),
            0
        );
        db.clear_history().unwrap();
        assert_eq!(db.history_page(0, 20, "").unwrap()["total"], 0);
    }
    #[test]
    fn loudness_storage_resolve_and_album_mean() {
        let db = Catalog::open(Path::new(":memory:")).unwrap();
        for (id, album) in [("a", "Disco"), ("b", "Disco"), ("c", "")] {
            db.db.execute("INSERT INTO tracks(id,path,title,artist,album,album_artist,folder,track,disc,genre,year,duration,size,added) VALUES(?1,?1,?1,'X',?2,'','',0,0,'','',1,1,0)", params![id, album]).unwrap();
        }
        assert_eq!(db.loudness_pending(10).unwrap().len(), 3);
        db.set_loudness("a", Some(Loudness { lufs: -10., peak: 1. })).unwrap();
        db.set_loudness("b", Some(Loudness { lufs: -20., peak: 0.5 })).unwrap();
        db.set_loudness("c", None).unwrap();
        assert!(db.loudness_pending(10).unwrap().is_empty());
        assert_eq!(db.loudness_progress().unwrap(), (3, 3));
        let a = db.resolve("a").unwrap().level.unwrap();
        assert_eq!(a.track_lufs, -10.);
        assert!(a.peak_db.abs() < 1e-6);
        // Energy mean of -10 and -20 LUFS is about -12.6, not the plain average -15.
        assert!((a.album_lufs.unwrap() + 12.596).abs() < 0.01);
        assert!(db.resolve("c").unwrap().level.is_none());
    }
    #[test]
    fn persistent_kv_and_store_scope() {
        let db = Catalog::open(Path::new(":memory:")).unwrap();
        let value = serde_json::json!({"id":"a","name":"Gym","tracks":["x"]});
        db.put("playlists", "a", &value).unwrap();
        assert_eq!(db.get("playlists", "a").unwrap(), Some(value.clone()));
        assert_eq!(db.all("playlists").unwrap(), vec![value]);
        assert!(db.get("media", "x").is_err());
        db.delete("playlists", "a").unwrap();
        assert!(db.all("playlists").unwrap().is_empty());
    }
}
pub fn album_mean(values: &[f64]) -> Option<f64> {
    if values.is_empty() {
        return None;
    }
    let energy = values.iter().map(|v| 10f64.powf(v / 10.)).sum::<f64>() / values.len() as f64;
    Some(10. * energy.log10())
}
