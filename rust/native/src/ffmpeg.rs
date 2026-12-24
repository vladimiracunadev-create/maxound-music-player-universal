//! Optional system FFmpeg/ffprobe fallback. Local files only, fixed arguments, no shell.
//! Decode into a bounded PCM pipe; no conversion or copy of the source is written to disk.
use crate::decoder::Tags;
use maxound_core::{AudioResult, AudioSource, Frame};
use std::{
    fs,
    io::Read,
    path::{Path, PathBuf},
    process::{Child, ChildStdout, Command, ExitStatus, Stdio},
    sync::{
        mpsc::{self, Receiver},
        OnceLock,
    },
    thread,
    time::{Duration, Instant},
};
const DEMUX: &str="aac,ac3,eac3,adf,adp,aiff,amr,ape,asf,au,caf,dsf,iff,dts,dtshd,flac,matroska,webm,mov,mp3,mpc,mpc8,ogg,rm,tta,voc,wav,wv";
const PROTOCOLS: &str = "file,pipe";
#[derive(Clone)]
pub struct Info {
    pub tags: Tags,
    pub duration: Option<f64>,
}
fn local(path: &Path) -> AudioResult<PathBuf> {
    let path = fs::canonicalize(path).map_err(|e| e.to_string())?;
    if !path.is_file() || !crate::formats::allowed(&path) {
        return Err("Archivo de audio local no admitido".into());
    }
    Ok(path)
}
fn tool(name: &str) -> Command {
    let mut c = Command::new(name);
    c.stdin(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x08000000);
    }
    c
}
fn wait_bounded(child: &mut Child, timeout: Duration) -> AudioResult<ExitStatus> {
    let deadline = Instant::now() + timeout;
    loop {
        match child.try_wait() {
            Ok(Some(status)) => return Ok(status),
            Ok(None) if Instant::now() < deadline => thread::sleep(Duration::from_millis(15)),
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                return Err("El proceso de audio excedió el tiempo de espera".into());
            }
        }
    }
}
pub fn available() -> bool {
    static FOUND: OnceLock<bool> = OnceLock::new();
    *FOUND.get_or_init(|| {
        ["ffmpeg", "ffprobe"].iter().all(|program| {
            tool(program)
                .arg("-version")
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .ok()
                .and_then(|mut c| wait_bounded(&mut c, Duration::from_secs(3)).ok())
                .is_some_and(|s| s.success())
        })
    })
}
fn bounded_output(mut child: Child) -> AudioResult<Vec<u8>> {
    let mut pipe = child.stdout.take().ok_or("No se pudo leer ffprobe")?;
    let (tx, rx) = mpsc::sync_channel(1);
    thread::spawn(move || {
        let mut bytes = Vec::new();
        let result = (&mut pipe)
            .take(65537)
            .read_to_end(&mut bytes)
            .map(|_| bytes);
        let _ = tx.send(result);
    });
    let status = wait_bounded(&mut child, Duration::from_secs(12))?;
    let bytes = rx
        .recv_timeout(Duration::from_secs(1))
        .map_err(|_| "ffprobe no cerró su salida")?
        .map_err(|e| e.to_string())?;
    if !status.success() || bytes.len() > 65536 {
        return Err("FFmpeg no reconoce este archivo de audio".into());
    }
    Ok(bytes)
}
// Pipe reader runs on a separate thread, with a fixed 4 x 8 KiB capacity.
// The decoder worker never waits indefinitely for a hung child.
enum Packet {
    Bytes(Vec<u8>),
    End,
    Error(String),
}
struct PcmPipe {
    rx: Receiver<Packet>,
    data: Vec<u8>,
    at: usize,
}
impl PcmPipe {
    fn new(mut pipe: ChildStdout) -> Self {
        let (tx, rx) = mpsc::sync_channel(4);
        thread::spawn(move || {
            let mut chunk = [0u8; 8192];
            loop {
                match pipe.read(&mut chunk) {
                    Ok(0) => {
                        let _ = tx.send(Packet::End);
                        break;
                    }
                    Ok(n) => {
                        if tx.send(Packet::Bytes(chunk[..n].to_vec())).is_err() {
                            break;
                        }
                    }
                    Err(e) if e.kind() == std::io::ErrorKind::Interrupted => continue,
                    Err(e) => {
                        let _ = tx.send(Packet::Error(e.to_string()));
                        break;
                    }
                }
            }
        });
        Self {
            rx,
            data: Vec::new(),
            at: 0,
        }
    }
    fn frame(&mut self, timeout: Duration) -> AudioResult<Option<[u8; 8]>> {
        let mut out = [0u8; 8];
        let mut filled = 0;
        while filled < 8 {
            if self.at == self.data.len() {
                match self.rx.recv_timeout(timeout) {
                    Ok(Packet::Bytes(data)) => {
                        self.data = data;
                        self.at = 0
                    }
                    Ok(Packet::End) => {
                        return if filled == 0 {
                            Ok(None)
                        } else {
                            Err("Muestra PCM incompleta".into())
                        }
                    }
                    Ok(Packet::Error(e)) => return Err(e),
                    Err(_) => return Err(
                        "FFmpeg no entregó audio a tiempo; vuelve a intentar o elige otra pista."
                            .into(),
                    ),
                }
            }
            let n = (8 - filled).min(self.data.len() - self.at);
            out[filled..filled + n].copy_from_slice(&self.data[self.at..self.at + n]);
            self.at += n;
            filled += n;
        }
        Ok(Some(out))
    }
}
pub fn probe(path: &Path) -> AudioResult<Info> {
    if !available() {
        return Err("Instala FFmpeg y ffprobe para los formatos ampliados".into());
    }
    let path = local(path)?;
    let child=tool("ffprobe").args(["-v","error","-protocol_whitelist",PROTOCOLS,"-format_whitelist",DEMUX,"-select_streams","a:0","-show_entries","stream=codec_name,sample_rate,duration:format=duration:format_tags=title,artist,album,album_artist,genre,date,track,disc","-of","json","-i"]).arg(&path).stdout(Stdio::piped()).stderr(Stdio::null()).spawn().map_err(|e|e.to_string())?;
    let data: serde_json::Value =
        serde_json::from_slice(&bounded_output(child)?).map_err(|e| e.to_string())?;
    let stream = data["streams"]
        .as_array()
        .and_then(|x| x.first())
        .ok_or("El contenedor no tiene pista de audio")?;
    if stream["codec_name"].as_str().is_none() || stream["codec_name"] == "unknown" {
        return Err("Códec de audio desconocido".into());
    }
    let duration = |v: &serde_json::Value| {
        v.as_str()
            .and_then(|v| v.parse::<f64>().ok())
            .filter(|v| v.is_finite() && *v > 0.)
    };
    let duration = duration(&stream["duration"]).or_else(|| duration(&data["format"]["duration"]));
    let tags = &data["format"]["tags"];
    let find = |name: &str| {
        tags.as_object()
            .and_then(|m| m.iter().find(|(k, _)| k.eq_ignore_ascii_case(name)))
            .and_then(|(_, v)| v.as_str())
            .unwrap_or("")
            .chars()
            .take(500)
            .collect::<String>()
    };
    let parse_num = |s: String| {
        s.split('/')
            .next()
            .and_then(|x| x.parse::<u32>().ok())
            .unwrap_or(0)
    };
    let mut result = Tags {
        title: find("title"),
        artist: find("artist"),
        album: find("album"),
        album_artist: find("album_artist"),
        genre: find("genre"),
        year: find("date"),
        track: parse_num(find("track")),
        disc: parse_num(find("disc")),
        artwork: None,
    };
    if result.title.is_empty() {
        result.title = path
            .file_stem()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned()
    }
    Ok(Info {
        tags: result,
        duration,
    })
}
pub fn inspect(path: &Path) -> AudioResult<Info> {
    let path = local(path)?;
    let info = probe(&path)?;
    let mut source = Source::from_info(path, 44100, &info)?;
    let mut frames = [Frame::ZERO; 64];
    if source.read(&mut frames)? == 0 {
        return Err("Archivo sin muestras de audio decodificables".into());
    }
    Ok(info)
}
pub struct Source {
    path: PathBuf,
    rate: u32,
    total: Option<u64>,
    pos: u64,
    child: Option<Child>,
    reader: Option<PcmPipe>,
    eof: bool,
}
impl Source {
    pub fn open(path: &Path, rate: u32) -> AudioResult<Self> {
        if rate == 0 {
            return Err("Frecuencia de salida cero".into());
        }
        let path = local(path)?;
        let info = probe(&path)?;
        Self::from_info(path, rate, &info)
    }
    fn from_info(path: PathBuf, rate: u32, info: &Info) -> AudioResult<Self> {
        Ok(Self {
            path,
            rate,
            total: info.duration.map(|s| (s * rate as f64).round() as u64),
            pos: 0,
            child: None,
            reader: None,
            eof: false,
        })
    }
    fn start(&mut self) -> AudioResult<()> {
        let mut cmd = tool("ffmpeg");
        cmd.args([
            "-nostdin",
            "-hide_banner",
            "-v",
            "error",
            "-protocol_whitelist",
            PROTOCOLS,
            "-format_whitelist",
            DEMUX,
        ]);
        if self.pos > 0 {
            cmd.args(["-ss", &format!("{:.9}", self.pos as f64 / self.rate as f64)]);
        }
        let mut child = cmd
            .arg("-i")
            .arg(&self.path)
            .args([
                "-map",
                "0:a:0",
                "-vn",
                "-sn",
                "-dn",
                "-ac",
                "2",
                "-ar",
                &self.rate.to_string(),
                "-acodec",
                "pcm_f32le",
                "-f",
                "f32le",
                "pipe:1",
            ])
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|e| e.to_string())?;
        let pipe = match child.stdout.take() {
            Some(p) => p,
            None => {
                let _ = child.kill();
                let _ = child.wait();
                return Err("Sin salida FFmpeg".into());
            }
        };
        self.reader = Some(PcmPipe::new(pipe));
        self.child = Some(child);
        Ok(())
    }
    fn stop(&mut self) {
        self.reader = None;
        if let Some(mut child) = self.child.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
    fn finish(&mut self) -> AudioResult<()> {
        self.reader = None;
        self.eof = true;
        if let Some(mut child) = self.child.take() {
            let result = wait_bounded(&mut child, Duration::from_secs(3))?;
            if !result.success() {
                return Err("FFmpeg no pudo decodificar el audio completo".into());
            }
        }
        Ok(())
    }
}
impl Drop for Source {
    fn drop(&mut self) {
        self.stop()
    }
}
impl AudioSource for Source {
    fn read(&mut self, out: &mut [Frame]) -> AudioResult<usize> {
        if self.eof || out.is_empty() {
            return Ok(0);
        }
        if self.reader.is_none() {
            self.start()?
        }
        let mut n = 0;
        for dst in out {
            match self.reader.as_mut().unwrap().frame(Duration::from_secs(8)) {
                Ok(Some(bytes)) => {
                    let l = f32::from_le_bytes(bytes[..4].try_into().unwrap());
                    let r = f32::from_le_bytes(bytes[4..].try_into().unwrap());
                    *dst = Frame {
                        l: if l.is_finite() { l.clamp(-1., 1.) } else { 0. },
                        r: if r.is_finite() { r.clamp(-1., 1.) } else { 0. },
                    };
                    self.pos += 1;
                    n += 1
                }
                Ok(None) => {
                    self.finish()?;
                    break;
                }
                Err(e) => {
                    self.stop();
                    return Err(e);
                }
            }
        }
        Ok(n)
    }
    fn seek(&mut self, frame: u64) -> AudioResult<()> {
        self.stop();
        self.pos = frame.min(self.total.unwrap_or(u64::MAX));
        self.eof = self.total == Some(self.pos);
        Ok(())
    }
    fn duration_frames(&self) -> Option<u64> {
        self.total
    }
}

#[cfg(all(test, unix))]
mod tests {
    use super::*;
    #[test]
    fn silent_child_does_not_block_pipe_reader() {
        let mut child = Command::new("sleep")
            .arg("10")
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        let mut pipe = PcmPipe::new(child.stdout.take().unwrap());
        let start = Instant::now();
        assert!(pipe.frame(Duration::from_millis(80)).is_err());
        assert!(start.elapsed() < Duration::from_secs(2));
        drop(pipe);
        let _ = child.kill();
        let _ = child.wait();
    }
    #[test]
    fn child_exit_wait_is_bounded() {
        let mut child = Command::new("sleep").arg("10").spawn().unwrap();
        assert!(wait_bounded(&mut child, Duration::from_millis(80)).is_err());
        assert!(child.try_wait().unwrap().is_some());
    }
}
