use crate::{
    dsp::gains,
    silence::{self, Bounds, Silence},
    tempo::{speed, Tempo},
    AudioResult, Crossfeed, Curve, EqGains, Equalizer, Frame,
};
pub const BLOCK: usize = 256;

#[derive(Clone, Debug, PartialEq)]
pub struct Track {
    pub id: String,
    pub path: String,
    pub title: String,
    /// Measured loudness; None plays at its original level.
    pub level: Option<Level>,
}
/// Integrated loudness of a track (and of its album) in LUFS, sample peak in dBFS.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Level {
    pub track_lufs: f32,
    pub album_lufs: Option<f32>,
    pub peak_db: f32,
}
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub enum Normalize {
    Off,
    #[default]
    Track,
    Album,
}
/// Most a quiet track is lifted, on top of the -1 dBFS peak guard.
pub const MAX_BOOST_DB: f64 = 6.;
pub fn level_gain(level: Option<Level>, options: &Options) -> f32 {
    let Some(l) = level else { return 1. };
    let lufs = match options.normalize {
        Normalize::Off => return 1.,
        Normalize::Track => l.track_lufs,
        Normalize::Album => l.album_lufs.unwrap_or(l.track_lufs),
    };
    crate::loudness::gain(
        lufs as f64,
        10f32.powf(l.peak_db / 20.),
        options.target_lufs.clamp(-30., -5.) as f64,
        MAX_BOOST_DB,
    )
}
pub trait AudioSource: Send {
    /// Write at most output.len() stereo frames at the engine's sample rate.
    /// Zero means EOF. The caller may reuse the supplied buffer.
    fn read(&mut self, output: &mut [Frame]) -> AudioResult<usize>;
    fn seek(&mut self, frame: u64) -> AudioResult<()>;
    fn duration_frames(&self) -> Option<u64>;
}
pub trait Factory: Send {
    fn open(&mut self, track: &Track, rate: u32) -> AudioResult<Box<dyn AudioSource>>;
}
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub enum Mode {
    #[default]
    Normal,
    Gapless,
    Crossfade,
}
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub enum Repeat {
    #[default]
    Off,
    All,
    One,
}
#[derive(Clone, Copy, Debug)]
pub struct Options {
    pub mode: Mode,
    pub overlap_seconds: f32,
    pub curve: Curve,
    pub silence: Silence,
    pub repeat: Repeat,
    pub volume: f32,
    pub eq: EqGains,
    /// Nivel de crossfeed para audífonos (0 = desactivado), ver [`Crossfeed::set`].
    pub crossfeed: f32,
    pub playback_rate: f32,
    pub preserve_pitch: bool,
    pub normalize: Normalize,
    pub target_lufs: f32,
}
impl Default for Options {
    fn default() -> Self {
        Self {
            mode: Mode::Normal,
            overlap_seconds: 6.,
            curve: Curve::Linear,
            silence: Silence::default(),
            repeat: Repeat::Off,
            volume: 0.8,
            eq: EqGains::default(),
            crossfeed: 0.,
            playback_rate: 1.,
            preserve_pitch: true,
            normalize: Normalize::Track,
            target_lufs: -14.,
        }
    }
}
#[derive(Clone, Copy, Debug, Default)]
pub struct Rendered {
    pub audio: Frame,
    pub queue_index: usize,
    pub position: u64,
    pub duration: u64,
    pub outgoing: Option<usize>,
}
struct Deck {
    index: usize,
    source: Box<dyn AudioSource>,
    bounds: Bounds,
    pos: u64,
    tempo: Tempo,
    level: Option<Level>,
    gain: f32,
}
impl Deck {
    fn open(
        index: usize,
        track: &Track,
        factory: &mut dyn Factory,
        rate: u32,
        options: Options,
    ) -> AudioResult<Self> {
        let mut source = factory.open(track, rate)?;
        let mut bounds = Bounds {
            start: 0,
            end: source.duration_frames(),
        };
        if options.silence.enabled {
            match silence::analyze(&mut *source, rate, options.silence) {
                Ok(b) => bounds = b,
                Err(_) => {
                    source = factory.open(track, rate)?;
                    bounds = Bounds {
                        start: 0,
                        end: source.duration_frames(),
                    };
                }
            }
        }
        if bounds.start > 0 {
            source.seek(bounds.start)?
        }
        Ok(Self {
            index,
            level: track.level,
            gain: level_gain(track.level, &options),
            source,
            bounds,
            pos: bounds.start,
            tempo: Tempo::new(
                rate,
                bounds.start,
                bounds.end,
                options.playback_rate,
                options.preserve_pitch,
            ),
        })
    }
    fn seek(&mut self, target: u64) -> AudioResult<()> {
        let target = target
            .max(self.bounds.start)
            .min(self.bounds.end.unwrap_or(u64::MAX));
        self.tempo
            .reset(&mut *self.source, target, self.bounds.end)?;
        self.pos = target;
        Ok(())
    }
    fn remaining(&self) -> Option<u64> {
        self.tempo.remaining()
    }
    fn next(&mut self) -> AudioResult<Option<Frame>> {
        let f = self.tempo.next(&mut *self.source)?;
        self.pos = self.tempo.position();
        Ok(f.map(|f| if self.gain == 1. { f } else { f.scale(self.gain) }))
    }
    fn set_tempo(&mut self, rate: f32, preserve: bool) {
        self.tempo.set(rate, preserve)
    }
}
struct Fade {
    frames: u64,
    done: u64,
}
/// Native render producer: render on a disk/decode worker, not the output
/// callback. Two sources maximum, fixed-size buffers per deck.
pub struct Mixer<F: Factory> {
    factory: F,
    rate: u32,
    queue: Vec<Track>,
    options: Options,
    eq: Equalizer,
    crossfeed: Crossfeed,
    current: Option<Deck>,
    next: Option<Deck>,
    fade: Option<Fade>,
    pub last_warning: Option<String>,
}
impl<F: Factory> Mixer<F> {
    pub fn new(factory: F, rate: u32) -> Self {
        let rate = rate.max(1);
        Self {
            factory,
            rate,
            queue: Vec::new(),
            options: Options::default(),
            eq: Equalizer::new(rate),
            crossfeed: Crossfeed::new(rate),
            current: None,
            next: None,
            fade: None,
            last_warning: None,
        }
    }
    pub fn rate(&self) -> u32 {
        self.rate
    }
    pub fn queue(&self) -> &[Track] {
        &self.queue
    }
    pub fn options(&self) -> Options {
        self.options
    }
    pub fn current_index(&self) -> Option<usize> {
        self.fade
            .as_ref()
            .and_then(|_| self.next.as_ref().map(|d| d.index))
            .or_else(|| self.current.as_ref().map(|d| d.index))
    }
    pub fn active(&self) -> bool {
        self.current.is_some()
    }
    pub fn set_options(&mut self, mut options: Options) {
        options.overlap_seconds = options.overlap_seconds.clamp(1., 20.);
        options.volume = options.volume.clamp(0., 1.);
        options.playback_rate = speed(options.playback_rate);
        // A new gain takes effect on the next track: changing it mid-song is audible.
        if let Some(d) = self.current.as_mut() {
            d.set_tempo(options.playback_rate, options.preserve_pitch)
        }
        if let Some(d) = self.next.as_mut() {
            d.set_tempo(options.playback_rate, options.preserve_pitch);
            d.gain = level_gain(d.level, &options)
        }
        if self.options.eq != options.eq {
            self.eq.set(options.eq)
        }
        if self.options.crossfeed != options.crossfeed {
            self.crossfeed.set(options.crossfeed)
        }
        let change_preload = self.options.mode != options.mode
            || self.options.repeat != options.repeat
            || self.options.silence.enabled != options.silence.enabled
            || self.options.silence.threshold_db != options.silence.threshold_db
            || self.options.silence.minimum_seconds != options.silence.minimum_seconds
            || self.options.silence.max_seconds != options.silence.max_seconds;
        self.options = options;
        if change_preload && self.fade.is_none() {
            self.next = None;
            self.prepare();
        }
    }
    pub fn load(&mut self, queue: Vec<Track>, cursor: usize, seek: u64) -> AudioResult<()> {
        if queue.is_empty() || cursor >= queue.len() {
            return Err("Cola vacía o cursor incorrecto".into());
        }
        self.queue = queue;
        self.current = None;
        self.next = None;
        self.fade = None;
        self.last_warning = None;
        let mut deck = Deck::open(
            cursor,
            &self.queue[cursor],
            &mut self.factory,
            self.rate,
            self.options,
        )?;
        if seek > 0 {
            deck.seek(seek)?
        }
        self.current = Some(deck);
        self.prepare();
        Ok(())
    }
    pub fn stop(&mut self) {
        self.current = None;
        self.next = None;
        self.fade = None;
        self.queue.clear()
    }
    fn upcoming(&self, index: usize, automatic: bool) -> Option<usize> {
        if automatic && self.options.repeat == Repeat::One {
            return Some(index);
        }
        if index + 1 < self.queue.len() {
            Some(index + 1)
        } else if self.options.repeat == Repeat::All && !self.queue.is_empty() {
            Some(0)
        } else {
            None
        }
    }
    fn prepare(&mut self) {
        if self.options.mode == Mode::Normal || self.fade.is_some() || self.next.is_some() {
            return;
        }
        if let Some(i) = self
            .current
            .as_ref()
            .and_then(|d| self.upcoming(d.index, true))
        {
            match Deck::open(
                i,
                &self.queue[i],
                &mut self.factory,
                self.rate,
                self.options,
            ) {
                Ok(d) => self.next = Some(d),
                Err(e) => self.last_warning = Some(e),
            }
        }
    }
    fn select(&mut self, index: usize) -> AudioResult<()> {
        if index >= self.queue.len() {
            return Err("Pista fuera de cola".into());
        }
        self.current = Some(Deck::open(
            index,
            &self.queue[index],
            &mut self.factory,
            self.rate,
            self.options,
        )?);
        self.next = None;
        self.fade = None;
        self.prepare();
        Ok(())
    }
    pub fn next_track(&mut self) -> AudioResult<()> {
        if let Some(i) = self.current_index().and_then(|i| self.upcoming(i, false)) {
            self.select(i)
        } else {
            self.stop();
            Ok(())
        }
    }
    pub fn previous_track(&mut self) -> AudioResult<()> {
        if let Some(i) = self.current_index() {
            self.select(i.saturating_sub(1))
        } else {
            Ok(())
        }
    }
    pub fn seek(&mut self, frame: u64) -> AudioResult<()> {
        if self.fade.is_some() {
            self.promote();
        }
        if let Some(d) = self.current.as_mut() {
            d.seek(frame)?
        }
        Ok(())
    }
    fn promote(&mut self) {
        self.current = self.next.take();
        self.fade = None;
        self.prepare()
    }
    fn advance_eof(&mut self) -> AudioResult<bool> {
        if self.next.is_some() {
            self.promote();
            return Ok(true);
        }
        if let Some(i) = self
            .current
            .as_ref()
            .and_then(|d| self.upcoming(d.index, true))
        {
            self.select(i)?;
            return Ok(true);
        }
        self.current = None;
        self.fade = None;
        Ok(false)
    }
    fn maybe_fade(&mut self) {
        if self.options.mode != Mode::Crossfade || self.fade.is_some() {
            return;
        }
        if let (Some(a), Some(b)) = (&self.current, &self.next) {
            if let (Some(rem), Some(da), Some(db)) =
                (a.remaining(), a.bounds.duration(), b.bounds.duration())
            {
                let max = (self.options.overlap_seconds * self.rate as f32) as u64;
                let rate = self.options.playback_rate as f64;
                let frames = max
                    .min((da as f64 / rate / 2.) as u64)
                    .min((db as f64 / rate / 2.) as u64);
                if frames > 1 && rem > 0 && rem <= frames {
                    self.fade = Some(Fade {
                        frames: rem,
                        done: 0,
                    })
                }
            }
        }
    }
    fn output(
        &mut self,
        frame: Frame,
        index: usize,
        pos: u64,
        dur: Option<u64>,
        outgoing: Option<usize>,
    ) -> Rendered {
        Rendered {
            audio: self.crossfeed.process(self.eq.process(frame.scale(self.options.volume))),
            queue_index: index,
            position: pos,
            duration: dur.unwrap_or(0),
            outgoing,
        }
    }
    /// Returns media frames only. The device callback supplies underrun silence
    /// separately, so a session timer must count emitted media frames, not ticks.
    pub fn render_one(&mut self) -> AudioResult<Option<Rendered>> {
        // Bounded loop prevents endless repeat of empty/corrupt tracks.
        for _ in 0..=self.queue.len().min(1024) {
            if self.current.is_none() {
                return Ok(None);
            }
            self.maybe_fade();
            if let Some(fade) = self.fade.as_mut() {
                let a = self.current.as_mut().expect("fade outgoing");
                let b = self.next.as_mut().expect("fade incoming");
                let fa = a.next()?;
                let fb = b.next()?;
                if let Some(fb) = fb {
                    let p = if fade.frames > 1 {
                        fade.done as f32 / (fade.frames - 1) as f32
                    } else {
                        1.
                    };
                    let (ga, gb) = gains(p, self.options.curve);
                    let mixed = fa.map_or(fb, |fa| fa.combine(fb, ga, gb));
                    let index = b.index;
                    let pos = b.pos;
                    let dur = b.bounds.end;
                    let old = a.index;
                    fade.done += 1;
                    let done = fade.done >= fade.frames || fa.is_none();
                    let out = self.output(mixed, index, pos, dur, Some(old));
                    if done {
                        self.promote()
                    }
                    return Ok(Some(out));
                } else {
                    // Incoming ended unexpectedly. Continue the outgoing deck.
                    self.fade = None;
                    self.next = None;
                    if let Some(fa) = fa {
                        let a = self.current.as_ref().unwrap();
                        let (index, pos, dur) = (a.index, a.pos, a.bounds.end);
                        return Ok(Some(self.output(fa, index, pos, dur, None)));
                    }
                }
            } else {
                let d = self.current.as_mut().unwrap();
                if let Some(frame) = d.next()? {
                    let (index, pos, dur) = (d.index, d.pos, d.bounds.end);
                    return Ok(Some(self.output(frame, index, pos, dur, None)));
                }
            }
            if !self.advance_eof()? {
                return Ok(None);
            }
        }
        self.stop();
        Ok(None)
    }
    pub fn render(&mut self, output: &mut [Rendered]) -> AudioResult<usize> {
        let mut n = 0;
        for frame in output {
            match self.render_one()? {
                Some(x) => {
                    *frame = x;
                    n += 1
                }
                None => break,
            }
        }
        Ok(n)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    struct Memory {
        data: Vec<Frame>,
        at: usize,
    }
    impl AudioSource for Memory {
        fn read(&mut self, out: &mut [Frame]) -> AudioResult<usize> {
            let n = out.len().min(self.data.len().saturating_sub(self.at));
            out[..n].copy_from_slice(&self.data[self.at..self.at + n]);
            self.at += n;
            Ok(n)
        }
        fn seek(&mut self, frame: u64) -> AudioResult<()> {
            self.at = (frame as usize).min(self.data.len());
            Ok(())
        }
        fn duration_frames(&self) -> Option<u64> {
            Some(self.data.len() as u64)
        }
    }
    struct MemoryFactory;
    impl Factory for MemoryFactory {
        fn open(&mut self, t: &Track, _: u32) -> AudioResult<Box<dyn AudioSource>> {
            let v = if t.id == "a" { 0.5 } else { -0.5 };
            Ok(Box::new(Memory {
                data: vec![Frame::mono(v); 100],
                at: 0,
            }))
        }
    }
    fn tracks() -> Vec<Track> {
        ["a", "b"]
            .into_iter()
            .map(|id| Track {
                id: id.into(),
                path: id.into(),
                title: id.into(),
                level: None,
            })
            .collect()
    }
    #[test]
    fn overlap_samples_once() {
        let mut m = Mixer::new(MemoryFactory, 10);
        m.set_options(Options {
            mode: Mode::Crossfade,
            overlap_seconds: 2.,
            volume: 1.,
            ..Options::default()
        });
        m.load(tracks(), 0, 0).unwrap();
        let mut v = Vec::new();
        while let Some(f) = m.render_one().unwrap() {
            v.push(f)
        }
        assert_eq!(v.len(), 180);
        assert_eq!(v.iter().filter(|f| f.outgoing.is_some()).count(), 20);
        assert_eq!(v[80].audio.l, 0.5);
        assert_eq!(v[99].audio.l, -0.5);
        assert_eq!(v[100].queue_index, 1);
    }
    #[test]
    fn normal_no_overlap() {
        let mut m = Mixer::new(MemoryFactory, 10);
        m.load(tracks(), 0, 0).unwrap();
        let mut n = 0;
        while m.render_one().unwrap().is_some() {
            n += 1
        }
        assert_eq!(n, 200);
    }
    #[test]
    fn seek_and_next() {
        let mut m = Mixer::new(MemoryFactory, 10);
        m.load(tracks(), 0, 0).unwrap();
        m.seek(50).unwrap();
        assert_eq!(m.render_one().unwrap().unwrap().position, 51);
        m.next_track().unwrap();
        assert_eq!(m.render_one().unwrap().unwrap().queue_index, 1);
    }
    #[test]
    fn repeat_one() {
        let mut m = Mixer::new(MemoryFactory, 10);
        m.set_options(Options {
            repeat: Repeat::One,
            ..Options::default()
        });
        m.load(tracks(), 0, 0).unwrap();
        for _ in 0..201 {
            assert_eq!(m.render_one().unwrap().unwrap().queue_index, 0)
        }
    }
    #[test]
    fn long_silence_scan_bounded() {
        let mut data = vec![Frame::ZERO; 10000];
        data[1000..9000].fill(Frame::mono(0.4));
        let mut s = Memory { data, at: 0 };
        let b = silence::analyze(
            &mut s,
            1000,
            Silence {
                enabled: true,
                ..Default::default()
            },
        )
        .unwrap();
        assert!(b.start >= 920 && b.start <= 960);
        assert!(b.end.unwrap() >= 9040 && b.end.unwrap() <= 9080);
    }
}

#[cfg(test)]
mod level_tests {
    use super::*;
    fn db(g: f32) -> f32 {
        20. * g.log10()
    }
    #[test]
    fn normalization_modes() {
        let l = Some(Level { track_lufs: -8., album_lufs: Some(-10.), peak_db: 0. });
        let mut o = Options::default();
        assert!((db(level_gain(l, &o)) + 6.).abs() < 1e-3);
        o.normalize = Normalize::Album;
        assert!((db(level_gain(l, &o)) + 4.).abs() < 1e-3);
        o.normalize = Normalize::Off;
        assert_eq!(level_gain(l, &o), 1.);
        assert_eq!(level_gain(None, &Options::default()), 1.);
    }
}
