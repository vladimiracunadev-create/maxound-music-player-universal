//! Shared Rust curves, exposed via a minimal standalone WebAssembly ABI.
use maxound_core::{dsp::gains, Curve};
fn curve(smooth: u32) -> Curve {
    if smooth == 0 {
        Curve::Linear
    } else {
        Curve::Smooth
    }
}
#[no_mangle]
pub extern "C" fn gain_in(progress: f32, smooth: u32) -> f32 {
    gains(progress, curve(smooth)).1
}
#[no_mangle]
pub extern "C" fn gain_out(progress: f32, smooth: u32) -> f32 {
    gains(progress, curve(smooth)).0
}
