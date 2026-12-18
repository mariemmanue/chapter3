"""Turn a stimulus table into the manifest.json the experiment loads.

Usage:  python3 tools/build_manifest.py path/to/stimuli.csv

CSV columns (one row per clip):
  clip_id      unique id, e.g. S07_c3
  speaker_id   clips from the same speaker are never paired with each other
  file         audio path, relative to the CSV's folder (or an absolute URL)
  transcript   text shown in the text condition
  practice     1 = practice-only clip (never in the main blocks), else 0
  ...          any extra columns (e.g. ddm_total) are copied through and saved with each trial

manifest.json is written next to the CSV. Durations are read from local .wav files.
"""
import csv
import json
import os
import sys
import wave

REQUIRED = ["clip_id", "speaker_id", "file", "transcript"]


def duration_ms(path):
    try:
        with wave.open(path) as w:
            return round(1000 * w.getnframes() / w.getframerate())
    except (FileNotFoundError, wave.Error):
        return None


def main(csv_path):
    folder = os.path.dirname(os.path.abspath(csv_path))
    with open(csv_path, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    missing = [c for c in REQUIRED if c not in rows[0]]
    if missing:
        sys.exit(f"missing columns: {missing}")

    clips, problems = [], []
    seen = set()
    for r in rows:
        if r["clip_id"] in seen:
            problems.append(f"duplicate clip_id {r['clip_id']}")
        seen.add(r["clip_id"])
        clip = dict(r)
        clip["practice"] = str(r.get("practice", "0")).strip() in ("1", "true", "TRUE", "yes")
        if not r["file"].startswith("http"):
            local = os.path.join(folder, r["file"])
            clip["duration_ms"] = duration_ms(local)
            if clip["duration_ms"] is None:
                problems.append(f"cannot read audio for {r['clip_id']}: {local}")
        clips.append(clip)

    main_clips = [c for c in clips if not c["practice"]]
    speakers = {c["speaker_id"] for c in main_clips}
    out = os.path.join(folder, "manifest.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"clips": clips}, f, indent=1, ensure_ascii=False)

    durs = [c["duration_ms"] for c in main_clips if c.get("duration_ms")]
    print(f"{out}: {len(main_clips)} main clips from {len(speakers)} speakers, "
          f"{len(clips) - len(main_clips)} practice clips")
    if durs:
        print(f"durations: {min(durs)}-{max(durs)} ms")
    for p in problems:
        print("WARNING:", p)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
