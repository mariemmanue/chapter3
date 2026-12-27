/* ============================================================
   Everything you'd want to change lives here.
   ============================================================ */
const CONFIG = {
  // ---- Collection switch -------------------------------------------------
  // false = everyone who opens the link sees the "not accepting" page.
  ACCEPTING: true,

  // ---- Stimuli -----------------------------------------------------------
  // manifest.json made by tools/build_manifest.py. Audio paths in it resolve
  // relative to the manifest, so the manifest and audio can be hosted
  // somewhere other than this repo (that host must send CORS headers).
  MANIFEST_URL: "stimuli/placeholder/manifest.json",

  // ---- Design ------------------------------------------------------------
  // Modality is between subjects. Pass ?modality=audio or ?modality=text in
  // the URL (one Proliferate/Prolific study per modality keeps the cells
  // balanced); with no parameter it is assigned at random.
  MODALITIES: ["audio", "text"],

  // One block per dimension; block order is shuffled per participant.
  // `word` is what's shown on screen; `name` is what's saved.
  DIMENSIONS: [
    { name: "standard",     word: "STANDARD" },
    { name: "cooperative",  word: "COOPERATIVE" },
    { name: "respectful",   word: "RESPECTFUL" },
    { name: "professional", word: "PROFESSIONAL" },
  ],

  // Each "round" pairs every clip exactly once (80 clips -> 40 pairs).
  // Clips are full utterances (~2-5 s), so an audio trial is ~8 s.
  // 1 round x 4 blocks = 160 pairs (+8 checks +4 practice = 172 trials, ~23 min
  // of task); each clip is judged 4 times (once per dimension).
  // 2 rounds = 332 trials, ~45 min: too long. No same-speaker pairs; no
  // pair repeats in a block.
  ROUNDS_PER_BLOCK: 1,
  CATCH_PER_BLOCK: 2,      // "press J now" attention checks per block
  N_PRACTICE: 4,

  // ---- Timing (ms) -------------------------------------------------------
  FIXATION_MS: 400,
  ISI_MS: 250,             // gap between the two clips (audio)
  RESPONSE_WINDOW_MS: 2500, // after the second clip ends (audio)
  // Text: both transcripts stay on screen for base + per-word time
  // (two 10-word utterances -> 1500 + 20*250 = 6.5 s).
  TEXT_MS_BASE: 1500,
  TEXT_MS_PER_WORD: 250,
  TOO_SLOW_MS: 700,
  KEYS: ["f", "j"],         // f = first/left, j = second/right

  // ---- Post-task questionnaire -------------------------------------------
  // After the blocks, ask about this participant's top-N and bottom-N clips,
  // ranked by their own running Elo on POST_RANK_DIMENSION ("mean" = all).
  POST_N_EACH: 3,
  POST_RANK_DIMENSION: "standard",
  ELO_K: 32,

  // ---- Screening (audio only) --------------------------------------------
  HEADPHONE_CHECK: true,
  HEADPHONE_PASS: 5,        // of 6. Failing is recorded, not exclusionary.

  // ---- Text ---------------------------------------------------------------
  STUDY_TITLE: "Speech Perception Study",
  EST_MINUTES: 35,
  PAY_TEXT: "the rate posted on Prolific",

  // TODO: paste the consent text from YOUR approved IRB protocol.
  // (Do not reuse another protocol's text; the PI/contacts must match yours.)
  CONSENT_HTML: `
    <h2>Consent to participate</h2>
    <p><b>[PLACEHOLDER — replace with the consent form from your approved Stanford IRB protocol:
    study purpose, procedures, time, risks/benefits, payment, voluntariness, Protocol Director
    contact, and IRB contact information.]</b></p>
    <p>If you agree to participate, click "I agree".</p>`,
};
