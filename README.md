# Chapter 3: speech perception study (pairwise judgments)

jsPsych 7 experiment, hosted on GitHub Pages, recruited through Proliferate → Prolific.
Participants hear (audio condition) or read (text condition) two very short speech clips and
choose which speaker sounds more STANDARD / COOPERATIVE / RESPECTFUL / PROFESSIONAL
(one block per dimension). Raw pair outcomes are saved for Elo / Bradley–Terry fitting offline.

## How many trials, and why
Clips are full sentences / utterances (about 2–5 s), not 500 ms snippets, so the text condition
has real morphosyntax to read. That makes each trial longer, so the count comes down.

One "round" uses every clip exactly once: 80 clips (40 speakers × early/late) = 40 pairs.

Current setting (`ROUNDS_PER_BLOCK: 1` in `config.js`):

| | per block | total |
|---|---|---|
| real pairs | 40 | 160 |
| attention checks | 2 | 8 |
| practice | | 4 |
| **trials** | | **172** |
| times each clip is judged | 1 | 4 (once per dimension) |

Timing: an audio trial is about 8 s (0.4 s fixation + ~3 s clip + 0.25 s gap + ~3 s clip + ~1.5 s to answer).
That's ~23 min of task, ~35 min in all. Text trials show both transcripts for 1.5 s + 0.25 s per word
(`TEXT_MS_BASE`, `TEXT_MS_PER_WORD`). `ROUNDS_PER_BLOCK: 2` is 332 trials, about 45 min of task: too long.

Each participant judges each clip only 4 times, so the per-clip scores (Elo / Bradley–Terry) come from
pooling across participants. Simulate reliability before fixing N.

Keep the clips roughly matched in duration. Chapter 2's search effect depends on how stop length is
controlled; equal-length clips remove length by design.

## Files
| file | what |
|---|---|
| `config.js` | **every knob**: collection switch, stimulus manifest URL, dimensions, rounds, timing, consent text |
| `experiment.js` | the timeline |
| `util.js` | pair scheduling (no same-speaker pairs, no repeats in a block, first/second balanced) and Elo |
| `tools/build_manifest.py` | stimulus CSV → `manifest.json` |
| `tools/make_placeholder_stimuli.py` | tone placeholders + headphone-check files |
| `stimuli/placeholder/` | 80 fake 2–3.5 s clips (40 speakers × early/late) so everything runs now |
| `stimuli/check/` | Woods et al. (2017) headphone screen |

## Run locally
```
python3 -m http.server 8000
```
- `http://localhost:8000/?modality=audio&debug=1`: click through; the data table appears at the end
- `?modality=text&debug=1`: the text condition
- `?simulate=1&modality=audio`: jsPsych simulates a whole participant and prints the saved rows

(Opening `index.html` as a file doesn't work: the manifest is fetched over HTTP.)

## Stop / start collection
Set `ACCEPTING: false` in `config.js` and push. Everyone sees "not accepting new participants". `?debug=1` still works for you.

## Real stimuli
1. Make a CSV with `clip_id, speaker_id, file, transcript, practice` (extra columns are kept).
2. `python3 tools/build_manifest.py path/to/stimuli.csv`
3. Point `MANIFEST_URL` at the resulting `manifest.json`.

**Real clips and transcripts never go in this repo** (`stimuli/real/` is git-ignored). A GitHub Pages
repo is public, even if the repo is private on some plans. Host the manifest and audio wherever the data agreement
allows, and enable CORS there. Note that anything a participant's browser plays can also be downloaded by that participant.

## Proliferate / Prolific
- Create one Proliferate experiment per condition, with study URLs
  `https://mariemmanue.github.io/chapter3/?modality=audio` and `...?modality=text`.
  Proliferate appends `experiment_id` and `participant_id` itself.
- At the end, `proliferate.submit()` uploads the data and redirects to the Prolific completion URL.
  Don't redirect yourself before it finishes.
- No emails or other identifying info: Prolific handles payment.

## Saved data
One row per screen (fixation, playback and "too slow" rows are dropped). Pair rows (`task == "pair"`) have
`block, dimension, first_clip, second_clip, first_speaker, second_speaker, response, rt, chose
(first/second/null on timeout), winner_clip, loser_clip, is_catch, catch_correct, practice`.
Every row also has `modality, block_order, participant_id, headphone_correct, headphone_pass, exp_version`.

## After changing code
Bump `EXP_VERSION` in `experiment.js` **and** the `?v=` on the script tags in `index.html`.
Otherwise browsers can keep a cached old `util.js` next to a new `experiment.js`.
