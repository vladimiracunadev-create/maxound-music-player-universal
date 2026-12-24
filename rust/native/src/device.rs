//! CPAL audio device callback consumes a bounded SPSC ring. File IO, decoding
//! and effects execute on the owner/worker thread, never in the callback.
use crate::decoder::SymphoniaFactory;
use crate::history::{Batch, Count, Entry, Visit, Visits};
use crate::visual::{Analyzer, Signal};
use cpal::{
    traits::{DeviceTrait, HostTrait, StreamTrait},
    SampleFormat, StreamConfig,
};
use maxound_core::{AudioResult, Frame, Mixer, Options, Rendered, Track};
use rtrb::{Consumer, Producer, RingBuffer};
use std::collections::BTreeMap;
use std::{
    sync::{
        atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering},
        mpsc::{self, SyncSender, TryRecvError, TrySendError},
        Arc, Mutex,
    },
    thread,
    time::Duration,
};
const UNKNOWN: usize = usize::MAX;
const RING_FRAMES: usize = 4096;
#[derive(Clone, Copy, Debug)]
struct Stamped {
    epoch: u64,
    frame: Rendered,
    visit: Visit,
}
struct Shared {
    rate: AtomicU64,
    epoch: AtomicU64,
    paused: AtomicBool,
    loaded: AtomicBool,
    audible: AtomicBool,
    eof: AtomicBool,
    ended: AtomicBool,
    index: AtomicUsize,
    position: AtomicU64,
    duration: AtomicU64,
    outgoing: AtomicUsize,
    session: AtomicU64,
    underruns: AtomicU64,
    device_error: AtomicBool,
    error: Mutex<String>,
    history_enabled: AtomicBool,
    history_generation: AtomicU64,
    history_lost: AtomicU64,
    history_dirty: Mutex<BTreeMap<String, Entry>>,
    visual_enabled: AtomicBool,
    visual_signal: Mutex<Option<Signal>>,
}
impl Shared {
    fn new() -> Self {
        Self {
            rate: AtomicU64::new(48000),
            epoch: AtomicU64::new(1),
            paused: AtomicBool::new(true),
            loaded: AtomicBool::new(false),
            audible: AtomicBool::new(false),
            eof: AtomicBool::new(false),
            ended: AtomicBool::new(false),
            index: AtomicUsize::new(UNKNOWN),
            position: AtomicU64::new(0),
            duration: AtomicU64::new(0),
            outgoing: AtomicUsize::new(UNKNOWN),
            session: AtomicU64::new(0),
            underruns: AtomicU64::new(0),
            device_error: AtomicBool::new(false),
            error: Mutex::new(String::new()),
            history_enabled: AtomicBool::new(true),
            history_generation: AtomicU64::new(1),
            history_lost: AtomicU64::new(0),
            history_dirty: Mutex::new(BTreeMap::new()),
            visual_enabled: AtomicBool::new(false),
            visual_signal: Mutex::new(None),
        }
    }
    fn err(&self, s: String) {
        if let Ok(mut lock) = self.error.lock() {
            *lock = s
        }
    }
    fn flush(&self) {
        self.epoch.fetch_add(1, Ordering::AcqRel);
        self.eof.store(false, Ordering::Release);
        self.ended.store(false, Ordering::Release);
        self.audible.store(false, Ordering::Release);
        self.outgoing.store(UNKNOWN, Ordering::Release);
        if let Ok(mut signal) = self.visual_signal.lock() {
            *signal = None;
        }
    }
}
#[cfg_attr(feature = "library", derive(serde::Serialize))]
#[cfg_attr(feature = "library", serde(rename_all = "camelCase"))]
#[derive(Debug, Clone)]
pub struct Status {
    pub sample_rate: u64,
    pub playing: bool,
    pub audible: bool,
    pub loaded: bool,
    pub ended: bool,
    pub queue_index: Option<usize>,
    pub position_seconds: f64,
    pub duration_seconds: f64,
    pub outgoing_index: Option<usize>,
    pub session_ms: u64,
    pub underruns: u64,
    pub history_lost_frames: u64,
    pub error: String,
}
enum Command {
    Load(Vec<Track>, usize, f64, bool),
    Seek(f64),
    Options(Options),
    Next,
    Previous,
    Play,
    Pause,
    Stop,
    Shutdown,
}
pub struct DevicePlayer {
    tx: SyncSender<Command>,
    state: Arc<Shared>,
}
impl DevicePlayer {
    pub fn new() -> AudioResult<Self> {
        let state = Arc::new(Shared::new());
        let s = state.clone();
        let (tx, rx) = mpsc::sync_channel(64);
        let (ready_tx, ready_rx) = mpsc::sync_channel(1);
        thread::Builder::new()
            .name("maxound-audio-owner".into())
            .spawn(move || match setup_device(s.clone()) {
                Ok((stream, producer, history_rx, rate)) => {
                    let _ = ready_tx.send(Ok(()));
                    run_worker(producer, history_rx, rx, s, rate);
                    drop(stream);
                }
                Err(e) => {
                    let _ = ready_tx.send(Err(e));
                }
            })
            .map_err(|e| e.to_string())?;
        ready_rx
            .recv_timeout(Duration::from_secs(15))
            .map_err(|e| e.to_string())??;
        Ok(Self { tx, state })
    }
    fn send(&self, c: Command) -> AudioResult<()> {
        self.tx.try_send(c).map_err(|e| match e {
            TrySendError::Full(_) => "Motor de audio ocupado; vuelve a intentar".into(),
            TrySendError::Disconnected(_) => "Motor de audio cerrado".into(),
        })
    }
    pub fn load(
        &self,
        queue: Vec<Track>,
        cursor: usize,
        position: f64,
        play: bool,
    ) -> AudioResult<()> {
        self.send(Command::Load(queue, cursor, position, play))
    }
    pub fn play(&self) -> AudioResult<()> {
        self.send(Command::Play)
    }
    pub fn pause(&self) -> AudioResult<()> {
        self.state.paused.store(true, Ordering::Release);
        self.state.audible.store(false, Ordering::Release);
        self.send(Command::Pause)
    }
    pub fn seek(&self, seconds: f64) -> AudioResult<()> {
        self.send(Command::Seek(seconds))
    }
    pub fn failed(&self) -> bool {
        self.state.device_error.load(Ordering::Acquire)
    }
    pub fn set_options(&self, options: Options) -> AudioResult<()> {
        self.send(Command::Options(options))
    }
    pub fn next(&self) -> AudioResult<()> {
        self.send(Command::Next)
    }
    pub fn previous(&self) -> AudioResult<()> {
        self.send(Command::Previous)
    }
    pub fn stop(&self) -> AudioResult<()> {
        self.state.paused.store(true, Ordering::Release);
        self.state.audible.store(false, Ordering::Release);
        self.send(Command::Stop)
    }
    pub fn reset_session(&self) {
        self.state.session.store(0, Ordering::Release)
    }
    pub fn restore_session(&self, ms: u64) {
        let rate = self.state.rate.load(Ordering::Relaxed);
        self.state
            .session
            .store(ms.saturating_mul(rate) / 1000, Ordering::Release)
    }
    pub fn set_history_enabled(&self, enabled: bool) {
        if self.state.history_enabled.swap(enabled, Ordering::AcqRel) != enabled {
            self.state.history_generation.fetch_add(1, Ordering::AcqRel);
        }
    }
    pub fn clear_history(&self) {
        let mut dirty = self.state.history_dirty.lock().unwrap();
        self.state.history_generation.fetch_add(1, Ordering::AcqRel);
        dirty.clear();
        self.state.history_lost.store(0, Ordering::Release);
    }
    pub fn take_history(&self) -> Vec<Entry> {
        std::mem::take(&mut *self.state.history_dirty.lock().unwrap())
            .into_values()
            .collect()
    }
    pub fn restore_history(&self, records: Vec<Entry>) {
        let mut dirty = self.state.history_dirty.lock().unwrap();
        for e in records {
            dirty
                .entry(e.id.clone())
                .and_modify(|old| {
                    old.frames = old.frames.saturating_add(e.frames);
                    old.started_at = old.started_at.min(e.started_at);
                    old.last_at = old.last_at.max(e.last_at)
                })
                .or_insert(e);
        }
    }
    pub fn set_visual_enabled(&self, enabled: bool) {
        self.state.visual_enabled.store(enabled, Ordering::Release);
        if !enabled {
            if let Ok(mut signal) = self.state.visual_signal.lock() {
                *signal = None;
            }
        }
    }
    pub fn visual(&self) -> Option<Signal> {
        if !self.state.visual_enabled.load(Ordering::Acquire)
            || !self.state.audible.load(Ordering::Acquire)
        {
            return None;
        }
        self.state.visual_signal.lock().ok()?.clone()
    }
    pub fn status(&self) -> Status {
        let s = &self.state;
        let rate = s.rate.load(Ordering::Acquire).max(1);
        let index = s.index.load(Ordering::Acquire);
        let out = s.outgoing.load(Ordering::Acquire);
        Status {
            sample_rate: rate,
            playing: s.loaded.load(Ordering::Acquire)
                && !s.paused.load(Ordering::Acquire)
                && !s.device_error.load(Ordering::Acquire),
            audible: s.audible.load(Ordering::Acquire) && !s.device_error.load(Ordering::Acquire),
            loaded: s.loaded.load(Ordering::Acquire),
            ended: s.ended.load(Ordering::Acquire),
            queue_index: (index != UNKNOWN).then_some(index),
            position_seconds: s.position.load(Ordering::Acquire) as f64 / rate as f64,
            duration_seconds: s.duration.load(Ordering::Acquire) as f64 / rate as f64,
            outgoing_index: (out != UNKNOWN).then_some(out),
            session_ms: s.session.load(Ordering::Acquire).saturating_mul(1000) / rate,
            underruns: s.underruns.load(Ordering::Acquire),
            history_lost_frames: s.history_lost.load(Ordering::Acquire),
            error: if s.device_error.load(Ordering::Acquire) {
                "Dispositivo de audio no disponible".into()
            } else {
                s.error.lock().map(|v| v.clone()).unwrap_or_default()
            },
        }
    }
}
impl Drop for DevicePlayer {
    fn drop(&mut self) {
        let _ = self.tx.try_send(Command::Shutdown);
    }
}
fn callback<T: Copy>(
    data: &mut [T],
    channels: usize,
    consumer: &mut Consumer<Stamped>,
    s: &Shared,
    convert: impl Fn(f32) -> T,
    mut history_tx: Option<&mut Producer<Count>>,
) {
    let mut count = 0u64;
    let mut under = 0u64;
    let mut batch = Batch::default();
    let mut history_lost = 0;
    for samples in data.chunks_mut(channels) {
        let epoch = s.epoch.load(Ordering::Acquire);
        // Discard stale frames on seek, but don't consume valid ones while paused.
        while consumer.peek().is_ok_and(|f| f.epoch != epoch) {
            let _ = consumer.pop();
        }
        let mut audio = Frame::ZERO;
        if !s.paused.load(Ordering::Acquire) {
            match consumer.pop() {
                Ok(entry) if entry.epoch == s.epoch.load(Ordering::Acquire) => {
                    let f = entry.frame;
                    audio = f.audio;
                    count += 1;
                    if s.history_enabled.load(Ordering::Acquire) {
                        if let Some(tx) = history_tx.as_deref_mut() {
                            history_lost += batch.add(
                                tx,
                                s.history_generation.load(Ordering::Acquire),
                                entry.visit,
                            )
                        }
                    }
                    s.index.store(f.queue_index, Ordering::Relaxed);
                    s.position.store(f.position, Ordering::Relaxed);
                    s.duration.store(f.duration, Ordering::Relaxed);
                    s.outgoing
                        .store(f.outgoing.unwrap_or(UNKNOWN), Ordering::Relaxed);
                }
                Ok(_) => {}
                Err(_) => {
                    if s.eof.load(Ordering::Acquire) {
                        s.ended.store(true, Ordering::Release);
                        s.paused.store(true, Ordering::Release)
                    } else {
                        under += 1
                    }
                }
            }
        }
        for (i, x) in samples.iter_mut().enumerate() {
            *x = convert(if channels == 1 {
                (audio.l + audio.r) * 0.5
            } else if i == 0 {
                audio.l
            } else if i == 1 {
                audio.r
            } else {
                0.
            });
        }
    }
    if let Some(tx) = history_tx {
        history_lost += batch.flush(tx)
    }
    if history_lost > 0 {
        s.history_lost.fetch_add(history_lost, Ordering::Relaxed);
    }
    // One session count per emitted device frame, not per deck.
    s.session.fetch_add(count, Ordering::Relaxed);
    s.underruns.fetch_add(under, Ordering::Relaxed);
    s.audible.store(
        count > 0 && !s.paused.load(Ordering::Acquire),
        Ordering::Release,
    );
}
fn setup_device(
    s: Arc<Shared>,
) -> AudioResult<(cpal::Stream, Producer<Stamped>, Consumer<Count>, u32)> {
    let device = cpal::default_host()
        .default_output_device()
        .ok_or("Sin dispositivo de salida")?;
    let supported = device.default_output_config().map_err(|e| e.to_string())?;
    let format = supported.sample_format();
    let config: StreamConfig = supported.into();
    let rate = config.sample_rate;
    let channels = config.channels as usize;
    if channels == 0 {
        return Err("Sin canales de salida".into());
    }
    s.rate.store(rate as u64, Ordering::Release);
    let (producer, mut consumer) = RingBuffer::new(RING_FRAMES);
    let (mut history_tx, history_rx) = RingBuffer::new(16384);
    let error = s.clone();
    let err = move |_| {
        error.device_error.store(true, Ordering::Release);
        error.paused.store(true, Ordering::Release);
    };
    let stream = match format {
        SampleFormat::F32 => device.build_output_stream(
            config.clone(),
            move |data: &mut [f32], _| {
                callback(
                    data,
                    channels,
                    &mut consumer,
                    &s,
                    |x| x,
                    Some(&mut history_tx),
                )
            },
            err,
            None,
        ),
        SampleFormat::I16 => device.build_output_stream(
            config.clone(),
            move |data: &mut [i16], _| {
                callback(
                    data,
                    channels,
                    &mut consumer,
                    &s,
                    |x| (x.clamp(-1., 1.) * 32767.) as i16,
                    Some(&mut history_tx),
                )
            },
            err,
            None,
        ),
        SampleFormat::U16 => device.build_output_stream(
            config.clone(),
            move |data: &mut [u16], _| {
                callback(
                    data,
                    channels,
                    &mut consumer,
                    &s,
                    |x| ((x.clamp(-1., 1.) + 1.) * 32767.5) as u16,
                    Some(&mut history_tx),
                )
            },
            err,
            None,
        ),
        _ => return Err(format!("Formato de dispositivo no admitido: {format:?}")),
    }
    .map_err(|e| e.to_string())?;
    stream.play().map_err(|e| e.to_string())?;
    Ok((stream, producer, history_rx, rate))
}
fn frame_at(sec: f64, rate: u32) -> u64 {
    if sec.is_finite() {
        (sec.max(0.) * rate as f64) as u64
    } else {
        0
    }
}
fn run_worker(
    mut producer: Producer<Stamped>,
    mut history_rx: Consumer<Count>,
    rx: mpsc::Receiver<Command>,
    s: Arc<Shared>,
    rate: u32,
) {
    let mut mixer = Mixer::new(SymphoniaFactory, rate);
    let mut visits = Visits::new();
    let mut analyzer = Analyzer::new(rate);
    let mut visual_epoch = 0;
    let mut visual_active = false;
    'run: loop {
        if history_rx.slots() > 0 {
            let mut dirty = s.history_dirty.lock().unwrap();
            while let Ok(c) = history_rx.pop() {
                if c.generation == s.history_generation.load(Ordering::Acquire) {
                    visits.collect(c, &mut dirty)
                }
            }
        }
        for _ in 0..16 {
            let cmd = match rx.try_recv() {
                Ok(c) => c,
                Err(TryRecvError::Empty) => break,
                Err(TryRecvError::Disconnected) => break 'run,
            };
            let result = match cmd {
                Command::Shutdown => break 'run,
                Command::Load(queue, cursor, pos, play) => {
                    s.paused.store(true, Ordering::Release);
                    s.loaded.store(false, Ordering::Release);
                    visits.boundary();
                    s.flush();
                    s.index.store(cursor, Ordering::Release);
                    s.position.store(frame_at(pos, rate), Ordering::Release);
                    s.duration.store(0, Ordering::Release);
                    s.err(String::new());
                    let r = mixer.load(queue, cursor, frame_at(pos, rate));
                    s.loaded.store(r.is_ok(), Ordering::Release);
                    s.paused.store(!play || r.is_err(), Ordering::Release);
                    r
                }
                Command::Seek(pos) => {
                    visits.seek();
                    s.flush();
                    s.position.store(frame_at(pos, rate), Ordering::Release);
                    mixer.seek(frame_at(pos, rate))
                }
                Command::Options(opts) => {
                    mixer.set_options(opts);
                    Ok(())
                }
                Command::Play => {
                    if s.loaded.load(Ordering::Acquire) {
                        s.paused.store(false, Ordering::Release)
                    }
                    Ok(())
                }
                Command::Pause => {
                    s.paused.store(true, Ordering::Release);
                    s.audible.store(false, Ordering::Release);
                    Ok(())
                }
                Command::Next => {
                    visits.boundary();
                    s.flush();
                    mixer.next_track()
                }
                Command::Previous => {
                    visits.boundary();
                    s.flush();
                    mixer.previous_track()
                }
                Command::Stop => {
                    visits.boundary();
                    s.flush();
                    mixer.stop();
                    s.loaded.store(false, Ordering::Release);
                    s.paused.store(true, Ordering::Release);
                    s.index.store(UNKNOWN, Ordering::Release);
                    s.position.store(0, Ordering::Release);
                    s.duration.store(0, Ordering::Release);
                    Ok(())
                }
            };
            if let Err(e) = result {
                s.err(e);
                s.paused.store(true, Ordering::Release)
            }
        }
        if !mixer.active() {
            s.eof.store(true, Ordering::Release);
            thread::sleep(Duration::from_millis(3));
            continue;
        }
        if producer.slots() == 0 {
            thread::sleep(Duration::from_millis(2));
            continue;
        }
        let count = producer.slots().min(256);
        let epoch = s.epoch.load(Ordering::Acquire);
        let enabled = s.visual_enabled.load(Ordering::Acquire);
        if visual_epoch != epoch || enabled != visual_active {
            analyzer.reset();
            visual_epoch = epoch;
            visual_active = enabled;
        }
        for _ in 0..count {
            match mixer.render_one() {
                Ok(Some(frame)) => {
                    if enabled {
                        if let Some(signal) = analyzer.push(frame.audio) {
                            if let Ok(mut current) = s.visual_signal.lock() {
                                *current = Some(signal);
                            }
                        }
                    }
                    let visit = visits.stamp(&frame, mixer.queue(), rate);
                    if producer
                        .push(Stamped {
                            epoch,
                            frame,
                            visit,
                        })
                        .is_err()
                    {
                        break;
                    }
                }
                Ok(None) => {
                    s.eof.store(true, Ordering::Release);
                    break;
                }
                Err(e) => {
                    s.err(e);
                    s.eof.store(true, Ordering::Release);
                    mixer.stop();
                    break;
                }
            }
        }
        if let Some(w) = mixer.last_warning.take() {
            s.err(w)
        }
    }
    s.paused.store(true, Ordering::Release);
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn command_queue_saturation_returns_instead_of_blocking() {
        let (tx, _rx) = mpsc::sync_channel(1);
        let p = DevicePlayer {
            tx,
            state: Arc::new(Shared::new()),
        };
        p.send(Command::Play).unwrap();
        let start = std::time::Instant::now();
        assert!(p.send(Command::Play).is_err());
        assert!(start.elapsed() < Duration::from_millis(100));
    }
    #[test]
    fn callback_count_and_pause_no_double() {
        let s = Shared::new();
        s.paused.store(false, Ordering::Release);
        let (mut tx, mut rx) = RingBuffer::new(16);
        for i in 0..4 {
            tx.push(Stamped {
                epoch: 1,
                visit: Visit::default(),
                frame: Rendered {
                    audio: Frame::mono(0.25),
                    position: i,
                    outgoing: Some(0),
                    ..Rendered::default()
                },
            })
            .unwrap()
        }
        let mut out = [0f32; 4];
        callback(&mut out, 2, &mut rx, &s, |x| x, None);
        assert_eq!(s.session.load(Ordering::Relaxed), 2);
        assert_eq!(out, [0.25; 4]);
        s.paused.store(true, Ordering::Release);
        callback(&mut out, 2, &mut rx, &s, |x| x, None);
        assert_eq!(s.session.load(Ordering::Relaxed), 2);
        assert_eq!(out, [0.; 4]);
        assert_eq!(rx.slots(), 2);
        s.paused.store(false, Ordering::Release);
        callback(&mut out, 2, &mut rx, &s, |x| x, None);
        assert_eq!(s.session.load(Ordering::Relaxed), 4);
    }
    #[test]
    fn history_counts_each_deck_but_exercise_counts_once() {
        let s = Shared::new();
        s.paused.store(false, Ordering::Release);
        let (mut tx, mut rx) = RingBuffer::new(16);
        let (mut htx, mut hrx) = RingBuffer::new(16);
        for i in 0..4 {
            tx.push(Stamped {
                epoch: 1,
                frame: Rendered {
                    audio: Frame::mono(0.25),
                    position: i,
                    ..Default::default()
                },
                visit: Visit {
                    main: 2,
                    outgoing: 1,
                },
            })
            .unwrap();
        }
        let mut out = [0f32; 4];
        callback(&mut out, 2, &mut rx, &s, |x| x, Some(&mut htx));
        let first = hrx.pop().unwrap();
        assert_eq!(first.frames, 2);
        assert_eq!(
            first.visit,
            Visit {
                main: 2,
                outgoing: 1
            }
        );
        assert_eq!(s.session.load(Ordering::Relaxed), 2);
        s.paused.store(true, Ordering::Release);
        callback(&mut out, 2, &mut rx, &s, |x| x, Some(&mut htx));
        assert!(hrx.pop().is_err());
        s.paused.store(false, Ordering::Release);
        s.history_enabled.store(false, Ordering::Release);
        callback(&mut out, 2, &mut rx, &s, |x| x, Some(&mut htx));
        assert!(hrx.pop().is_err());
        assert_eq!(s.session.load(Ordering::Relaxed), 4);
    }
    #[test]
    fn stale_epoch_discarded_without_losing_new_pause_frame() {
        let s = Shared::new();
        s.flush();
        let (mut tx, mut rx) = RingBuffer::new(16);
        tx.push(Stamped {
            epoch: 1,
            visit: Visit::default(),
            frame: Rendered::default(),
        })
        .unwrap();
        tx.push(Stamped {
            epoch: 2,
            visit: Visit::default(),
            frame: Rendered {
                audio: Frame::mono(0.5),
                ..Rendered::default()
            },
        })
        .unwrap();
        let mut out = [0f32; 2];
        callback(&mut out, 2, &mut rx, &s, |x| x, None);
        assert_eq!(rx.slots(), 1);
        s.paused.store(false, Ordering::Release);
        callback(&mut out, 2, &mut rx, &s, |x| x, None);
        assert_eq!(out, [0.5; 2]);
    }
}
