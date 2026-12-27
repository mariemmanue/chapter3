"""Generate stand-in stimuli so the experiment runs end to end without real clips.

Writes:
  stimuli/placeholder/audio/*.wav   80 test clips (40 speakers x early/late) + 4 practice clips, 2-3.5 s tones (stand-ins for utterances)
  stimuli/placeholder/stimuli.csv   the source table build_manifest.py reads
  stimuli/check/hp_*.wav            Woods et al. (2017) headphone-screening trials

Run from the repo root:  python3 tools/make_placeholder_stimuli.py
Then:                    python3 tools/build_manifest.py stimuli/placeholder/stimuli.csv
"""
import csv
import itertools
import math
import os
import struct
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 16000


def write_wav(path, left, right=None):
    """16-bit PCM; mono if right is None."""
    channels = 1 if right is None else 2
    with wave.open(path, "wb") as w:
        w.setnchannels(channels)
        w.setsampwidth(2)
        w.setframerate(SR)
        frames = bytearray()
        for i, l in enumerate(left):
            frames += struct.pack("<h", int(max(-1, min(1, l)) * 32767))
            if right is not None:
                frames += struct.pack("<h", int(max(-1, min(1, right[i])) * 32767))
        w.writeframes(bytes(frames))


def tone(freq, ms, amp=0.3, ramp_ms=20):
    n = int(SR * ms / 1000)
    r = int(SR * ramp_ms / 1000)
    out = []
    for i in range(n):
        env = min(1.0, i / r, (n - 1 - i) / r) if r else 1.0
        out.append(amp * env * math.sin(2 * math.pi * freq * i / SR))
    return out


def placeholder_clips():
    out_dir = os.path.join(ROOT, "stimuli", "placeholder")
    audio_dir = os.path.join(out_dir, "audio")
    os.makedirs(audio_dir, exist_ok=True)
    rows = []
    for s in range(1, 41):
        spk = f"S{s:02d}"
        for pos in ("early", "late"):
            clip = f"{spk}_{pos}"
            write_wav(os.path.join(audio_dir, clip + ".wav"), tone(150 + 10 * s + (5 if pos == "late" else 0), 2000 + 75 * (s % 20)))
            rows.append(dict(clip_id=clip, speaker_id=spk, file=f"audio/{clip}.wav",
                             transcript=f"placeholder utterance for {clip} with about ten words in it", practice=0, position=pos))
    for s in ("P1", "P2"):
        for c in (1, 2):
            clip = f"{s}_c{c}"
            write_wav(os.path.join(audio_dir, clip + ".wav"), tone(600 + 40 * c, 2500))
            rows.append(dict(clip_id=clip, speaker_id=s, file=f"audio/{clip}.wav",
                             transcript=f"[practice transcript {clip}]", practice=1, position=""))
    with open(os.path.join(out_dir, "stimuli.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {len(rows)} placeholder clips to {out_dir}")


def headphone_check():
    """Woods, Siegel, Traer & McDermott (2017). Three 200 Hz tones; one is 6 dB quieter,
    one is phase-inverted between the ears. Over loudspeakers the antiphase tone cancels and
    sounds quietest; over headphones the -6 dB tone does. Correct answer = the -6 dB tone."""
    out_dir = os.path.join(ROOT, "stimuli", "check")
    os.makedirs(out_dir, exist_ok=True)
    base = tone(200, 1000, amp=0.4, ramp_ms=100)
    gap = [0.0] * int(SR * 0.5)
    for quiet, anti in itertools.permutations(range(3), 2):
        left, right = [], []
        for pos in range(3):
            if pos == quiet:
                l = [x * 10 ** (-6 / 20) for x in base]
                r = l
            elif pos == anti:
                l, r = base, [-x for x in base]
            else:
                l = r = base
            left += l + (gap if pos < 2 else [])
            right += r + (gap if pos < 2 else [])
        write_wav(os.path.join(out_dir, f"hp_q{quiet + 1}_a{anti + 1}.wav"), left, right)
    write_wav(os.path.join(out_dir, "volume.wav"), *(2 * [tone(200, 2000, amp=0.4, ramp_ms=100)]))
    print(f"wrote headphone-check files to {out_dir}")


if __name__ == "__main__":
    placeholder_clips()
    headphone_check()
