/* Pure helpers: no jsPsych in here, so they can be tested on their own (test.html). */

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pairKey(a, b) {
  return [a.clip_id, b.clip_id].sort().join("|");
}

/* One round: pair every clip once, never two clips from the same speaker and
   never a pair in `used`. With an odd count, one clip sits the round out.
   Which clip plays first is random. */
function makeRound(clips, used, maxTries = 2000) {
  for (let t = 0; t < maxTries; t++) {
    const pool = shuffle(clips);
    const pairs = [];
    let ok = true;
    while (pool.length > 1) {
      const a = pool.shift();
      const i = pool.findIndex((b) => b.speaker_id !== a.speaker_id && !used.has(pairKey(a, b)));
      if (i < 0) { ok = false; break; }
      const b = pool.splice(i, 1)[0];
      pairs.push(Math.random() < 0.5 ? [a, b] : [b, a]);
    }
    if (ok) return pairs;
  }
  throw new Error("Could not build a valid round; check speaker counts.");
}

/* Pairs for one block: `rounds` rounds, no pair repeated within the block.
   Order (which clip plays first) is balanced later, over the whole session,
   by balanceOrder(). */
function makeBlockPairs(clips, rounds) {
  const used = new Set();
  let pairs = [];
  for (let r = 0; r < rounds; r++) {
    const round = makeRound(clips, used);
    round.forEach(([a, b]) => used.add(pairKey(a, b)));
    pairs = pairs.concat(round);
  }
  return shuffle(pairs);
}

/* Re-orient pairs (in place, same order) by walking trails through unused
   edges: every time a walk passes through a clip it enters once (second) and
   leaves once (first). When every clip appears an even number of times, each
   clip ends up first exactly as often as second. */
function balanceOrder(realPairs) {
  // A clip seen an odd number of times can't be exactly balanced. Pair the
  // odd ones up with virtual edges so every count is even, orient, then drop
  // the virtual edges: every clip ends up within 1 of balanced.
  const deg = {};
  realPairs.forEach(([a, b]) => { deg[a.clip_id] = (deg[a.clip_id] || 0) + 1; deg[b.clip_id] = (deg[b.clip_id] || 0) + 1; });
  const odd = Object.keys(deg).filter((id) => deg[id] % 2);
  const pairs = realPairs.slice();
  for (let i = 0; i + 1 < odd.length; i += 2) pairs.push([{ clip_id: odd[i] }, { clip_id: odd[i + 1] }]);
  const adj = {};
  pairs.forEach(([a, b], i) => {
    (adj[a.clip_id] ||= []).push(i);
    (adj[b.clip_id] ||= []).push(i);
  });
  const done = new Array(pairs.length).fill(false);
  const out = [];
  for (let start = 0; start < pairs.length; start++) {
    if (done[start]) continue;
    let node = pairs[start][0].clip_id;
    let e = start;
    while (e !== undefined) {
      done[e] = true;
      const [a, b] = pairs[e];
      const [from, to] = a.clip_id === node ? [a, b] : [b, a];
      out[e] = [from, to];
      node = to.clip_id;
      e = adj[node].find((j) => !done[j]);
    }
  }
  return out.slice(0, realPairs.length);
}

/* Insert n catch trials at random positions (not first). */
function addCatches(pairs, n, clips, keys) {
  const out = pairs.map(([a, b]) => ({ first: a, second: b, is_catch: false }));
  for (let k = 0; k < n; k++) {
    const [a, b] = makeRound(clips, new Set())[0];
    const pos = 1 + Math.floor(Math.random() * out.length);
    out.splice(pos, 0, { first: a, second: b, is_catch: true, catch_key: keys[k % keys.length] });
  }
  return out;
}

/* ---- Elo (per participant, per dimension; only used to pick post-task clips.
   Analysis should fit Bradley-Terry / Elo offline on the raw pairs.) ---- */
function eloUpdate(ratings, winner, loser, K) {
  const rw = ratings[winner] ?? 1500;
  const rl = ratings[loser] ?? 1500;
  const ew = 1 / (1 + Math.pow(10, (rl - rw) / 400));
  ratings[winner] = rw + K * (1 - ew);
  ratings[loser] = rl - K * (1 - ew);
}

function rankClips(eloByDim, dimension, clipIds) {
  const score = (id) => {
    if (dimension !== "mean") return eloByDim[dimension]?.[id] ?? 1500;
    const dims = Object.keys(eloByDim);
    return dims.reduce((s, d) => s + (eloByDim[d][id] ?? 1500), 0) / Math.max(dims.length, 1);
  };
  return clipIds.slice().sort((a, b) => score(b) - score(a));
}

if (typeof module !== "undefined") {
  module.exports = { shuffle, pairKey, makeRound, makeBlockPairs, balanceOrder, addCatches, eloUpdate, rankClips };
}
