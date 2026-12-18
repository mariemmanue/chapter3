# Chapter 3: speech perception study (pairwise judgments)

jsPsych 7 experiment, hosted on GitHub Pages, recruited through Proliferate → Prolific.
Participants hear (audio condition) or read (text condition) two very short speech clips and
choose which speaker sounds more STANDARD / COOPERATIVE / RESPECTFUL / PROFESSIONAL
(one block per dimension). Raw pair outcomes are saved for Elo / Bradley–Terry fitting offline.

## How many trials, and why
The planning notes say "4 blocks, each clip seen 4 times" and "350–360 trials". Those two don't fit together.
With 80 clips and **pairs**, one "round" (every clip used exactly once) is 40 trials, so 4 blocks with
each clip seen once per block is only 160 trials. Hitting ~350 needs each clip about twice per block.

Current setting (`ROUNDS_PER_BLOCK: 2` in `config.js`):

| | per block | total |
|---|---|---|
| real pairs | 80 (2 rounds × 40) | 320 |
| attention checks | 2 | 8 |
| practice | | 4 |
| **trials** | | **332** |
| times each clip is judged | 2 | 8 (2 per dimension) |
| times each clip plays first | 1 | 4 |

Timing: an audio trial is about 3 s (0.4 s fixation + 0.5 s clip + 0.25 s gap + 0.5 s clip + ~1 s to answer),
so 332 trials take about 17 min of task time, or about 25 min with instructions and the questionnaire. The
planning estimate of 11 trials/min (<40 min) is conservative for 500 ms clips. `ROUNDS_PER_BLOCK: 3` gives
492 trials (~25 min of task time) and 12 judgments per clip.

Estimating Elo / Bradley–Terry well needs many judgments per clip **across** participants.
Per participant it's 2 per dimension, so the per-clip estimates come from pooling.

## Files
| file | what |
|---|---|
| `config.js` | **every knob**: collection switch, stimulus manifest URL, dimensions, rounds, timing, consent text |
| `experiment.js` | the timeline |
| `util.js` | pair scheduling (no same-speaker pairs, no repeats in a block, first/second balanced) and Elo |
| `tools/build_manifest.py` | stimulus CSV → `manifest.json` |
| `tools/make_placeholder_stimuli.py` | tone placeholders + headphone-check files |
| `stimuli/placeholder/` | 80 fake clips (40 speakers × early/late) so everything runs now |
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
