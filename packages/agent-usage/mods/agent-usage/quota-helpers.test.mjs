import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { quotaId } from './subscriptions.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const statusline = path.join(here, 'claude-statusline.mjs');
const now = Math.floor(Date.now() / 1000) * 1000;
const five = now / 1000 + 1000;
const week = now / 1000 + 50000;

function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'quota-helpers-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const cache = path.join(home, '.claude', 'statusline', '.usage-cache.json');
  const dir = path.join(home, '.local', 'state', 'herdr-usage', 'quotas');
  function run(args, input = '', { account = '', status = 0 } = {}) {
    const r = spawnSync(process.execPath, args, { cwd: home, encoding: 'utf8', input,
      env: { ...process.env, HOME: home, USERPROFILE: home, PI_HERDR_ACCOUNT: account } });
    assert.equal(r.status, status, r.error?.message || r.stderr);
    assert.equal(r.stderr, '');
    return r.stdout;
  }
  function pi(events, account) {
    // Load only the single file a person copies into Pi. Simulate Pi's two events.
    fs.copyFileSync(path.join(here, 'pi-quotas.js'), path.join(home, 'pi-quotas.mjs'));
    const stdout = run(['--input-type=module', '-e', `
      import extension from './pi-quotas.mjs';
      import { readFileSync } from 'node:fs';
      Date.now = () => ${now};
      const callbacks = {};
      extension({ on: (name, callback) => callbacks[name] = callback });
      for (const event of JSON.parse(readFileSync(0))) {
        const { provider, ...http } = event;
        if (event.data) callbacks.provider_stream_event?.(event);
        else callbacks.after_provider_response?.({ status: 200, ...http }, { model: { provider } });
      }
    `], JSON.stringify(events), { account });
    assert.equal(stdout, '');
  }
  return { home, cache, dir, run, pi };
}

const input = JSON.stringify({ rate_limits: {
  five_hour: { used_percentage: 0, resets_at: five },
  seven_day: { used_percentage: 20.6, resets_at: week },
}, session_id: 'not-for-the-cache' });

test('Claude helper writes just the fields the existing limits poll reads, including 0%', t => {
  const { home, cache, run } = fixture(t);
  assert.equal(run([statusline], input), 'week 21%\n');
  const saved = fs.readFileSync(cache, 'utf8');
  const { week: w, fiveHourWindow: h, ...fields } = JSON.parse(saved);
  assert.deepEqual(fields, { fiveHour: 0, fiveHourResets: five * 1000, sevenDay: 21, sevenDayResets: week * 1000 });
  assert.deepEqual([w.resets, w.peak, h.resets, h.peak], [week * 1000, 21, five * 1000, 0]);
  assert.ok(!saved.includes('not-for-the-cache'), 'the session id is kept only as a hash');
  for (const bad of ['{', '{}', '{"rate_limits":{"seven_day":{"used_percentage":null,"resets_at":42}}}']) {
    assert.equal(run([statusline], bad), '');
    assert.equal(fs.readFileSync(cache, 'utf8'), saved);
  }
  const doc = JSON.parse(run([path.join(here, 'collect.mjs'), '--limits', '--no-state', '--home', home]));
  assert.deepEqual(doc.limits.claude.fiveHour, { pct: 0, resets: five * 1000 });
  assert.equal(doc.limits.claude.week.pct, 21);
  assert.equal(doc.limits.claude.week.resets, week * 1000);
  assert.deepEqual(fs.readdirSync(path.dirname(cache)), ['.usage-cache.json']);
});

// The statusline's input of one session's last reply: { session, week, fiveHour } as percentages,
// and the session's API time so far (cost.total_api_duration_ms), when given.
const said = (session, weekPct, fivePct, api) => JSON.stringify({ session_id: session, ...(api === undefined ? {} : { cost: { total_api_duration_ms: api } }), rate_limits: {
  ...(fivePct === undefined ? {} : { five_hour: { used_percentage: fivePct, resets_at: five } }),
  ...(weekPct === undefined ? {} : { seven_day: { used_percentage: weekPct, resets_at: week } }),
} });

test('Claude helper: an idle session\'s older reading puts nothing back, in either window', t => {
  const { home, cache, run } = fixture(t);
  run([statusline], said('a', 57, 20));
  run([statusline], said('b', 59, 24)); // b replied last
  const read = () => JSON.parse(fs.readFileSync(cache, 'utf8'));
  assert.deepEqual([read().sevenDay, read().fiveHour], [59, 24]);
  // a redraws with its own last reply's reading: nothing moved, the file isn't written.
  const before = fs.readFileSync(cache, 'utf8');
  run([statusline], said('a', 57, 20));
  assert.equal(fs.readFileSync(cache, 'utf8'), before);
  // A session the helper hasn't seen, with an older reading, only joins `seen`.
  run([statusline], said('c', 40, 9));
  assert.deepEqual([read().sevenDay, read().fiveHour], [59, 24]);
  // A reading a few points under the peak from a session that moved is noise, not a reset.
  run([statusline], said('a', 58, 22));
  assert.deepEqual([read().sevenDay, read().fiveHour], [59, 24]);
  const doc = JSON.parse(run([path.join(here, 'collect.mjs'), '--limits', '--no-state', '--home', home]));
  assert.deepEqual([doc.limits.claude.week.pct, doc.limits.claude.fiveHour.pct], [59, 24]);
});

test('Claude helper: a reset inside the window is believed at once, and idle sessions don\'t undo it', t => {
  const { home, cache, run } = fixture(t);
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'quota-helpers-state-'));
  t.after(() => fs.rmSync(state, { recursive: true, force: true }));
  const poll = () => JSON.parse(run([path.join(here, 'collect.mjs'), '--limits', '--state', state, '--home', home])).limits.claude;
  run([statusline], said('a', 96, 80));
  run([statusline], said('b', 90, 70));
  assert.deepEqual([poll().week.pct, poll().fiveHour.pct], [96, 80]);
  // The limit is reset with the window's reset time unchanged: a's next reply reads 69.
  run([statusline], said('a', 69, 10));
  const c = JSON.parse(fs.readFileSync(cache, 'utf8'));
  assert.deepEqual([c.sevenDay, c.week.peak, c.fiveHour], [69, 69, 10]);
  assert.equal(c.week.samples.length, 1); // they start again at the reset
  const r = poll();
  assert.deepEqual([r.week.pct, r.week.restarts.length, r.fiveHour.pct], [69, 1, 10]);
  // b, idle since before the reset, redraws with 90: still 69.
  run([statusline], said('b', 90, 70));
  assert.deepEqual([poll().week.pct, poll().fiveHour.pct], [69, 10]);
  // b replies after the reset: its reading moved, and a rise from there counts.
  run([statusline], said('b', 71, 12));
  assert.deepEqual([poll().week.pct, poll().fiveHour.pct], [71, 12]);
});

test('Claude helper: a new session\'s reset is believed at its next reply, the same reading included', t => {
  const { home, cache, run } = fixture(t);
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'quota-helpers-state-'));
  t.after(() => fs.rmSync(state, { recursive: true, force: true }));
  const poll = () => JSON.parse(run([path.join(here, 'collect.mjs'), '--limits', '--state', state, '--home', home])).limits.claude;
  const read = () => JSON.parse(fs.readFileSync(cache, 'utf8'));
  run([statusline], said('a', 96, 80, 5000)); // a, then closed
  // After a reset inside the window, b is opened: its first reading may as well be an idle one's.
  run([statusline], said('b', 69, 10, 1000));
  assert.deepEqual([read().sevenDay, read().fiveHour], [96, 80]);
  // b redrawing, with no API call since: nothing new, the file isn't written.
  const before = fs.readFileSync(cache, 'utf8');
  run([statusline], said('b', 69, 10, 1000));
  assert.equal(fs.readFileSync(cache, 'utf8'), before);
  // b's next reply reads the same percentages, but its API time grew: a fresh reading, the reset.
  run([statusline], said('b', 69, 10, 1800));
  assert.deepEqual([read().sevenDay, read().fiveHour], [69, 10]);
  assert.deepEqual([poll().week.pct, poll().fiveHour.pct], [69, 10]);
  // a's session, idle at 96 with its API time unchanged, puts nothing back.
  run([statusline], said('a', 96, 80, 5000));
  assert.deepEqual([read().sevenDay, read().fiveHour], [69, 10]);
});

test('Claude helper: a redraw that only brings a session\'s API time leaves the peak', t => {
  const { cache, run } = fixture(t);
  const read = () => JSON.parse(fs.readFileSync(cache, 'utf8'));
  run([statusline], said('x', 96, 80)); // x's entry without an API time
  run([statusline], said('y', 96, 80, 500));
  run([statusline], said('a', 96, 80, 10));
  run([statusline], said('a', 69, 10, 20)); // the reset
  assert.deepEqual([read().sevenDay, read().fiveHour], [69, 10]);
  // x redraws with its API time for the first time: recorded, nothing put back.
  run([statusline], said('x', 96, 80, 5));
  assert.deepEqual([read().sevenDay, read().fiveHour], [69, 10]);
  assert.equal(read().week.seen[Object.keys(read().week.seen).find((k) => read().week.seen[k][2] === 5)][0], 96);
  // y restarted with a smaller API time: recorded, nothing put back.
  run([statusline], said('y', 96, 80, 100));
  assert.deepEqual([read().sevenDay, read().fiveHour], [69, 10]);
  // From there a reply of x's (its API time grew) counts as usual.
  run([statusline], said('x', 70, 12, 9));
  assert.deepEqual([read().sevenDay, read().fiveHour], [70, 12]);
});

test('Claude helper: upgrading from the cache an older helper wrote keeps its readings, and no reset', t => {
  const { home, cache, run } = fixture(t);
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'quota-helpers-state-'));
  t.after(() => fs.rmSync(state, { recursive: true, force: true }));
  const poll = () => JSON.parse(run([path.join(here, 'collect.mjs'), '--limits', '--state', state, '--home', home])).limits.claude;
  // The helper before the upgrade wrote the four fields alone.
  fs.mkdirSync(path.dirname(cache), { recursive: true });
  fs.writeFileSync(cache, JSON.stringify({ fiveHour: 24, fiveHourResets: five * 1000, sevenDay: 50, sevenDayResets: week * 1000 }));
  assert.deepEqual([poll().week.pct, poll().fiveHour.pct], [50, 24]);
  // After the upgrade, an idle session redraws an older weekly reading, without a five-hour one.
  run([statusline], said('idle', 40));
  let r = poll();
  assert.deepEqual([r.week.pct, r.week.restarts.length, r.fiveHour?.pct], [50, 0, 24]);
  // The active session replies with the same readings as before: still no reset.
  run([statusline], said('active', 50, 24));
  r = poll();
  assert.deepEqual([r.week.pct, r.week.restarts.length, r.fiveHour.pct], [50, 0, 24]);
  // The active session's next reply after a real reset still shows it at once.
  run([statusline], said('active', 30, 5));
  r = poll();
  assert.deepEqual([r.week.pct, r.week.restarts.length, r.fiveHour.pct], [30, 1, 5]);
});

test('Claude helper: an older cache\'s weekly history counts its samples too, as the readers do', t => {
  const { home, cache, run } = fixture(t);
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'quota-helpers-state-'));
  t.after(() => fs.rmSync(state, { recursive: true, force: true }));
  const poll = () => JSON.parse(run([path.join(here, 'collect.mjs'), '--limits', '--state', state, '--home', home])).limits.claude;
  // A script's cache with a `week` history but no `seen`: read as 63, the highest of the three.
  fs.mkdirSync(path.dirname(cache), { recursive: true });
  fs.writeFileSync(cache, JSON.stringify({ sevenDay: 50, sevenDayResets: week * 1000, week: { resets: week * 1000, peak: 52, samples: [[now - 60_000, 63]] } }));
  assert.equal(poll().week.pct, 63);
  // A reply with a five-hour reading alone keeps the week at 63.
  run([statusline], said('a', undefined, 12));
  const c = JSON.parse(fs.readFileSync(cache, 'utf8'));
  assert.deepEqual([c.sevenDay, c.week.peak, c.fiveHour], [63, 63, 12]);
  const r = poll();
  assert.deepEqual([r.week.pct, r.week.restarts.length, r.fiveHour.pct], [63, 0, 12]);
});

test('Claude helper: a lower reading with API time gone back is no reset, but one without API time is', t => {
  const { home, cache, run } = fixture(t);
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'quota-helpers-state-'));
  t.after(() => fs.rmSync(state, { recursive: true, force: true }));
  const poll = () => JSON.parse(run([path.join(here, 'collect.mjs'), '--limits', '--state', state, '--home', home])).limits.claude;
  // One session, the reset times unchanged.
  run([statusline], said('a', 40, 20, 1000));
  assert.deepEqual([poll().week.pct, poll().fiveHour.pct], [40, 20]);
  run([statusline], said('a', 50, 30, 5000));
  assert.deepEqual([poll().week.pct, poll().fiveHour.pct], [50, 30]);
  // The older reading again, its API time back at 1000: not fresh, so no reset.
  run([statusline], said('a', 40, 20, 1000));
  let r = poll();
  assert.deepEqual([r.week.pct, r.week.restarts.length, r.fiveHour.pct], [50, 0, 30]);
  // A reply after it (API time grew) reading as low is the reset.
  run([statusline], said('a', 40, 20, 6000));
  r = poll();
  assert.deepEqual([r.week.pct, r.week.restarts.length, r.fiveHour.pct], [40, 1, 20]);

  // Without API time, the reading moving is what counts: 50, then 40, is a reset.
  fs.rmSync(cache);
  fs.rmSync(state, { recursive: true, force: true });
  fs.mkdirSync(state);
  run([statusline], said('b', 50, 30));
  assert.deepEqual([poll().week.pct, poll().fiveHour.pct], [50, 30]);
  run([statusline], said('b', 40, 20));
  r = poll();
  assert.deepEqual([r.week.pct, r.week.restarts.length, r.fiveHour.pct], [40, 1, 20]);
});

test('Claude helper keeps a window the reading leaves out, until it resets', t => {
  const { cache, run } = fixture(t);
  run([statusline], said('a', 30, 15));
  run([statusline], said('a', 31)); // no five_hour in this reply
  const c = JSON.parse(fs.readFileSync(cache, 'utf8'));
  assert.deepEqual([c.sevenDay, c.fiveHour, c.fiveHourResets], [31, 15, five * 1000]);
  // A five-hour window already past is dropped.
  fs.writeFileSync(cache, JSON.stringify({ ...c, fiveHourResets: now - 1000, fiveHourWindow: { ...c.fiveHourWindow, resets: now - 1000 } }));
  run([statusline], said('a', 32));
  const d = JSON.parse(fs.readFileSync(cache, 'utf8'));
  assert.deepEqual([d.sevenDay, 'fiveHour' in d, 'fiveHourWindow' in d], [32, false, false]);
});

test('a custom statusline keeps its display and stdin while the helper supplies the quota cache', t => {
  const { home, cache, run } = fixture(t);
  const old = path.join(home, 'my current display.mjs');
  fs.writeFileSync(old, `import fs from 'node:fs';
    const payload = JSON.parse(fs.readFileSync(0, 'utf8'));
    process.stdout.write("display " + payload.session_id);`);
  const args = [statusline, '--', process.execPath, old];
  assert.equal(run(args, input), 'display not-for-the-cache');
  const first = fs.readFileSync(cache, 'utf8');
  assert.equal(JSON.parse(first).sevenDayResets, week * 1000);
  assert.equal(run(args, '{"session_id":"later"}'), 'display later');
  assert.equal(fs.readFileSync(cache, 'utf8'), first);
  assert.equal(fs.existsSync(path.join(home, '.claude', 'settings.json')), false);
});

test('Claude helper forwards the original input, arguments, status and display even if caching fails', t => {
  const { home, run } = fixture(t);
  fs.writeFileSync(path.join(home, '.claude'), 'block writes');
  const old = path.join(home, 'previous statusline.mjs');
  fs.writeFileSync(old, `import fs from 'node:fs';
    process.stdout.write(process.argv[2] + fs.readFileSync(0));
    process.exitCode = 7;`);
  const arg = 'two words & literal ';
  assert.equal(run([statusline, '--', process.execPath, old, arg], input, { status: 7 }), arg + input);
});

const anthropic = {
  'anthropic-ratelimit-unified-5h-utilization': '0.345',
  'anthropic-ratelimit-unified-5h-reset': String(five),
  'anthropic-ratelimit-unified-7d-utilization': '0',
  'anthropic-ratelimit-unified-7d-reset': String(week),
  'unrelated': 'not-for-the-cache',
};
const codex = {
  'x-codex-primary-used-percent': '67.1', 'x-codex-primary-window-minutes': '10080', 'x-codex-primary-reset-at': String(week),
  'x-codex-secondary-used-percent': '100', 'x-codex-secondary-window-minutes': '300', 'x-codex-secondary-reset-at': String(five),
};
const stream = { type: 'codex.rate_limits', rate_limits: { primary: { window_minutes: 300, used_percent: 5, reset_at: five } } };

test('Pi translates Claude fractions and Codex percentages, preserving a separate profile and WebSocket events', t => {
  const { dir, pi, home, run } = fixture(t);
  pi([{ provider: 'anthropic', headers: anthropic }, { provider: 'openai-codex', headers: codex }]);
  pi([{ provider: 'openai-codex', data: stream }], 'other-1');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['pi-claude.json', 'pi-codex-other-1.json', 'pi-codex.json']);
  const read = name => JSON.parse(fs.readFileSync(path.join(dir, name)));
  const base = { v: 1, source: 'pi', at: now };
  assert.deepEqual(read('pi-claude.json'), { ...base, provider: 'claude',
    fiveHour: { pct: 34.5, resets: five * 1000 }, week: { pct: 0, resets: week * 1000 } });
  assert.deepEqual(read('pi-codex.json'), { ...base, provider: 'codex',
    fiveHour: { pct: 100, resets: five * 1000 }, week: { pct: 67.1, resets: week * 1000 } });
  assert.deepEqual(read('pi-codex-other-1.json'), { ...base, provider: 'codex', account: 'other-1',
    fiveHour: { pct: 5, resets: five * 1000 } });
  const doc = JSON.parse(run([path.join(here, 'collect.mjs'), '--limits', '--no-state', '--home', home]));
  assert.equal(doc.quotas.length, 3);
  assert.equal(doc.quotas.find(q => q.provider === 'claude').week.pct, 0);
  assert.equal(doc.quotas.find(q => q.account === 'other-1').fiveHour.pct, 5);
});

test('Pi openai accepts both Codex hooks and does not overwrite a reading on an ordinary reply', t => {
  const { dir, pi } = fixture(t);
  const read = () => JSON.parse(fs.readFileSync(path.join(dir, 'pi-codex.json')));
  pi([{ provider: 'openai', headers: codex }]);
  assert.equal(read().week.pct, 67.1);
  pi([{ provider: 'openai', data: stream }]);
  const prior = read();
  assert.equal(prior.fiveHour.pct, 5);
  pi([{ provider: 'openai', headers: { 'x-codex-turn-state': 'ignored' } },
    { provider: 'openai', headers: codex, status: 401 }]);
  assert.deepEqual(read(), prior);
});

test('Pi keeps direct and bridge Claude logins separate within the same profile', t => {
  const { dir, pi, home, run } = fixture(t);
  const direct = { provider: 'anthropic', headers: { ...anthropic, 'anthropic-ratelimit-unified-7d-utilization': '0.70' } };
  const bridge = { provider: 'claude-bridge', headers: { ...anthropic, 'anthropic-ratelimit-unified-7d-utilization': '0.10' } };
  pi([direct, bridge]);
  pi([bridge, direct], 'work');
  assert.deepEqual(fs.readdirSync(dir).sort(), [
    'pi-bridge-claude-work.json', 'pi-bridge-claude.json', 'pi-claude-work.json', 'pi-claude.json',
  ]);
  const poll = () => JSON.parse(run([path.join(here, 'collect.mjs'), '--limits', '--home', home])).quotas;
  assert.deepEqual(Object.fromEntries(poll().map(q => [quotaId(q), q.week.pct])), {
    'q:claude:pi:': 70, 'q:claude:pi-bridge:': 10, 'q:claude:pi:work': 70, 'q:claude:pi-bridge:work': 10,
  });
  const { quotaHistory } = JSON.parse(fs.readFileSync(path.join(dir, '..', 'limits.json')));
  assert.deepEqual(quotaHistory['pi:claude:work'].weeks[week * 1000], [[now, 70]]);
  assert.deepEqual(quotaHistory['pi-bridge:claude:work'].weeks[week * 1000], [[now, 10]]);
});

test('Pi ignores model limits, API-only and failed responses, malformed windows, and invalid profile labels', t => {
  const { dir, pi } = fixture(t);
  pi([
    { provider: 'openai-codex', data: { ...stream, metered_limit_name: 'codex_bengalfox' } },
    { provider: 'openai-codex', headers: { ...codex, 'x-codex-limit-name': 'Spark' } },
    { provider: 'openai', headers: { 'x-codex-turn-state': 'ignored' } },
    { provider: 'openai', data: { ...stream, limit_name: 'spark' } },
    { provider: 'anthropic', status: 429, headers: anthropic },
    { provider: 'anthropic', headers: { 'anthropic-ratelimit-requests-limit': '20' } },
    { provider: 'anthropic', headers: { ...anthropic, 'anthropic-ratelimit-unified-5h-utilization': '',
      'anthropic-ratelimit-unified-7d-reset': '1' } },
  ]);
  pi([{ provider: 'anthropic', headers: anthropic }], '../invalid');
  assert.equal(fs.existsSync(dir), false);
});
