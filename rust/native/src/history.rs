//! Output-frame history: callback batches fixed-size counts into an SPSC ring.
//! Only the producer/worker and SQLite adapter allocate or perform I/O.
use maxound_core::{Rendered, Track};
#[cfg(feature = "device")]
use rtrb::Producer;
use std::{
    collections::BTreeMap,
    time::{SystemTime, UNIX_EPOCH},
};

pub fn unix_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
#[derive(Clone, Debug)]
pub struct Entry {
    pub id: String,
    pub track_id: String,
    pub title: String,
    pub started_at: u64,
    pub last_at: u64,
    pub frames: u64,
    pub rate: u32,
}
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Visit {
    pub main: u64,
    pub outgoing: u64,
}
#[derive(Clone, Copy, Debug, Default)]
pub struct Count {
    pub generation: u64,
    pub visit: Visit,
    pub frames: u64,
}
// One accumulator per callback invocation, flush only on a transition/end of buffer.
#[cfg(feature = "device")]
#[derive(Default)]
pub struct Batch {
    pending: Option<Count>,
}
#[cfg(feature = "device")]
impl Batch {
    pub fn add(&mut self, tx: &mut Producer<Count>, generation: u64, visit: Visit) -> u64 {
        if visit.main == 0 {
            return 0;
        }
        if let Some(p) = self.pending.as_mut() {
            if p.generation == generation && p.visit == visit {
                p.frames += 1;
                return 0;
            }
        }
        let lost = self.flush(tx);
        self.pending = Some(Count {
            generation,
            visit,
            frames: 1,
        });
        lost
    }
    pub fn flush(&mut self, tx: &mut Producer<Count>) -> u64 {
        if let Some(p) = self.pending.take() {
            if tx.push(p).is_err() {
                return p.frames;
            }
        }
        0
    }
}
const RECORDS: usize = 32768;
pub struct Visits {
    next: u64,
    prefix: String,
    current: Option<(usize, u64, u64)>,
    outgoing: u64,
    records: BTreeMap<u64, Entry>,
}
impl Visits {
    pub fn new() -> Self {
        Self {
            next: 0,
            prefix: format!("rust-{}-{}", unix_ms(), std::process::id()),
            current: None,
            outgoing: 0,
            records: BTreeMap::new(),
        }
    }
    pub fn boundary(&mut self) {
        self.current = None;
        self.outgoing = 0;
    }
    pub fn seek(&mut self) {
        if let Some((index, id, _)) = self.current {
            self.current = Some((index, id, 0))
        }
        self.outgoing = 0
    }
    pub fn stamp(&mut self, f: &Rendered, queue: &[Track], rate: u32) -> Visit {
        let previous = self.current;
        let changed = previous.map_or(true, |(i, _, pos)| i != f.queue_index || f.position < pos);
        if changed {
            self.outgoing = if f.outgoing.is_some() {
                previous.map_or(0, |(_, id, _)| id)
            } else {
                0
            };
            self.next += 1;
            if let Some(t) = queue.get(f.queue_index) {
                self.records.insert(
                    self.next,
                    Entry {
                        id: format!("{}-{}", self.prefix, self.next),
                        track_id: t.id.clone(),
                        title: t.title.clone(),
                        started_at: 0,
                        last_at: 0,
                        frames: 0,
                        rate,
                    },
                );
            }
            self.current = Some((f.queue_index, self.next, f.position));
        } else if let Some((i, id, _)) = self.current {
            self.current = Some((i, id, f.position))
        }
        if f.outgoing.is_none() {
            self.outgoing = 0
        }
        // The audio ring holds at most 4096 frames. Keep ample metadata for queued
        // visits plus any event ring backlog; no per-frame allocations. Prune in
        // batches: pruning to exactly the limit would re-run this O(n) retain on
        // every rendered frame once a long session passed the limit.
        if self.records.len() > RECORDS + RECORDS / 8 {
            let floor = self.next.saturating_sub(RECORDS as u64);
            self.records
                .retain(|id, _| *id >= floor || *id == self.outgoing);
        }
        Visit {
            main: self.current.map_or(0, |(_, id, _)| id),
            outgoing: self.outgoing,
        }
    }
    pub fn collect(&mut self, c: Count, map: &mut BTreeMap<String, Entry>) {
        let now = unix_ms();
        for id in [c.visit.main, c.visit.outgoing] {
            if id == 0 {
                continue;
            }
            if let Some(meta) = self.records.get_mut(&id) {
                if meta.started_at == 0 {
                    meta.started_at = now
                }
                let key = format!("{}-{}", meta.id, c.generation);
                let delta = map.entry(key.clone()).or_insert_with(|| {
                    let mut e = meta.clone();
                    e.id = key;
                    e.frames = 0;
                    e.started_at = now;
                    e
                });
                delta.frames = delta.frames.saturating_add(c.frames);
                delta.last_at = now;
            }
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn visit_metadata_is_bounded_and_pruned_in_batches() {
        let q = vec![Track {
            id: "a".into(),
            title: "A".into(),
            path: "a".into(),
            level: None,
        }];
        let mut v = Visits::new();
        let mut prunes = 0;
        for _ in 0..RECORDS * 3 {
            let before = v.records.len();
            // Each boundary (track change / repeat) starts a new visit.
            v.stamp(
                &Rendered {
                    queue_index: 0,
                    position: 0,
                    ..Default::default()
                },
                &q,
                1000,
            );
            v.boundary();
            if v.records.len() < before {
                prunes += 1
            }
            assert!(v.records.len() <= RECORDS + RECORDS / 8 + 1);
        }
        assert!(v.records.contains_key(&v.next));
        assert!(prunes < 32, "pruned {prunes} times");
    }
    #[test]
    fn overlap_visits_seek_and_independent_generation() {
        let q = vec![
            Track {
                id: "a".into(),
                title: "A".into(),
                path: "a".into(),
                level: None,
            },
            Track {
                id: "b".into(),
                title: "B".into(),
                path: "b".into(),
                level: None,
            },
        ];
        let mut v = Visits::new();
        let mut map = BTreeMap::new();
        let a = v.stamp(
            &Rendered {
                queue_index: 0,
                position: 1,
                ..Default::default()
            },
            &q,
            1000,
        );
        v.collect(
            Count {
                generation: 1,
                visit: a,
                frames: 100,
            },
            &mut map,
        );
        let b = v.stamp(
            &Rendered {
                queue_index: 1,
                outgoing: Some(0),
                position: 1,
                ..Default::default()
            },
            &q,
            1000,
        );
        assert_eq!(b.outgoing, a.main);
        v.collect(
            Count {
                generation: 1,
                visit: b,
                frames: 50,
            },
            &mut map,
        );
        v.seek();
        let same = v.stamp(
            &Rendered {
                queue_index: 1,
                position: 800,
                ..Default::default()
            },
            &q,
            1000,
        );
        assert_eq!(same.main, b.main);
        v.collect(
            Count {
                generation: 1,
                visit: same,
                frames: 25,
            },
            &mut map,
        );
        assert_eq!(
            map.values().find(|e| e.track_id == "a").unwrap().frames,
            150
        );
        assert_eq!(map.values().find(|e| e.track_id == "b").unwrap().frames, 75);
        v.collect(
            Count {
                generation: 2,
                visit: same,
                frames: 10,
            },
            &mut map,
        );
        assert_eq!(map.len(), 3);
    }
}
