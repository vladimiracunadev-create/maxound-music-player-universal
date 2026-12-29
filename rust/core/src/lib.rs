//! Maxound audio DSP: block streaming, sample-accurate two-deck transitions,
//! silence detection, equalization and queue state. No platform or allocator
//! dependencies in the DSP kernel. Open/decode I/O belongs on a worker thread.
pub mod dsp;
pub mod loudness;
pub mod player;
pub mod silence;
pub mod tempo;

pub use dsp::{Crossfeed, Curve, EqGains, Equalizer, Frame, BANDS, BANDS_10, BANDS_18};
pub use player::{level_gain, AudioSource, Factory, Level, Mixer, Mode, Normalize, Options, Rendered, Repeat, Track};
pub type AudioResult<T> = Result<T, String>;
