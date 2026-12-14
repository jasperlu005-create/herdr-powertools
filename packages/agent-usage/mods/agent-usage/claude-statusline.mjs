// Optional Claude Code statusLine command. Append -- PROGRAM [ARGS ...] to keep
// using an existing statusline that doesn't already write Agent Usage's cache.
// The command is launched directly. On Windows pass an executable (e.g.
// node and a script path) rather than a .cmd or .bat shell launcher.
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

// Every Claude Code session runs this with the reading of its own last reply, idle ones too
// (a resize redraws them all), so the last writer alone can put an older, lower reading back.
// Each window therefore keeps each session's last reading (`seen`, by a hash of the session id:
// [its reading, when it moved there]) and a `peak` that only rises, but at a reset of the limit
// inside the window (the reset time stays): a session it knows whose own reading moves
// RESET_POINTS or more under the peak. An idle session's reading doesn't move, and one it hasn't
// seen yet can only raise the peak. The top-level fields are the peak, so `fiveHour` is judged
// as well; the weekly window's `week` is what claudeLimits() in collect.mjs reads as `judged`.
const RESET_POINTS = 5;
const SEEN_MOST = 64; // sessions kept per window, the most recently moved
const SAMPLE_MS = 3 * 3600_000; // the peak's recent rises, for the burst line
const WINDOWS = [['sevenDay', 'week'], ['fiveHour', 'fiveHourWindow']];

function step(win, pct, resets, id, now) {
  if (!win || win.resets !== resets) {
    if (win && win.resets > resets) return win; // a session still on the window before
    return { resets, peak: pct, samples: [[now, pct]], seen: id ? { [id]: [pct, now] } : {} };
  }
  const was = id ? win.seen[id] : undefined;
  if (was && was[0] === pct) return win; // no reply since its last reading
  const seen = { ...win.seen };
  if (id) seen[id] = [pct, now];
  const ids = Object.keys(seen);
  if (ids.length > SEEN_MOST) for (const k of ids.sort((a, b) => seen[a][1] - seen[b][1]).slice(0, ids.length - SEEN_MOST)) delete seen[k];
  const reset = was && pct <= win.peak - RESET_POINTS;
  const peak = reset ? pct : Math.max(win.peak, pct);
  const samples = reset ? [[now, pct]]
    : peak > win.peak ? [...win.samples.filter((x) => x[0] >= now - SAMPLE_MS), [now, peak]] : win.samples;
  return { resets, peak, samples, seen };
}

// The cache's window, when it is one this helper wrote and it hasn't reset yet.
function cached(c, key, meta, now) {
  const w = c?.[meta];
  if (!w || typeof w !== 'object' || w.resets !== c[key + 'Resets'] || !Number.isSafeInteger(w.resets) || w.resets <= now) return null;
  if (!Number.isFinite(w.peak) || !w.seen || typeof w.seen !== 'object' || !Array.isArray(w.samples)) return null;
  const seen = {};
  for (const [k, e] of Object.entries(w.seen)) if (Array.isArray(e) && Number.isFinite(e[0]) && Number.isFinite(e[1])) seen[k] = [e[0], e[1]];
  const samples = w.samples.filter((x) => Array.isArray(x) && Number.isFinite(x[0]) && Number.isFinite(x[1]));
  return { resets: w.resets, peak: w.peak, samples, seen };
}

function save(reading, session) {
  const dir = join(homedir(), '.claude', 'statusline');
  const file = join(dir, '.usage-cache.json');
  const temp = `${file}.${randomUUID()}`;
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  try {
    let old = null, text = null;
    try { text = readFileSync(file, 'utf8'); old = JSON.parse(text); } catch {}
    const now = Date.now();
    const id = typeof session === 'string' && session ? createHash('sha256').update(session).digest('hex').slice(0, 16) : null;
    const out = {};
    for (const [key, meta] of WINDOWS) {
      const before = cached(old, key, meta, now);
      const win = key in reading ? step(before, reading[key], reading[key + 'Resets'], id, now) : before;
      if (!win) continue;
      out[key] = win.peak;
      out[key + 'Resets'] = win.resets;
      out[meta] = win;
    }
    const next = JSON.stringify(out);
    if (next === text) return; // nothing new: an idle session's redraw
    writeFileSync(temp, next, { flag: 'wx', mode: 0o600 });
    renameSync(temp, file);
  } catch {
    try { unlinkSync(temp); } catch {}
  }
}

const input = readFileSync(0);
const reading = {};
try {
  const payload = JSON.parse(input);
  const limits = payload?.rate_limits;
  const now = Date.now();
  for (const [key, window, hours] of [['sevenDay', limits?.seven_day, 168], ['fiveHour', limits?.five_hour, 5]]) {
    const pct = window?.used_percentage;
    const reset = window?.resets_at;
    if (!Number.isFinite(pct) || pct < 0 || pct > 100 || !Number.isSafeInteger(reset)) continue;
    if (reset * 1000 <= now || reset * 1000 > now + (hours * 60 + 5) * 60_000) continue;
    reading[key] = Math.round(pct);
    reading[key + 'Resets'] = reset * 1000;
  }
  if (Object.keys(reading).length) save(reading, payload.session_id);
} catch {} // No valid reading or no writable cache. Keep the statusline working.

if (process.argv[2] === '--' && process.argv[3]) {
  const result = spawnSync(process.argv[3], process.argv.slice(4), {
    input, stdio: ['pipe', 'inherit', 'inherit'],
  });
  if (result.error) console.error('Unable to run the configured statusline:', result.error.code);
  process.exitCode = result.status ?? 1;
} else if (reading.sevenDay != null) {
  console.log(`week ${reading.sevenDay}%`);
} else if (reading.fiveHour != null) {
  console.log(`5h ${reading.fiveHour}%`);
}
