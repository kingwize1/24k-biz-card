"""
24K Biz Card by CoachG&Co. — Unforgettable Signature Series (30s Commercial)
Phase 1 Audio Production:
1. Synthesizes deep resonant baritone voiceover for all 6 storyboard shots via edge-tts
   with exact WordBoundary timestamps.
2. Applies warm luxury cinema baritone broadcast EQ & compression via FFmpeg.
3. Synthesizes an original 48kHz stereo cinema score & bespoke storyboard SFX in NumPy:
   - Shot 1: Sub-bass drop + crisp molten gold metallic hiss + minimalist cello pulse
   - Shot 2: Measured stone footsteps + rising atmospheric strings
   - Shot 3: Crisp metallic "shing" card draw from leather sleeve
   - Shot 4: Music drops to near-silence right on "One Time" for dramatic weight
   - Shot 5: Rich orchestral brass swell + modern luxury trap-percussion hit on "Unforgettable!"
   - Shot 6: Resonant grand piano resolve chord + subtle 24K gold chime tail
4. Mixes, ducks music under voiceover, and masters to -14.0 LUFS EBU R128 stereo WAV.
"""
import asyncio
import json
import math
import os
import subprocess
import wave
from pathlib import Path
import numpy as np
import edge_tts

BASE_DIR = Path(__file__).resolve().parent
WORK_DIR = BASE_DIR / "work"
VO_DIR = WORK_DIR / "vo"
VO_DIR.mkdir(parents=True, exist_ok=True)

SR = 48000
VOICE = "en-US-ChristopherNeural"  # Deep, authoritative American baritone

SHOTS = [
    {
        "id": "shot1",
        "start": 0.0,
        "end": 3.8,
        "vo_offset": 0.25,
        "rate": "+0%",
        "pitch": "-7Hz",
        "text": "In a world of digital noise and fleeting connections...",
        "caption": "In a world of digital noise and fleeting connections...",
    },
    {
        "id": "shot2",
        "start": 3.8,
        "end": 8.8,
        "vo_offset": 0.25,
        "rate": "+0%",
        "pitch": "-7Hz",
        "text": "where opportunities vanish in seconds, and seconds define legacy...",
        "caption": "...where opportunities vanish in seconds, and seconds define legacy...",
    },
    {
        "id": "shot3",
        "start": 8.8,
        "end": 13.6,
        "vo_offset": 0.55,
        "rate": "-2%",
        "pitch": "-7Hz",
        "text": "There is no second chance for a first impression.",
        "caption": "There is no second chance for a first impression.",
    },
    {
        "id": "shot4",
        "start": 13.6,
        "end": 18.4,
        "vo_offset": 0.55,
        "rate": "-5%",
        "pitch": "-8Hz",
        "text": "Sometimes, you only get One Time...",
        "caption": "Sometimes, You only get One Time...",
    },
    {
        "id": "shot5",
        "start": 18.4,
        "end": 23.6,
        "vo_offset": 0.40,
        "rate": "-6%",
        "pitch": "-8Hz",
        "text": "to be Unforgettable!",
        "caption": "...to be Unforgettable!",
    },
    {
        "id": "shot6",
        "start": 23.6,
        "end": 30.0,
        "vo_offset": 0.35,
        "rate": "+6%",
        "pitch": "-6Hz",
        "text": "24K Biz Card by Coach G and Co. Claim yours at vfoxisland.com.",
        "caption": "24K Biz Card by CoachG&Co. Claim yours at vfoxisland.com.",
    },
]


async def synth_vo_shot(shot: dict) -> dict:
    raw_mp3 = VO_DIR / f"{shot['id']}_raw.mp3"
    proc_wav = VO_DIR / f"{shot['id']}_proc.wav"

    comm = edge_tts.Communicate(
        text=shot["text"],
        voice=VOICE,
        rate=shot["rate"],
        pitch=shot["pitch"],
        boundary="WordBoundary",
    )
    words = []
    with open(raw_mp3, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start_s = chunk["offset"] / 10_000_000.0
                dur_s = chunk["duration"] / 10_000_000.0
                words.append({
                    "word": chunk["text"],
                    "start": round(start_s, 4),
                    "end": round(start_s + dur_s, 4),
                })

    # Broadcast deep-baritone vocal mastering chain via FFmpeg
    af = (
        "highpass=f=70,"
        "equalizer=f=135:t=q:w=1.1:g=3.2,"
        "equalizer=f=320:t=q:w=1.4:g=-1.2,"
        "equalizer=f=2900:t=q:w=1.3:g=2.1,"
        "equalizer=f=7500:t=q:w=1.4:g=-0.8,"
        "acompressor=threshold=-20dB:ratio=2.8:attack=8:release=120:makeup=3.2,"
        "alimiter=limit=0.92"
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(raw_mp3),
            "-af", af,
            "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le",
            str(proc_wav),
        ],
        check=True,
    )

    with wave.open(str(proc_wav), "rb") as w:
        dur = w.getnframes() / float(w.getframerate())

    return {
        "id": shot["id"],
        "wav": str(proc_wav),
        "raw_duration": round(dur, 4),
        "words": words,
    }


def read_wav_stereo(path: str) -> np.ndarray:
    with wave.open(path, "rb") as w:
        n = w.getnframes()
        raw = w.readframes(n)
    arr = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
    return arr.reshape(-1, 2)


def write_wav_stereo(path: str, data: np.ndarray):
    clipped = np.clip(data, -0.99, 0.99)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def add_stereo(buf: np.ndarray, sig: np.ndarray, start_s: float, gain: float = 1.0, pan: float = 0.0):
    i0 = int(round(start_s * SR))
    if i0 >= len(buf) or i0 + len(sig) <= 0:
        return
    if sig.ndim == 1:
        gl = gain * math.cos((pan + 1.0) * math.pi / 4.0)
        gr = gain * math.sin((pan + 1.0) * math.pi / 4.0)
        st = np.column_stack([sig * gl, sig * gr])
    else:
        st = sig * gain
    src0 = max(0, -i0)
    dst0 = max(0, i0)
    n = min(len(st) - src0, len(buf) - dst0)
    if n > 0:
        buf[dst0:dst0 + n] += st[src0:src0 + n]


def simple_lowpass(x: np.ndarray, cutoff_hz: float) -> np.ndarray:
    # Fast 1-pole resonant-free IIR filter implemented via FFT for crisp audio quality
    freqs = np.fft.rfftfreq(len(x), d=1.0 / SR)
    H = 1.0 / (1.0 + (freqs / max(cutoff_hz, 20.0)) ** 4)
    return np.fft.irfft(np.fft.rfft(x) * H, n=len(x))


def simple_bandpass(x: np.ndarray, f_lo: float, f_hi: float) -> np.ndarray:
    freqs = np.fft.rfftfreq(len(x), d=1.0 / SR)
    hp = 1.0 / (1.0 + (f_lo / np.maximum(freqs, 1.0)) ** 4)
    lp = 1.0 / (1.0 + (freqs / max(f_hi, f_lo + 10.0)) ** 4)
    return np.fft.irfft(np.fft.rfft(x) * hp * lp, n=len(x))


def synth_sub_drop(dur: float = 2.4, f0: float = 72.0, f1: float = 34.0) -> np.ndarray:
    t = np.arange(int(dur * SR)) / SR
    freq = f1 + (f0 - f1) * np.exp(-t * 2.8)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    env = (1.0 - np.exp(-t / 0.015)) * np.exp(-t * 1.35)
    sig = np.sin(phase) * 0.85 + np.sin(phase * 2.0) * 0.18
    return sig * env


def synth_molten_hiss(dur: float = 3.2, rng: np.random.Generator = None) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    hiss = simple_bandpass(noise, 2400.0, 9200.0)
    # Subtle hot sizzle crackles
    crackle_mask = (rng.random(n) > 0.996).astype(np.float64)
    crackle = simple_bandpass(crackle_mask * rng.standard_normal(n) * 3.5, 3500.0, 11000.0)
    env = np.sin(np.clip(t / 0.55, 0, 1) * np.pi / 2.0) * np.exp(-np.maximum(t - 0.8, 0.0) * 0.72)
    return (hiss * 0.55 + crackle * 0.45) * env


def synth_cello_note(freq: float, dur: float, attack: float = 0.25, release: float = 0.45) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    vib = 1.0 + 0.004 * np.sin(2.0 * np.pi * 4.8 * t) * np.clip(t / 0.6, 0, 1)
    phase = 2.0 * np.pi * np.cumsum(freq * vib) / SR
    # Rich bowed string harmonic series
    sig = np.zeros(n)
    for k in range(1, 9):
        sig += (1.0 / (k ** 1.15)) * np.sin(k * phase + k * 0.3)
    sig = simple_lowpass(sig, 1150.0)
    env = np.ones(n)
    a_n = min(int(attack * SR), n // 2)
    r_n = min(int(release * SR), n // 2)
    if a_n > 0:
        env[:a_n] = np.linspace(0, 1, a_n) ** 1.4
    if r_n > 0:
        env[-r_n:] = np.linspace(1, 0, r_n) ** 1.6
    return sig * env


def synth_footstep(rng: np.random.Generator) -> np.ndarray:
    dur = 0.35
    n = int(dur * SR)
    t = np.arange(n) / SR
    # Polished stone heel click + low marble thud + tiny room reflection
    click = simple_bandpass(rng.standard_normal(n), 900.0, 3200.0) * np.exp(-t * 58.0)
    thud = np.sin(2.0 * np.pi * 115.0 * t * np.exp(-t * 6.0)) * np.exp(-t * 32.0)
    tail = simple_bandpass(rng.standard_normal(n), 400.0, 1800.0) * np.exp(-t * 14.0) * 0.18
    return click * 0.55 + thud * 0.7 + tail


def synth_metallic_shing(dur: float = 1.8, rng: np.random.Generator = None) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    # Glossy brushed gold slide + shimmering resonant metallic partials
    partials = [2180.0, 3270.0, 4490.0, 6120.0, 7840.0]
    sig = np.zeros(n)
    for idx, f in enumerate(partials):
        glide = f * (0.94 + 0.08 * np.clip(t / 0.28, 0, 1))
        ph = 2.0 * np.pi * np.cumsum(glide) / SR
        decay = 3.2 + idx * 0.9
        sig += (0.45 / (idx + 1)) * np.sin(ph) * np.exp(-t * decay)
    scrape = simple_bandpass(rng.standard_normal(n), 3200.0, 9500.0) * np.exp(-t * 8.5) * 0.45
    attack = 1.0 - np.exp(-t / 0.018)
    return (sig + scrape) * attack


def synth_brass_swell(freqs: list[float], dur: float = 4.6) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for f in freqs:
        for detune in (-0.0025, 0.0, 0.0028):
            ph = 2.0 * np.pi * (f * (1.0 + detune)) * t
            voice = np.zeros(n)
            for k in range(1, 10):
                voice += (1.0 / (k ** 0.9)) * np.sin(k * ph)
            sig += voice
    sig = simple_lowpass(sig, 2200.0) / (len(freqs) * 3.0)
    # Dramatic swell peaking quickly on hit and sustaining warmly
    env = (1.0 - np.exp(-t / 0.22)) * np.exp(-np.maximum(t - 1.6, 0.0) * 0.65)
    return sig * env


def synth_trap_hit_and_hats(dur: float = 4.4, rng: np.random.Generator = None) -> np.ndarray:
    n = int(dur * SR)
    out = np.zeros(n)
    # Massive 808 luxury sub impact at t=0
    t808 = np.arange(min(int(2.2 * SR), n)) / SR
    f808 = 36.7 + 95.0 * np.exp(-t808 * 24.0)
    p808 = 2.0 * np.pi * np.cumsum(f808) / SR
    s808 = np.tanh(np.sin(p808) * 1.65) * np.exp(-t808 * 1.45) * 0.85
    out[:len(s808)] += s808

    # Crisp cinematic percussion slam at t=0
    t_s = np.arange(min(int(0.45 * SR), n)) / SR
    slam = simple_bandpass(rng.standard_normal(len(t_s)), 300.0, 5500.0) * np.exp(-t_s * 11.0) * 0.65
    out[:len(slam)] += slam

    # Modern luxury trap rapid 16th-note hi-hats (silky gold ticks)
    hat_times = [0.25, 0.50, 0.75, 0.875, 1.00, 1.125, 1.25, 1.50, 1.75, 2.00, 2.25, 2.375, 2.50, 2.75, 3.00]
    for idx, ht in enumerate(hat_times):
        i0 = int(ht * SR)
        hl = int(0.065 * SR)
        if i0 + hl < n:
            th = np.arange(hl) / SR
            amp = 0.26 if idx % 2 == 0 else 0.16
            hat = simple_bandpass(rng.standard_normal(hl), 6800.0, 13500.0) * np.exp(-th * 65.0) * amp
            out[i0:i0 + hl] += hat

    # Second subtle 808 pulse at t=1.5s
    i2 = int(1.5 * SR)
    l2 = min(int(1.4 * SR), n - i2)
    if l2 > 0:
        t2 = np.arange(l2) / SR
        p2 = 2.0 * np.pi * np.cumsum(43.65 + 50.0 * np.exp(-t2 * 26.0)) / SR
        out[i2:i2 + l2] += np.tanh(np.sin(p2) * 1.35) * np.exp(-t2 * 1.9) * 0.52

    return out


def synth_piano_chord(freqs: list[float], dur: float = 5.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for idx, f in enumerate(freqs):
        # Slight arpeggiated warm grand piano roll (18ms apart)
        delay_n = int(idx * 0.018 * SR)
        if delay_n >= n:
            continue
        tn = np.arange(n - delay_n) / SR
        note = (
            1.00 * np.sin(2.0 * np.pi * f * tn) * np.exp(-tn * 0.58)
            + 0.42 * np.sin(2.0 * np.pi * 2 * f * tn) * np.exp(-tn * 1.10)
            + 0.18 * np.sin(2.0 * np.pi * 3 * f * tn) * np.exp(-tn * 1.85)
            + 0.07 * np.sin(2.0 * np.pi * 4 * f * tn) * np.exp(-tn * 2.80)
        ) * (1.0 - np.exp(-tn / 0.006))
        sig[delay_n:] += note
    return simple_lowpass(sig / max(len(freqs), 1), 3600.0)


def synth_gold_chime(dur: float = 4.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    # Delicate crystal-gold harmonic sparkle (D6, A6, F#7)
    freqs = [1174.66, 1760.0, 2959.96, 4698.63]
    sig = np.zeros(n)
    for idx, f in enumerate(freqs):
        sig += (0.5 / (idx + 1)) * np.sin(2.0 * np.pi * f * t) * np.exp(-t * (1.0 + idx * 0.55))
    return sig * (1.0 - np.exp(-t / 0.008))


async def main():
    print("1/4 Synthesizing deep baritone voiceover via edge-tts...")
    vo_meta = []
    for shot in SHOTS:
        m = await synth_vo_shot(shot)
        vo_meta.append(m)
        print(f"  {shot['id']}: dur={m['raw_duration']:.2f}s words={len(m['words'])}")

    # Compute exact shot schedule anchored cleanly to 30.00s using effective WordBoundary duration
    timeline_shots = []
    cursor = 0.0
    for idx, (shot, meta) in enumerate(zip(SHOTS, vo_meta)):
        last_word_end = meta["words"][-1]["end"] if meta["words"] else meta["raw_duration"]
        eff_dur = min(meta["raw_duration"], last_word_end + 0.28)
        planned_start = max(shot["start"], cursor)
        vo_start = planned_start + shot["vo_offset"]
        vo_end = vo_start + eff_dur
        planned_end = max(shot["end"], vo_end + (0.28 if idx < 5 else 0.75))
        timeline_shots.append({
            "id": shot["id"],
            "index": idx + 1,
            "start": round(planned_start, 3),
            "end": round(planned_end, 3),
            "vo_start": round(vo_start, 3),
            "vo_end": round(vo_end, 3),
            "text": shot["text"],
            "caption": shot["caption"],
            "wav": meta["wav"],
            "words": [
                {
                    "word": w["word"],
                    "start": round(vo_start + w["start"], 4),
                    "end": round(vo_start + w["end"], 4),
                }
                for w in meta["words"]
            ],
        })
        cursor = planned_end

    total_dur = max(30.0, round(timeline_shots[-1]["end"], 2))
    timeline_shots[-1]["end"] = total_dur
    total_samples = int(math.ceil(total_dur * SR))
    print(f"2/4 Total master runtime: {total_dur:.2f}s ({total_samples} samples)")

    # Locate exact WordBoundary cues for dramatic SFX sync
    one_time_cue = timeline_shots[3]["vo_start"] + 1.45
    for w in timeline_shots[3]["words"]:
        if w["word"].lower().strip(".,!?") == "one":
            one_time_cue = w["start"]
            break

    unforgettable_cue = timeline_shots[4]["vo_start"] + 0.55
    for w in timeline_shots[4]["words"]:
        if "unforgettable" in w["word"].lower():
            unforgettable_cue = w["start"]
            break

    print(f"  Exact Cue Sync -> 'One Time' silence drop: {one_time_cue:.2f}s | 'Unforgettable!' hit: {unforgettable_cue:.2f}s")

    # Assemble Voiceover Track + Envelope for Auto-Ducking
    vo_buf = np.zeros((total_samples, 2), dtype=np.float64)
    vo_activity = np.zeros(total_samples, dtype=np.float64)
    for ts in timeline_shots:
        clip = read_wav_stereo(ts["wav"])
        add_stereo(vo_buf, clip, ts["vo_start"], gain=1.05)
        i0 = max(0, int((ts["vo_start"] - 0.06) * SR))
        i1 = min(total_samples, int((ts["vo_end"] + 0.22) * SR))
        vo_activity[i0:i1] = 1.0

    # Smooth ducking curve (attenuate score ~ -9 dB during speech for lush cinema balance)
    kernel_n = int(0.18 * SR)
    kernel = np.ones(kernel_n) / kernel_n
    smooth_act = np.convolve(vo_activity, kernel, mode="same")
    duck_gain = 1.0 - 0.56 * smooth_act

    # 3/4 Synthesize Original Cinema Score & Storyboard SFX
    print("3/4 Synthesizing original luxury cinema score & storyboard SFX...")
    rng = np.random.default_rng(242424)
    score_buf = np.zeros((total_samples, 2), dtype=np.float64)
    sfx_buf = np.zeros((total_samples, 2), dtype=np.float64)

    s1 = timeline_shots[0]["start"]
    s2 = timeline_shots[1]["start"]
    s3 = timeline_shots[2]["start"]
    s4 = timeline_shots[3]["start"]
    s5 = timeline_shots[4]["start"]
    s6 = timeline_shots[5]["start"]

    # SHOT 1: Sub-bass drop + crisp molten gold hiss + minimalist cello pulse (D2, A2)
    add_stereo(sfx_buf, synth_sub_drop(2.5, 76.0, 35.0), s1 + 0.02, gain=0.68)
    add_stereo(sfx_buf, synth_molten_hiss(3.4, rng), s1 + 0.18, gain=0.32, pan=-0.12)
    add_stereo(score_buf, synth_cello_note(73.42, 4.2, 0.35, 0.7), s1 + 0.15, gain=0.40, pan=-0.22)
    add_stereo(score_buf, synth_cello_note(110.00, 3.8, 0.45, 0.7), s1 + 0.40, gain=0.25, pan=0.22)

    # SHOT 2: Measured footsteps on polished stone + rising atmospheric strings tension
    step_t = s2 + 0.22
    step_i = 0
    while step_t < s3 - 0.45:
        add_stereo(sfx_buf, synth_footstep(rng), step_t, gain=0.34, pan=-0.15 if step_i % 2 == 0 else 0.15)
        step_t += 0.68
        step_i += 1
    # Atmospheric dark tension strings (Dm9 -> Bbmaj7 -> A7sus4)
    add_stereo(score_buf, synth_cello_note(73.42, 5.4, 0.5, 0.8), s2, gain=0.38, pan=-0.25)
    add_stereo(score_buf, synth_cello_note(146.83, 5.2, 0.8, 0.8), s2 + 0.2, gain=0.24, pan=0.25)
    add_stereo(score_buf, synth_cello_note(174.61, 4.6, 1.0, 0.8), s2 + 0.6, gain=0.18, pan=-0.15)
    add_stereo(score_buf, synth_cello_note(220.00, 4.2, 1.2, 0.8), s2 + 1.0, gain=0.15, pan=0.30)

    # SHOT 3: Crisp metallic "shing" as heavy 24K gold card draws from leather sleeve
    add_stereo(sfx_buf, synth_metallic_shing(1.9, rng), s3 + 0.22, gain=0.42, pan=0.12)
    # Warm sustained gold tension drone
    add_stereo(score_buf, synth_cello_note(58.27, 5.4, 0.45, 0.9), s3, gain=0.36, pan=-0.2)
    add_stereo(score_buf, synth_cello_note(116.54, 5.2, 0.65, 0.9), s3 + 0.1, gain=0.24, pan=0.2)
    add_stereo(score_buf, synth_cello_note(174.61, 4.8, 0.9, 0.9), s3 + 0.3, gain=0.16, pan=0.0)

    # SHOT 4: Dramatic fade-out to near-silence right on "One Time" for maximum weight!
    s4_pad_dur = max(1.2, one_time_cue - s4 + 0.35)
    add_stereo(score_buf, synth_cello_note(55.00, s4_pad_dur, 0.3, 0.65), s4, gain=0.28, pan=0.0)
    # Subtle soft leather/table touch when card changes hands
    add_stereo(sfx_buf, synth_footstep(rng) * 0.45, s4 + 0.55, gain=0.22, pan=0.08)

    # Enforce true near-silence pocket from `one_time_cue - 0.10` to `unforgettable_cue - 0.04`
    sil_0 = max(0, int((one_time_cue - 0.12) * SR))
    sil_1 = min(total_samples, int((unforgettable_cue - 0.04) * SR))
    if sil_1 > sil_0:
        fade_len = min(int(0.28 * SR), (sil_1 - sil_0) // 2)
        env_sil = np.full(sil_1 - sil_0, 0.04, dtype=np.float64)
        if fade_len > 0:
            env_sil[:fade_len] = np.linspace(1.0, 0.04, fade_len)
        score_buf[sil_0:sil_1] *= env_sil[:, None]

    # SHOT 5: Rich orchestral brass swell + modern luxury trap-percussion hit on "UNFORGETTABLE!"
    hit_t = unforgettable_cue - 0.03
    add_stereo(score_buf, synth_brass_swell([73.42, 110.0, 146.83, 185.0, 220.0, 293.66], dur=5.0), hit_t, gain=0.62)
    add_stereo(sfx_buf, synth_trap_hit_and_hats(4.4, rng), hit_t, gain=0.58)
    # Subtle high metallic gold glint swoosh on Shot 5 entry
    add_stereo(sfx_buf, synth_metallic_shing(1.1, rng), s5 + 0.05, gain=0.20, pan=-0.18)

    # SHOT 6: Final resonant grand piano chord (D major 9) + subtle 24K gold chime tailing out
    add_stereo(score_buf, synth_piano_chord([73.42, 146.83, 220.0, 293.66, 369.99, 440.0, 659.25], dur=5.2), s6 + 0.08, gain=0.58)
    add_stereo(sfx_buf, synth_gold_chime(4.2), s6 + 0.35, gain=0.28, pan=0.14)

    # Mix with clean auto-ducking & tail fade-out
    mixed = vo_buf + score_buf * duck_gain[:, None] + sfx_buf * (0.78 + 0.22 * (1.0 - smooth_act))[:, None]

    # Clean 0.45s fade-out at very end
    fade_out_n = int(0.45 * SR)
    mixed[-fade_out_n:] *= np.linspace(1.0, 0.0, fade_out_n)[:, None]

    raw_mix_wav = WORK_DIR / "mix_raw.wav"
    master_wav = WORK_DIR / "master_audio.wav"
    write_wav_stereo(str(raw_mix_wav), mixed)

    # 4/4 EBU R128 -14.0 LUFS broadcast mastering via FFmpeg
    print("4/4 Mastering stereo audio to -14.0 LUFS (-1.5 dBTP)...")
    subprocess.run(
        [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(raw_mix_wav),
            "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
            "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le",
            str(master_wav),
        ],
        check=True,
    )

    # Save exact timeline.json for deterministic Chrome CDP 16:9 & 9:16 renders
    timeline = {
        "title": "24K Biz Card by CoachG&Co. — Unforgettable Signature Series",
        "slogan": "Sometimes, You only get One Time, to be Unforgettable!",
        "domain": "vfoxisland.com/coach-g-24k-biz-card",
        "duration": total_dur,
        "fps": 30,
        "cues": {
            "one_time": round(one_time_cue, 3),
            "unforgettable": round(unforgettable_cue, 3),
        },
        "shots": timeline_shots,
    }
    timeline_path = WORK_DIR / "timeline.json"
    timeline_path.write_text(json.dumps(timeline, indent=2), encoding="utf-8")
    print(f"DONE! Master audio: {master_wav} | Timeline: {timeline_path}")


if __name__ == "__main__":
    asyncio.run(main())
