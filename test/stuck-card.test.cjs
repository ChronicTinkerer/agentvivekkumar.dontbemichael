'use strict';
/**
 * The stuck card (eng review 2026-12-16): the owner reads what a stuck member
 * was trying to do and that it is the app's fault (D1), "Try <name> again"
 * really restarts them through Michael (D2), and a member still stuck after
 * the app's restart is an automatic failure report (D3).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const electron = require.resolve('electron');
require.cache[electron] = {
  id: electron, filename: electron, loaded: true,
  exports: { Notification: class { show() {} static isSupported() { return false; } } }
};

const { HiveManager } = loadTs('src/main/hive.ts');
const { HookServer } = loadTs('src/main/hooks.ts');
const { stuckCause, STUCK_TOOLS } = loadTs('src/shared/stuckCause.ts');
const S = loadTs('src/shared/failureReport.ts');
const read = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');

async function office(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'md-stuck-card-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const hive = new HiveManager(() => home);
  await hive.ensureAgent({ id: 'god', name: 'Michael', provider: 'claude', cwd: home, isGod: true });
  await hive.ensureAgent({ id: 'pam', name: 'Pam', provider: 'claude', cwd: home });
  const server = new HookServer(hive, () => null, () => ({ notifications: false }), undefined, undefined);
  let clock = 1_000_000;
  server.now = () => clock;
  const restarts = [];
  let window = true;
  server.restartStuck = (id) => { restarts.push(id); return window; };
  const reports = [];
  server.onStuckReport = (id, facts) => reports.push({ id, ...facts });
  const changes = [];
  server.onStuckChange = (id) => changes.push(id);
  return {
    home, hive, server, restarts, reports, changes,
    tick: (ms) => { clock += ms; },
    noWindow: () => { window = false; },
    stuckAsks: () => hive.inbox('god').filter((m) => /^Pam is stuck$/.test(m.subject))
  };
}
const prompt = { agent_id: 'pam', session_id: 's', hook_event_name: 'Notification', notification_type: 'permission_prompt', message: 'Claude needs your permission to use Bash' };

/** Pam stops, the app restarts her, and she stops again: Michael heard she is stuck. */
async function stuckPam(o) {
  await o.server.handle(prompt);
  await o.server.handle({ agent_id: 'pam', session_id: 's2', hook_event_name: 'SessionStart', source: 'resume' });
  o.tick(10 * 60_000);
  await o.server.handle(prompt);
  assert.equal(o.server.isStuck('pam'), true);
}

test('a stopped request becomes plain words from a fixed list, never the session text', () => {
  // Value: protects=D1, the owner reads what the member was trying to do; fails_when=a tool maps to the wrong words, an unknown one leaks its name, or the report list drifts from this one; why_new=eng review 2026-12-16; seam=none
  const words = (message, type = 'permission_prompt') => stuckCause({ notification_type: type, message });
  assert.deepEqual(words('Claude needs your permission to use Bash'), { tool: 'bash', words: 'run a command on this computer' });
  assert.equal(words('Claude needs your permission to use Bash.').tool, 'bash');
  assert.equal(words('Claude needs your permission to use Write').words, 'save a file');
  assert.equal(words('Claude needs your permission to use Edit').tool, 'file-write');
  assert.equal(words('Claude needs your permission to use Read').words, 'read a file');
  assert.equal(words('Claude needs your permission to use WebFetch').words, 'look something up on the web');
  assert.equal(words('Claude needs your permission to use mcp__github__create_pull_request').words, 'use a connected service');
  assert.equal(words('Sign in to continue', 'elicitation_dialog').words, 'answer a question from a connected service, such as a sign in');
  assert.equal(stuckCause({ notificationType: 'elicitation_dialog' }).tool, 'question');
  const other = words('Claude needs your permission to use SecretTool');
  assert.deepEqual(other, { tool: 'other', words: 'do something the app does not let it do on its own' });
  assert.equal(stuckCause(null).tool, 'other');
  assert.equal(words('').tool, 'other');
  assert.deepEqual([...STUCK_TOOLS], [...S.STUCK_REPORT_TOOLS], 'the report schema lists the same tools');
});

test("Michael's ask names the cause, says it is the app's fault, and offers only options that do something", async (t) => {
  // Value: protects=D1 and D2, the owner can act on the card; fails_when=the note hides the cause again, asks the owner to look into it, offers anything but Try again and Leave for now, or drops the 2026-10-15 rule; why_new=owner 2026-12-16 (Nick's card); seam=HookServer.relayStuckToMichael
  const o = await office(t);
  await stuckPam(o);
  const [ask] = o.stuckAsks();
  assert.ok(ask);
  assert.match(ask.body, /Pam was trying to run a command on this computer\./);
  assert.match(ask.body, /Say in plain words that Pam stopped while trying to run a command on this computer, that the app could not get Pam going again, and that this is a fault in the app, not something the owner did or has to fix\./);
  assert.match(ask.body, /Give exactly two options, "Try Pam again" and "Leave Pam for now", and never one that asks the owner to look into it or fix it\./);
  assert.match(ask.body, /When the owner picks "Try Pam again", write a message to "restart" with "restart": "pam"/);
  assert.match(ask.body, /never mention terminals, prompts, sessions or a 1:1 chat/);
  assert.doesNotMatch(ask.body, /until it is looked into/);
  assert.doesNotMatch(ask.body, /[–—]| - /);
});

test('Try again restarts a stuck member once, and the same stop coming back is raised again', async (t) => {
  // Value: protects=D2, the owner's Try again changes something; fails_when=the request is ignored, restarts a member who is not stuck, leaves them marked stuck, or the repeat guard swallows the second stop; why_new=eng review 2026-12-16 (dedupe at hooks.ts relayStuckToMichael); seam=HookServer.restartRequested
  const o = await office(t);
  assert.match(o.server.restartRequested('pam'), /^Pam is not stuck now, so the app did not restart them\./);
  assert.deepEqual(o.restarts, []);
  await stuckPam(o);
  assert.deepEqual(o.restarts, ['pam']);
  o.changes.length = 0;
  assert.match(o.server.restartRequested('pam'), /^The app restarted Pam\./);
  assert.deepEqual(o.restarts, ['pam', 'pam']);
  assert.equal(o.server.isStuck('pam'), false, 'messages reach her and closing time waits on her again');
  assert.deepEqual(o.changes, ['pam']);
  assert.match(o.hive.inbox('pam').at(-1).body, /restart|carry on/i, 'woken to carry on');
  // A second request for the same raise does nothing.
  assert.match(o.server.restartRequested('pam'), /is not stuck now/);
  assert.equal(o.restarts.length, 2);
  // The same stop, two minutes later, well inside the relay's 10 minute guard.
  await o.server.handle({ agent_id: 'pam', session_id: 's3', hook_event_name: 'SessionStart', source: 'resume' });
  o.tick(2 * 60_000);
  await o.server.handle(prompt);
  assert.equal(o.stuckAsks().length, 2, 'Michael hears she is stuck once more');
  assert.match(o.stuckAsks()[1].body, /restarting Pam did not clear it/);
  assert.equal(o.server.isStuck('pam'), true);
  assert.equal(o.restarts.length, 2, 'no restart of its own');
});

test('with no window, Try again tells Michael it could not restart and the member stays stuck', async (t) => {
  // Value: protects=D2, Try again never goes silent; fails_when=a failed restart is reported as done or clears the stuck state; why_new=eng review 2026-12-16 (restartStuck false with no window); seam=HookServer.restartRequested
  const o = await office(t);
  await stuckPam(o);
  o.noWindow();
  assert.match(o.server.restartRequested('pam'), /^The app could not restart Pam: its window is not open\. Pam is still stuck/);
  assert.equal(o.server.isStuck('pam'), true);
  assert.match(o.server.restartRequested('god'), /for a team member/);
});

test('a member still stuck after the restart is reported once, with fixed fields only', async (t) => {
  // Value: protects=D3, the app's fault reaches the people who fix it and nothing private leaves; fails_when=no report, one per prompt or per retry, Michael reported, or a detail the schema refuses; why_new=eng review 2026-12-16; seam=HookServer.onStuckReport
  const o = await office(t);
  await stuckPam(o);
  assert.deepEqual(o.reports, [{ id: 'pam', tool: 'bash', restarted: true }]);
  o.tick(60 * 60_000);
  await o.server.handle(prompt);
  o.server.restartRequested('pam');
  await o.server.handle({ agent_id: 'pam', session_id: 's3', hook_event_name: 'SessionStart', source: 'resume' });
  o.tick(2 * 60_000);
  await o.server.handle(prompt);
  assert.equal(o.reports.length, 1, 'one report while the episode and its retries last');

  // No window at all: reported as such.
  const n = await office(t);
  n.noWindow();
  await n.server.handle(prompt);
  assert.deepEqual(n.reports, [{ id: 'pam', tool: 'bash', restarted: false }]);

  const good = { kind: 'agent-stuck', detail: 'bash:restarted', errorName: 'Error', frames: [], fingerprint: '0123456789ab', appVersion: '0.6.4', os: 'darwin', osVersion: '15.1.0', arch: 'arm64', engine: 'claude', engineVersion: '2.1.309', count: 1 };
  assert.equal(S.validateReport(good), null);
  assert.equal(S.validateReport({ ...good, detail: 'question:no-window' }), null);
  assert.equal(S.validateReport({ ...good, detail: 'Claude needs your permission:restarted' }), 'detail');
  assert.equal(S.KIND_CLASS['agent-stuck'], 'repo');
  assert.match(read('src/main/index.ts'), /hookServer\.onStuckReport = \(agentId, facts\) =>\n  failures\.reportFailure\('agent-stuck', undefined, \{ agentId, detail: `\$\{facts\.tool\}:\$\{facts\.restarted \? 'restarted' : 'no-window'\}` \}\);/);
});

test('the hive hands Michael\'s restart request to the app, answers him, and refuses anyone else', async (t) => {
  // Value: protects=D2's route; fails_when=the request is mailed, a member can restart a teammate, an unknown id reaches the app, or a plain reply bounces; why_new=eng review 2026-12-16; seam=HiveManager.onRestartRequest
  const o = await office(t);
  const outbox = (id) => path.join(o.home, 'hive', 'agents', id, 'outbox');
  const drop = (id, msg) => fs.writeFileSync(path.join(outbox(id), `m-${Date.now()}-${Math.random()}.json`), JSON.stringify(msg));
  const calls = [];
  o.hive.onRestartRequest((id) => { calls.push(id); return 'The app restarted Pam.'; });
  drop('god', { to: 'restart', act: 'request', subject: 'Try Pam again', body: 'The owner picked Try Pam again.', restart: 'pam' });
  o.hive.routeOnce();
  assert.deepEqual(calls, ['pam']);
  const reply = o.hive.inbox('god').find((m) => m.subject === 'Restart');
  assert.equal(reply.from, 'restart');
  assert.equal(reply.body, 'The app restarted Pam.');
  drop('pam', { to: 'restart', act: 'request', subject: 'r', body: '', restart: 'pam' });
  o.hive.routeOnce();
  assert.deepEqual(calls, ['pam'], 'a member cannot restart anyone');
  assert.match(o.hive.inbox('pam').at(-1).body, /Only Michael can ask the app to restart a team member/);
  drop('god', { to: 'restart', act: 'request', subject: 'r', body: '', restart: 'nobody' });
  o.hive.routeOnce();
  assert.deepEqual(calls, ['pam']);
  assert.match(o.hive.inbox('god').at(-1).body, /must be the id of a team member/);
  const before = o.hive.inbox('god').length;
  drop('god', { to: 'restart', act: 'inform', subject: 'Thanks', body: 'ok' });
  o.hive.routeOnce();
  assert.equal(o.hive.inbox('god').length, before, 'a plain reply is dropped quietly');
  assert.match(read('src/main/index.ts'), /hive\.onRestartRequest\(\(agentId\) => hookServer\.restartRequested\(agentId\)\);/);
});
