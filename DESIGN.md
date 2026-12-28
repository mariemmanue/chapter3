# Chapter 3 design: perception study

*Moved here 2026-12-27 from the Study 3 section of `PNAS_THREE_STUDY_OUTLINE.md` in the dissertation repo.
"Study 2" means Chapter 2 (the bodycam observational study). Clip selection is done by
`Chapter2/ch3_pick_clips.py` in the dissertation repo, which isn't in this repo; its worksheet holds stop
identifiers and stays off GitHub. How to run the experiment is in [README.md](README.md).*


**What Study 2 leaves open, and the task that answers it:**

| # | Open after Study 2 | Task | Hypothesis |
|---|---|---|---|
| 1 | Is the dialect difference *audible* in real time? Study 2 measured it by hand from transcripts. | **Standard** block: per-clip standardness score vs the clip's own feature count and the speaker's whole-stop DDM | **3a** |
| 2 | Words or voice? Transcripts only capture grammar. | **Text vs audio**, same utterance. Audio − text, by clip features; **featureless** utterances isolate voice | **3b** |
| 3 | Why more searching and less ticketing, with no change in tone? (The contraband hit rate, 20% vs 18%, can't answer this: it doesn't show whether searches of high-dialect men were on weaker grounds.) | **Cooperative / respectful / professional / suspicious / threatening** blocks: are less standard speakers read as less cooperative or more suspect? | **3d** |
| 4 | Officer-specific, or general social perception? | **Outcome block** ("which driver was searched?"), always last: do naive listeners share the association, and do their picks match real outcomes? | **3c** |
| 5 | Is the judgement there from his first words, and does it move as his speech shifts? (Dialect falls 11% across a stop, about equally in escalated and routine stops.) | **Early vs late** utterance from the same speaker: same voice, different density, so the early–late rating gap isolates dialect from who the speaker is | **3e** |
| 6 | Length (search OR 1.8–2.5 depending on the length control) | Duration-matched clips, with duration recorded | design |
| 7 | Why doesn't dialect change officer tone? | Follows from 1 + 3: if listeners hear dialect and judge it socially, missed perception can't explain the tone null | inference |

**Questions:**
- **3a.** Do listeners hear dialect density?
- **3b.** Does audio add judgment beyond the words, especially on featureless utterances?
- **3c.** Do naive listeners pick high-dialect speakers as "searched", and do their picks from *early* clips track what the officer actually did?
- **3d.** Are lower-standardness speakers rated less cooperative / respectful / professional and more suspicious / threatening? That would be a perceptual route from dialect to the action difference in Study 2.
- **3e.** Within speaker, does the early–late change in ratings track the early–late change in features? Are early clips from stops that later escalated already rated less standard or more suspect?

**Design (current, as coded):**
- **Clips:** 40 Black male speakers × 2 utterances (early and late in the stop). Each clip is **one
  full civilian utterance of about 2–6 s**, not a 500 ms snippet.
  - Early comes from the opening window, the first ~45 words, the same window as Study 2's
    first-45-words result and Rho et al.
  - Late comes from after the halfway point.
- **Strata:** escalation × dialect half, 10 speakers per cell (`ch3_pick_clips.py`; 64-row worksheet =
  40 primaries + 24 reserves).
- **Feature mix:** about half the picks with features and half without, within each cell, early and late.
- **Between subjects:** Text vs Audio (`?modality=`). No visual cues to race.
- **Task:** pairwise, F = first / left, J = second / right. Response window 2.5 s after the second clip
  (audio), or 1.5 s + 0.25 s per word (text).
  - **6 trait blocks** in shuffled order: standard, cooperative, respectful, professional,
    suspicious, threatening.
  - **Outcome block last:** "These recordings come from traffic stops… Which driver do you think was
    searched?"
  - Each block pairs every clip once (40 pairs), with no same-speaker pairs and 2 attention checks.
    Which clip plays first is balanced over the session.
- **Length:** all traits = 298 trials, about 50 minutes. `TRAITS_PER_PARTICIPANT: 3` gives each
  participant a random 3 traits + outcome = 172 trials, about 30 minutes. **Decision open.**
- **Screening:** a headphone check (Woods et al. 2017) in audio, and attention checks.
- **Post-task:** perceived race, education, accent (audio) / dialect (text) strength and SES for each
  participant's own top-3 and bottom-3 clips.
- **Demographics:** includes AAE exposure. The participant is also asked what they think the study was about.
- **Platform:** Prolific via Proliferate; jsPsych on GitHub Pages; audio served off-repo.

**Per-clip outputs that link to Studies 1–2:**
- the clip's feature count and the speaker's whole-stop DDM (hand and DeepSeek)
- Text and Audio scores per trait, and the modality delta (Audio − Text)
- the outcome-block score
- the officer's actual outcome

**Clip selection (`ch3_pick_clips.py`, worksheet `../2014 BWC/Ch3 Audio/ch3_clip_worksheet_v2.txt`):**
- **Per-utterance listing:** each window lists the candidate utterances with time, length, words and your
  feature marks, never the text. Marks are aligned from `My Labels.txt`; 99.5% of rows match.
- **Featured utterances are sparse,** about 1 per 40 words, so the sheet adds up to 3 featured utterances
  from the same half of the stop, marked "outside window".
  - Featured options: 33/40 early and 31/40 late primaries.
  - Featureless options: 30/40 and 26/40.
- **Screen content hard.** Full utterances can give the outcome away ("why are you searching me").
  Content cues are identical across modality, so they don't bias 3b, but they do bias the outcome block
  (3c).

**Still to settle before preregistering:**
1. **All 6 traits, or 3 per participant?** All 6 runs about 50 minutes. 3 per participant runs about
   30 minutes and needs about twice the participants per trait.
2. **Preregister** 3a–3e (OSF or AsPredicted). PNAS reviewers weigh this, and it offsets Study 2's
   lack of preregistration.
3. **Power.** Simulate per-clip score reliability for 80 clips at the chosen trial count before fixing N.
   The link to real outcomes rests on 40 speakers, so keep 3c's outcome-accuracy analysis secondary.
   The within-listener tests are well powered.
4. **IRB and DUA** for playing bodycam audio to online participants. Consent text comes from your own
   protocol.
5. **Optional:** a low-pass-filtered audio condition (prosody without words).

**Main figure 5.**
- (A) Standardness score vs clip features, Text and Audio panels.
- (B) Modality delta by clip features, with featureless clips highlighted.
- (C) The outcome-block score of early clips vs the actual search outcome.
