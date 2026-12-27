/* Pairwise speech judgments: audio vs. text, Elo-style comparisons.
   URL parameters:
     modality=audio|text      condition (random if absent)
     experiment_id, participant_id   added by Proliferate; without them, submit runs in debug mode
     debug=1                  ignore ACCEPTING, show the data table at the end instead of submitting
     simulate=1               run jsPsych's simulator (no audio, no clicks) and print the data
*/
const EXP_VERSION = "0.3.0"; // keep in sync with the ?v= in index.html (cache-busting)
const URLP = new URLSearchParams(window.location.search);
const DEBUG = URLP.has("debug");
const SIMULATE = URLP.has("simulate");
const C = CONFIG;
const [KEY1, KEY2] = C.KEYS;
const NOT_SAVED = ["fixation", "play", "isi", "too_slow"];

main().catch((err) => {
  document.body.innerHTML = `<div class="closed"><p>Sorry, the study could not load.
    Please return it on Prolific and message the researcher.</p><pre>${err}</pre></div>`;
  console.error(err);
});

async function main() {
  if (!C.ACCEPTING && !DEBUG && !SIMULATE) {
    document.body.innerHTML = `<div class="closed"><p>This study is currently not accepting new
      participants. Please check back later.</p></div>`;
    return;
  }

  // ---------- stimuli ----------
  const manifestURL = new URL(C.MANIFEST_URL, window.location.href);
  const res = await fetch(manifestURL);
  if (!res.ok) throw new Error(`manifest ${manifestURL}: HTTP ${res.status}`);
  const manifest = await res.json();
  const all = manifest.clips.map((c) => ({ ...c, src: new URL(c.file, manifestURL).href }));
  const mainClips = all.filter((c) => !c.practice);
  const practiceClips = all.filter((c) => c.practice);
  const byId = Object.fromEntries(all.map((c) => [c.clip_id, c]));

  // ---------- condition ----------
  const modality = C.MODALITIES.includes(URLP.get("modality"))
    ? URLP.get("modality")
    : C.MODALITIES[Math.floor(Math.random() * C.MODALITIES.length)];
  const AUDIO = modality === "audio";
  const traits = shuffle(C.DIMENSIONS).slice(0, C.TRAITS_PER_PARTICIPANT || C.DIMENSIONS.length);
  const dims = C.OUTCOME_BLOCK ? [...traits, C.OUTCOME_BLOCK] : traits;   // outcome always last

  // ---------- schedule (built up front so it's saved and reproducible) ----------
  // Balance first/second over the whole session: each clip appears
  // 4 x ROUNDS_PER_BLOCK times, so it plays first exactly half of them.
  const rawBlocks = dims.map(() => makeBlockPairs(mainClips, C.ROUNDS_PER_BLOCK));
  const oriented = balanceOrder(rawBlocks.flat());
  let k = 0;
  const blocks = dims.map((d, i) => ({
    dim: d,
    trials: addCatches(rawBlocks[i].map(() => oriented[k++]), C.CATCH_PER_BLOCK, mainClips, [KEY2, KEY1]),
  }));
  const practicePool = practiceClips.length >= 2 ? practiceClips : mainClips;
  const practice = [];
  while (practice.length < C.N_PRACTICE) {
    const [a, b] = shuffle(practicePool);
    if (a.speaker_id !== b.speaker_id || new Set(practicePool.map((c) => c.speaker_id)).size < 2) {
      practice.push({ first: a, second: b, is_catch: false });
    }
  }
  const totalPairs = practice.length + blocks.reduce((s, b) => s + b.trials.length, 0);

  // ---------- state ----------
  const elo = Object.fromEntries(dims.map((d) => [d.name, {}]));
  let donePairs = 0;
  let postClips = [];

  const jsPsych = initJsPsych({
    show_progress_bar: true,
    auto_update_progress_bar: false,
    message_progress_bar: "Progress",
    on_finish: () => finish(jsPsych),
  });
  jsPsych.data.addProperties({
    exp_version: EXP_VERSION,
    modality,
    block_order: dims.map((d) => d.name).join(","),
    experiment_id: URLP.get("experiment_id") || "NONE",
    participant_id: URLP.get("participant_id") || "NONE",
    manifest_url: manifestURL.href,
    start_time: new Date().toISOString(),
  });

  const timeline = [];

  // ---------- browser, consent, intro ----------
  // (skipped in simulate mode: it waits on real animation frames, which headless browsers don't give it)
  if (!SIMULATE) timeline.push({
    type: jsPsychBrowserCheck,
    inclusion_function: (d) => !d.mobile,
    exclusion_message: () =>
      `<p>This study has to be done on a laptop or desktop computer. Please return it on Prolific.</p>`,
    data: { task: "browser_check" },
  });

  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `<div class="text">${C.CONSENT_HTML}</div>`,
    choices: ["I agree"],
    data: { task: "consent" },
  });

  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `<div class="text">
      <p>Welcome! This study takes about ${C.EST_MINUTES} minutes. You will be paid ${C.PAY_TEXT}.</p>
      <p>Please do it in one sitting, in a quiet place, on a laptop or desktop computer.</p>
      ${AUDIO ? "<p><b>You will need headphones or earphones.</b> Please put them on now.</p>" : ""}
      </div>`,
    choices: ["Continue"],
    data: { task: "intro" },
  });

  // ---------- audio setup: preload, volume, headphone screen ----------
  if (AUDIO) {
    const hpFiles = [];
    for (let q = 1; q <= 3; q++) for (let a = 1; a <= 3; a++) if (q !== a) hpFiles.push({ q, a, file: `stimuli/check/hp_q${q}_a${a}.wav` });
    timeline.push({
      type: jsPsychPreload,
      audio: all.map((c) => c.src).concat(C.HEADPHONE_CHECK ? hpFiles.map((h) => h.file).concat(["stimuli/check/volume.wav"]) : []),
      message: "<p>Loading sounds…</p>",
      max_load_time: 180000,
      continue_after_error: false,
      error_message: "<p>Sorry, the sounds failed to load. Please return the study on Prolific and message the researcher.</p>",
      data: { task: "preload" },
    });

    if (C.HEADPHONE_CHECK) {
      timeline.push({
        timeline: [{
          type: jsPsychAudioButtonResponse,
          stimulus: "stimuli/check/volume.wav",
          prompt: `<div class="text"><p>Adjust your volume so this tone is clearly audible but comfortable.</p></div>`,
          choices: ["Play again", "Volume is good"],
          response_allowed_while_playing: true,
          data: { task: "volume" },
        }],
        loop_function: (d) => d.values()[0].response === 0,
      });
      timeline.push({
        type: jsPsychHtmlButtonResponse,
        stimulus: `<div class="text"><p>Next you will hear sets of three tones.</p>
          <p>After each set, choose which tone was the <b>quietest</b>: the first, second, or third.</p>
          <p>Listen carefully; each set plays only once.</p></div>`,
        choices: ["Start"],
        data: { task: "hp_instructions" },
      });
      timeline.push({
        timeline: [{
          type: jsPsychAudioButtonResponse,
          stimulus: jsPsych.timelineVariable("file"),
          prompt: `<p>Which tone was the quietest?</p>`,
          choices: ["First", "Second", "Third"],
          response_allowed_while_playing: false,
          data: { task: "headphone", hp_quiet: jsPsych.timelineVariable("q"), hp_anti: jsPsych.timelineVariable("a") },
          on_finish: (d) => { d.correct = d.response === d.hp_quiet - 1; },
        }],
        timeline_variables: hpFiles,
        randomize_order: true,
      });
      timeline.push({
        type: jsPsychCallFunction,
        func: () => {
          const n = jsPsych.data.get().filter({ task: "headphone" }).filter({ correct: true }).count();
          jsPsych.data.addProperties({ headphone_correct: n, headphone_pass: n >= C.HEADPHONE_PASS });
        },
        data: { task: "headphone_score" },
      });
    }
  }

  // ---------- task instructions ----------
  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `<div class="text">${AUDIO
      ? `<p>On each trial you will hear two short clips of speech, one after the other.
           They are very short, often only a word or two.</p>
         <p>Then decide which speaker sounded more like a given quality.
           Press <kbd>${KEY1.toUpperCase()}</kbd> for the <b>first</b> clip or <kbd>${KEY2.toUpperCase()}</kbd> for the <b>second</b>.</p>`
      : `<p>On each trial you will see two short pieces of transcribed speech, side by side.
           They are very short, often only a word or two.</p>
         <p>Decide which speaker sounds more like a given quality.
           Press <kbd>${KEY1.toUpperCase()}</kbd> for the <b>left</b> one or <kbd>${KEY2.toUpperCase()}</kbd> for the <b>right</b> one.</p>`}
      <p>You only have a few seconds to answer, so go with your first impression. There are no right or wrong answers.</p>
      <p>Sometimes you will be asked to press a specific key instead. Please watch for that.</p>
      <p>Rest your fingers on <kbd>${KEY1.toUpperCase()}</kbd> and <kbd>${KEY2.toUpperCase()}</kbd>. We'll start with a few practice trials.</p></div>`,
    choices: ["Start practice"],
    data: { task: "instructions" },
  });

  // ---------- trial builders ----------
  function questionHTML(dim, t) {
    if (t.is_catch) return `<p class="q">Attention check: press <kbd>${t.catch_key.toUpperCase()}</kbd> now.</p>`;
    const [l1, l2] = AUDIO ? ["first", "second"] : ["left", "right"];
    const q = dim.question || `Which speaker ${AUDIO ? "sounded" : "sounds"} more <b>${dim.word}</b>?`;
    return `<p class="q">${q}</p>
      <div class="keys"><span><kbd>${KEY1.toUpperCase()}</kbd> ${l1}</span><span><kbd>${KEY2.toUpperCase()}</kbd> ${l2}</span></div>`;
  }

  function pairTrial(t, dim, blockIdx, trialIdx, isPractice) {
    const data = {
      task: "pair",
      practice: isPractice,
      block: blockIdx,
      trial_in_block: trialIdx,
      dimension: dim.name,
      is_catch: t.is_catch,
      catch_key: t.catch_key || null,
      first_clip: t.first.clip_id,
      second_clip: t.second.clip_id,
      first_speaker: t.first.speaker_id,
      second_speaker: t.second.speaker_id,
    };
    const score = (d) => {
      d.chose = d.response == null ? null
        : jsPsych.pluginAPI.compareKeys(d.response, KEY1) ? "first" : "second";
      if (d.is_catch) {
        d.catch_correct = d.response != null && jsPsych.pluginAPI.compareKeys(d.response, d.catch_key);
      } else if (d.chose) {
        d.winner_clip = d.chose === "first" ? d.first_clip : d.second_clip;
        d.loser_clip = d.chose === "first" ? d.second_clip : d.first_clip;
        if (!d.practice) eloUpdate(elo[d.dimension], d.winner_clip, d.loser_clip, C.ELO_K);
      }
      donePairs++;
      jsPsych.setProgressBar(donePairs / totalPairs);
    };

    const fix = {
      type: jsPsychHtmlKeyboardResponse,
      stimulus: `<div class="fix">+</div>`,
      choices: "NO_KEYS",
      trial_duration: C.FIXATION_MS,
      data: { task: "fixation" },
      // Run for real even in simulate mode: data-only simulation chains trials by recursion
      // and overflows the stack on a ~1000-trial session; a real timeout unwinds it each pair.
      simulation_options: { simulate: false },
    };
    const tooSlow = {
      timeline: [{
        type: jsPsychHtmlKeyboardResponse,
        stimulus: `<p class="slow">Too slow — please answer faster.</p>`,
        choices: "NO_KEYS",
        trial_duration: C.TOO_SLOW_MS,
        data: { task: "too_slow" },
      }],
      conditional_function: () => jsPsych.data.get().filter({ task: "pair" }).last(1).values()[0].response == null,
    };

    if (!AUDIO) {
      return [fix, {
        type: jsPsychHtmlKeyboardResponse,
        stimulus: `<div class="pair">
            <div class="card"><span class="slot">1</span><p>${t.first.transcript}</p></div>
            <div class="card"><span class="slot">2</span><p>${t.second.transcript}</p></div>
          </div>${questionHTML(dim, t)}`,
        choices: C.KEYS,
        trial_duration: C.TEXT_MS_BASE + C.TEXT_MS_PER_WORD *
          (t.first.transcript.split(/\s+/).length + t.second.transcript.split(/\s+/).length),
        data,
        on_finish: score,
      }, tooSlow];
    }

    const play = (clip, n) => ({
      type: jsPsychAudioKeyboardResponse,
      stimulus: clip.src,
      choices: "NO_KEYS",
      trial_ends_after_audio: true,
      prompt: `<div class="slot big">${n}</div>`,
      data: { task: "play", clip: clip.clip_id },
    });
    return [
      fix,
      play(t.first, 1),
      { type: jsPsychHtmlKeyboardResponse, stimulus: "", choices: "NO_KEYS", trial_duration: C.ISI_MS, data: { task: "isi" } },
      play(t.second, 2),
      {
        type: jsPsychHtmlKeyboardResponse,
        stimulus: questionHTML(dim, t),
        choices: C.KEYS,
        trial_duration: C.RESPONSE_WINDOW_MS,
        data,
        on_finish: score,
      },
      tooSlow,
    ];
  }

  // ---------- practice ----------
  const practiceDim = { name: "practice_friendly", word: "FRIENDLY" };
  practice.forEach((t, i) => timeline.push(...pairTrial(t, practiceDim, -1, i, true)));

  // ---------- main blocks ----------
  blocks.forEach((b, bi) => {
    timeline.push({
      type: jsPsychHtmlKeyboardResponse,
      stimulus: `<div class="text"><p>${bi === 0 ? "Practice is over. " : ""}Part ${bi + 1} of ${blocks.length}.</p>
        <p>${b.dim.intro || `In this part, decide which speaker ${AUDIO ? "sounded" : "sounds"} more <b>${b.dim.word}</b>.`}</p>
        <p>Press the space bar to begin.</p></div>`,
      choices: [" "],
      data: { task: "block_intro", block: bi, dimension: b.dim.name },
    });
    b.trials.forEach((t, ti) => timeline.push(...pairTrial(t, b.dim, bi, ti, false)));
    if (bi < blocks.length - 1) {
      timeline.push({
        type: jsPsychHtmlKeyboardResponse,
        stimulus: `<div class="text"><p>You finished part ${bi + 1} of ${blocks.length}. Take a short break if you like.</p>
          <p>Press the space bar when you're ready to continue.</p></div>`,
        choices: [" "],
        data: { task: "break", block: bi },
      });
    }
  });

  // ---------- post-task: participant's own top / bottom clips ----------
  timeline.push({
    type: jsPsychCallFunction,
    func: () => {
      // Rank on this participant's traits only (never the outcome block). If they
      // didn't get POST_RANK_DIMENSION, fall back to the mean over their traits.
      const traitElo = Object.fromEntries(traits.map((d) => [d.name, elo[d.name]]));
      const rankDim = traitElo[C.POST_RANK_DIMENSION] ? C.POST_RANK_DIMENSION : "mean";
      const ranked = rankClips(traitElo, rankDim, mainClips.map((c) => c.clip_id));
      const top = ranked.slice(0, C.POST_N_EACH);
      const bottom = ranked.slice(-C.POST_N_EACH);
      postClips = shuffle([...top.map((id) => ({ id, rank_group: "top" })), ...bottom.map((id) => ({ id, rank_group: "bottom" }))]);
      return postClips;
    },
    data: { task: "post_select" },
  });
  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `<div class="text"><p>Almost done. Next, you'll ${AUDIO ? "hear" : "see"} a few of the clips again and answer some questions about each speaker.</p></div>`,
    choices: ["Continue"],
    data: { task: "post_intro" },
  });
  const scale5 = (name, lo, hi) => `<div class="scale">${lo}
      ${[1, 2, 3, 4, 5].map((v) => `<label><input type="radio" name="${name}" value="${v}" required>${v}</label>`).join("")}
      ${hi}</div>`;
  for (let i = 0; i < 2 * C.POST_N_EACH; i++) {
    timeline.push({
      timeline: [{
        type: jsPsychSurveyHtmlForm,
        on_start: () => setTimeout(simFill, 0),
        preamble: () => {
          const c = byId[postClips[i].id];
          return AUDIO
            ? `<p>Speaker ${i + 1} of ${postClips.length}. Press play to listen (as often as you like).</p><audio controls src="${c.src}"></audio>`
            : `<p>Speaker ${i + 1} of ${postClips.length}.</p><div class="card single"><p>${c.transcript}</p></div>`;
        },
        html: `<div class="form">
          <p>What do you think this speaker's race or ethnicity is?<br><select name="perceived_race" required>
            <option value="" selected disabled>choose</option>
            <option>Black or African American</option><option>White</option><option>Hispanic or Latino</option>
            <option>Asian</option><option>Other</option><option>Can't tell</option></select></p>
          <p>What is this speaker's highest level of education likely to be?<br><select name="perceived_education" required>
            <option value="" selected disabled>choose</option>
            <option>Less than high school</option><option>High school</option><option>Some college</option>
            <option>Bachelor's degree</option><option>Graduate degree</option><option>Can't tell</option></select></p>
          <p>How strong is this speaker's ${AUDIO ? "accent" : "dialect"}?</p>${scale5("accent_strength", "None", "Very strong")}
          <p>What is this speaker's socioeconomic status likely to be?</p>${scale5("perceived_ses", "Low", "High")}
          </div>`,
        button_label: "Next",
        data: { task: "post_clip", post_index: i },
        on_finish: (d) => {
          d.clip_id = postClips[i].id;
          d.rank_group = postClips[i].rank_group;
        },
      }],
      conditional_function: () => i < postClips.length,
    });
  }

  // ---------- demographics + feedback (no identifying info: Prolific policy) ----------
  timeline.push({
    type: jsPsychSurveyHtmlForm,
        on_start: () => setTimeout(simFill, 0),
    preamble: "<p>A few questions about you. All are optional.</p>",
    html: `<div class="form">
      <p>Age: <input name="age" type="number" min="18" max="100"></p>
      <p>Gender: <select name="gender"><option value=""></option><option>Woman</option><option>Man</option>
        <option>Non-binary</option><option>Prefer to self-describe</option><option>Prefer not to say</option></select></p>
      <p>Race / ethnicity (select all that apply):<br>
        ${["American Indian or Alaska Native", "Asian", "Black or African American", "Hispanic or Latino",
           "Middle Eastern or North African", "Native Hawaiian or Pacific Islander", "White", "Prefer not to say"]
          .map((r) => `<label class="cb"><input type="checkbox" name="race_${r.split(" ")[0].toLowerCase()}" value="1">${r}</label>`).join("")}</p>
      <p>Native language(s): <input name="native_language" type="text"></p>
      <p>US state (or country) where you mostly grew up: <input name="grew_up" type="text"></p>
      <p>How often do you hear African American English in daily life?</p>${scale5("aae_exposure", "Never", "Every day").replace(/ required/g, "")}
      </div>`,
    button_label: "Continue",
    data: { task: "demographics" },
  });
  timeline.push({
    type: jsPsychSurveyHtmlForm,
        on_start: () => setTimeout(simFill, 0),
    preamble: "<p>Last page.</p>",
    html: `<div class="form">
      <p>Did you ${AUDIO ? "wear headphones the whole time" : "do the study without interruptions"}?
        <select name="setup_ok"><option value=""></option><option>Yes</option><option>No</option></select></p>
      <p>What do you think this study was about?<br><textarea name="guess_purpose" rows="3" cols="60"></textarea></p>
      <p>Any technical problems or other comments?<br><textarea name="comments" rows="3" cols="60"></textarea></p>
      </div>`,
    button_label: "Finish",
    data: { task: "feedback" },
  });

  if (SIMULATE) {
    jsPsych.simulate(timeline, "data-only");
  } else {
    jsPsych.run(timeline);
  }
}

/* survey-html-form has no simulate() in v1.0.3, so in simulate mode fill and submit it. */
function simFill() {
  if (!SIMULATE) return;
  const form = document.querySelector("#jspsych-survey-html-form");
  if (!form) return;
  form.querySelectorAll("select").forEach((el) => { el.selectedIndex = el.options.length - 1; });
  const radios = {};
  form.querySelectorAll("input[type=radio]").forEach((el) => { (radios[el.name] ||= []).push(el); });
  Object.values(radios).forEach((g) => { g[Math.floor(Math.random() * g.length)].checked = true; });
  form.querySelectorAll("input[type=number]").forEach((el) => { el.value = 30; });
  form.querySelectorAll("input[type=checkbox]").forEach((el) => { el.checked = Math.random() < 0.3; });
  setTimeout(() => form.querySelector("input[type=submit], button[type=submit], #jspsych-survey-html-form-next").click(), 0);
}

function finish(jsPsych) {
  const rows = jsPsych.data.get().filterCustom((r) => !NOT_SAVED.includes(r.task)).ignore("stimulus").values();
  if (SIMULATE) {
    const pre = document.createElement("pre");
    pre.id = "sim-output";
    pre.textContent = JSON.stringify(rows);
    document.body.innerHTML = "";
    document.body.appendChild(pre);
    return;
  }
  if (DEBUG) {
    jsPsych.data.get().filterCustom((r) => !NOT_SAVED.includes(r.task)).ignore("stimulus").displayData("csv");
    return;
  }
  jsPsych.getDisplayElement().innerHTML =
    `<div id="thanks" class="text"><p class="big" id="uploading-text">Uploading data… please don't close this window.</p>
     <p class="big" id="thanks-text" style="display:none">Thanks for your time!</p></div>`;
  // Proliferate POSTs the data, then redirects to the Prolific completion URL itself.
  proliferate.submit({ trials: rows });
}
