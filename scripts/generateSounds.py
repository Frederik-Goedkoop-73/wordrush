#!/usr/bin/env python3
"""
Generates WordRush's original sound effects and music loop as small mono
16-bit WAV files in assets/audio/. Everything is synthesised from sine and
triangle waves, so there are no third-party samples and no licence issues.

Pure standard library (no numpy) so it runs anywhere:
    python3 scripts/generateSounds.py

To replace a sound, drop a new WAV/MP3 with the same name into assets/audio/
(or change the mapping in src/services/audioAssets.ts).
"""
from __future__ import annotations

import array
import math
import wave
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets" / "audio"
SR = 22050          # effects sample rate
MUSIC_SR = 16000    # music sample rate (smaller file)


def note(name: str) -> float:
    """Frequency for names like 'C5', 'A#4'."""
    names = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}
    pitch, octave = name[:-1], int(name[-1])
    semis = names[pitch] + (octave - 4) * 12 - 9  # relative to A4
    return 440.0 * 2 ** (semis / 12)


def tone(freq: float, dur: float, sr: int = SR, vol: float = 0.5, attack: float = 0.004,
         decay: float = 8.0, harmonics=((1, 1.0), (2, 0.25), (3, 0.08)), tri: bool = False) -> list[float]:
    n = int(dur * sr)
    out = []
    for i in range(n):
        t = i / sr
        env = min(1.0, t / attack) * math.exp(-decay * t)
        s = 0.0
        for mult, amp in harmonics:
            ph = 2 * math.pi * freq * mult * t
            s += amp * ((2 / math.pi) * math.asin(math.sin(ph)) if tri else math.sin(ph))
        out.append(s * env * vol)
    # 3 ms fade-out to avoid clicks
    fade = min(n, int(0.003 * sr))
    for i in range(fade):
        out[n - 1 - i] *= i / fade
    return out


def silence(dur: float, sr: int = SR) -> list[float]:
    return [0.0] * int(dur * sr)


def mix(*tracks: tuple[float, list[float]], sr: int = SR) -> list[float]:
    """Mix (offset_seconds, samples) tracks."""
    length = max(int(off * sr) + len(s) for off, s in tracks)
    out = [0.0] * length
    for off, s in tracks:
        o = int(off * sr)
        for i, v in enumerate(s):
            out[o + i] += v
    return out


def write(name: str, samples: list[float], sr: int = SR) -> None:
    peak = max(1e-9, max(abs(s) for s in samples))
    gain = min(1.0, 0.89 / peak)
    data = array.array("h", (int(max(-1, min(1, s * gain)) * 32767) for s in samples))
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(data.tobytes())


def main() -> None:
    # Rising pentatonic notes for successive tiles (increasing pitch per letter).
    scale = ["C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6", "G6", "A6"]
    for i, n in enumerate(scale):
        write(f"tile_{i}.wav", tone(note(n), 0.16, vol=0.35, decay=22, harmonics=((1, 1), (2, 0.35), (4, 0.06))))

    write("backtrack.wav", tone(note("A4"), 0.08, vol=0.25, decay=40, tri=True))
    write("valid.wav", mix((0, tone(note("E6"), 0.22, vol=0.45, decay=12)), (0.06, tone(note("B6"), 0.3, vol=0.4, decay=10))))
    write("long_word.wav", mix(*[(i * 0.07, tone(note(n), 0.35, vol=0.4, decay=8)) for i, n in enumerate(["C6", "E6", "G6", "C7"])]))
    write("invalid.wav", mix((0, tone(note("E3"), 0.14, vol=0.45, decay=18, tri=True)), (0.08, tone(note("C3"), 0.16, vol=0.4, decay=18, tri=True))))
    write("duplicate.wav", tone(note("G5"), 0.14, vol=0.35, decay=20, tri=True))
    write("combo.wav", mix(*[(i * 0.05, tone(note(n), 0.18, vol=0.38, decay=16)) for i, n in enumerate(["G5", "B5", "D6"])]))
    write("achievement.wav", mix(*[(i * 0.08, tone(note(n), 0.5, vol=0.35, decay=6, harmonics=((1, 1), (2, 0.2), (5, 0.05)))) for i, n in enumerate(["E5", "A5", "C#6", "E6", "A6"])]))
    write("level_up.wav", mix((0, tone(note("C5"), 0.25, vol=0.4, decay=6)), (0.12, tone(note("E5"), 0.25, vol=0.4, decay=6)),
                              (0.24, tone(note("G5"), 0.25, vol=0.4, decay=6)), (0.36, tone(note("C6"), 0.6, vol=0.5, decay=3)),
                              (0.36, tone(note("E6"), 0.6, vol=0.3, decay=3))))
    write("tick.wav", tone(note("A5"), 0.04, vol=0.25, decay=60, tri=True))
    write("game_over.wav", mix(*[(i * 0.14, tone(note(n), 0.4, vol=0.4, decay=5)) for i, n in enumerate(["G5", "E5", "C5"])]))
    write("ui_tap.wav", tone(note("C6"), 0.05, vol=0.2, decay=50))
    # Quests: a short two-note chime for completion, and a brighter shimmering
    # arpeggio with a sustained top chord for the Legendary reveal (~1.1 s).
    write("quest_complete.wav", mix((0, tone(note("G5"), 0.3, vol=0.38, decay=9)), (0.09, tone(note("D6"), 0.45, vol=0.4, decay=7))))
    write("legendary_reveal.wav", mix(*[(i * 0.06, tone(note(n), 0.5, vol=0.3, decay=7, harmonics=((1, 1), (2, 0.3), (3, 0.12))))
                                        for i, n in enumerate(["D5", "F#5", "A5", "D6", "F#6", "A6"])],
                                      (0.42, tone(note("D6"), 0.8, vol=0.3, decay=3)), (0.42, tone(note("A6"), 0.8, vol=0.22, decay=3)),
                                      (0.42, tone(note("F#6"), 0.8, vol=0.2, decay=3))))

    # 16 s ambient loop: four 4-second chords, soft pads + sparse plucks.
    chords = [["C4", "E4", "G4", "B4"], ["A3", "C4", "E4", "G4"], ["F3", "A3", "C4", "E4"], ["G3", "B3", "D4", "E4"]]
    bar = 4.0
    total = int(bar * len(chords) * MUSIC_SR)
    music = [0.0] * total
    for ci, chord in enumerate(chords):
        start = int(ci * bar * MUSIC_SR)
        n = int(bar * MUSIC_SR)
        for name in chord:
            f = note(name)
            for i in range(n):
                t = i / MUSIC_SR
                # slow swell in/out, overlapping neighbours slightly via sine window
                env = math.sin(math.pi * t / bar) ** 1.5
                v = 0.09 * env * (math.sin(2 * math.pi * f * t) + 0.3 * math.sin(2 * math.pi * f * 2.003 * t))
                music[(start + i) % total] += v
        for k, name in enumerate(chord):
            pluck = tone(note(name[:-1] + str(int(name[-1]) + 1)), 0.9, sr=MUSIC_SR, vol=0.06, decay=4)
            off = start + int((0.5 + k * 0.85) * MUSIC_SR)
            for i, v in enumerate(pluck):
                music[(off + i) % total] += v
    write("music_loop.wav", music, sr=MUSIC_SR)
    print(f"Wrote sounds to {OUT}")


if __name__ == "__main__":
    main()
