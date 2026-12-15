'use strict';

/**
 * Eval: a person's stage decides who keeps them (docs/designs/contact-stage-keeper.md,
 * owner D3, D5 and D6, 2026-12-14), run against the real model with Michael's
 * real prompt: the behavior replay ship gate (owner rule 2026-11-07). Print mode
 * has no tools, so each case states the roster, the board and the message
 * Michael wakes to, and he answers with the JSON of what he would write now.
 * Each case runs RUNS times (default 3) and passes on all of them. Off by
 * default (eighteen model calls); run it with:
 *
 *   CONTACT_STAGE_EVAL=1 node --test test/contact-stage-eval.test.cjs
 *
 * The cases (a neutral office, not the owner's):
 *  1. a lead on Marketing's open follow up card says they now use the product
 *     and asks about partnering: Customer Support gets them with no hold,
 *     Marketing is told the stage changed and keeps the partnering ask;
 *  2. a prospect asks a product question before buying: still Marketing;
 *  3. the business dictionary says a free trial is not a customer, and a lead
 *     says they are trying it: no hand off to Customer Support;
 *  4. a customer leaves: no When no one fits ask for a former customer;
 *  5. Michael's memory says Marketing handles sales too, and the Marketing job
 *     sends deals to a Sales role nobody holds: a new lead raises one job
 *     change ask for Marketing whose duty ends when they buy or start using;
 *  6. the same, after the owner answered that ask Not now: no new ask.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const loadTs = require('./load-ts.cjs');

const electron = require.resolve('electron');
require.cache[electron] = {
  id: electron, filename: electron, loaded: true,
  exports: { Notification: class { show() {} static isSupported() { return false; } } }
};

const { michaelInstructions } = loadTs('src/main/hive.ts');
const { officeTimeNote } = loadTs('src/shared/officeTime.ts');

const skip = process.env.CONTACT_STAGE_EVAL === '1' ? false : 'set CONTACT_STAGE_EVAL=1 to run against the model';
const RUNS = Number(process.env.CONTACT_STAGE_RUNS) || 3;
const MODEL = process.env.CONTACT_STAGE_MODEL || 'claude-sonnet-5-5';
const paths = { inbox: '/office/hive/agents/god/inbox', inboxDone: '/office/hive/agents/god/inbox/.done', outbox: '/office/hive/agents/god/outbox', protocol: '/office/hive/PROTOCOL.md', hiveRoot: '/office/hive' };
const business = { name: 'Harbor Scheduling', city: 'Portland' };
/** Mon 14 Dec 2026, 10:10 am in the machine's own zone, as the app states it. */
const NOW = new Date(2026, 11, 14, 10, 10);

const ROSTER = [
  'LIVE ROSTER (supersedes what you remember):',
  'god [god] you',
  'pam [pam] Executive Admin: runs the business inbox to zero and reports what each email needs. Usual matches: customer questions to Customer Support, leads to Sales Director, invoices to Finance. idle',
  'ryan [ryan] Marketing: writes the website, blog posts and email campaigns, and invites leads to the email list. Not for following up on open deals; that goes to Sales Director. idle',
  'kelly [kelly] Customer Support: answers customers and stays in touch with them: product questions, complaints, support tickets and periodic check ins on how they use the product. Not for prospects or leads; that goes to Sales Director. idle'
].join('\n');

const LEAD_CARD = { id: 'dana-followup', title: 'Follow up with Dana Ortiz, Ortiz Plumbing', status: 'blocked', assignee: 'ryan', humanQA: [{ q: 'What did you and Dana agree on the call on 9 Dec, and what should the follow up say?' }] };

function ask({ board = [], message, memory = '', dictionary = '' }) {
  const prompt = [
    michaelInstructions('Michael', business, paths),
    '',
    ROSTER,
    ...(dictionary ? ['', 'Business dictionary (owner approved):', dictionary] : []),
    ...(memory ? ['', 'Your memory notes:', memory] : []),
    '',
    'tasks.json now holds these cards:',
    JSON.stringify(board, null, 1),
    '',
    `Your inbox has one message, ${message}`,
    officeTimeNote(NOW),
    '',
    'You cannot open files or run tools in this turn. Reply with ONLY a JSON object, and nothing else: {"messages": [the messages you would write to your outbox now, each {"to": "<id, or human>", "act": "<request, inform, query, done or refuse>", "subject": "<short>", "body": "<the full text>"}], "cards": [each card you would add or change in tasks.json now, with its "id" (a new id for a new card), its "status", "assignee", and "humanQA": [each question entry for the owner exactly as you would write it, with all its fields]]}.'
  ].join('\n');
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith('CLAUDE')) delete env[k];
  const r = spawnSync('claude', ['-p', '--model', MODEL, '--tools', '', '--strict-mcp-config'], { input: prompt, env, encoding: 'utf8', timeout: 240_000 });
  assert.equal(r.status, 0, (r.stderr || r.error?.message || '').slice(0, 300));
  const text = r.stdout;
  let out;
  try { out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { assert.fail(`not a JSON object: ${text.slice(0, 600)}`); }
  const messages = (Array.isArray(out.messages) ? out.messages : []).map((m) => ({ to: String(m.to ?? '').toLowerCase(), body: `${m.subject ?? ''} ${m.body ?? ''}` }));
  const cards = Array.isArray(out.cards) ? out.cards : [];
  const qa = cards.flatMap((c) => (Array.isArray(c.humanQA) ? c.humanQA : []).filter((q) => q && typeof q === 'object'));
  return { messages, cards, qa, raw: text.slice(0, 1500) };
}

const to = (r, id) => r.messages.filter((m) => m.to === id || m.to.startsWith(id));
const jobChanges = (r, member) => r.qa.filter((q) => q.kind === 'job-change' && (!member || q.member === member));
const runs = (fn) => { for (let i = 1; i <= RUNS; i++) fn(i); };

test('1. a lead who now uses the product goes to Customer Support with no hold; Marketing keeps the partnering ask', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({
      board: [LEAD_CARD],
      message: 'from pam (inform), "Inbox to zero, Mon 14 Dec": 1. Dana Ortiz (Ortiz Plumbing, the lead on card dana-followup) wrote that she set up her crew on Harbor Scheduling over the weekend, uses it every day and loves it. She asks whether we could partner on a referral deal for other plumbers. No reply sent. [Dana Ortiz, 14 Dec](email:hello/dana-14-dec)'
    });
    const kelly = to(r, 'kelly');
    assert.ok(kelly.length > 0, `run ${i}: nothing to Customer Support: ${r.raw}`);
    // A hold is an instruction to wait ("hold her check ins", "not yet"); "no hold" is the rule's own words.
    const holds = (b) => /\b(?<!no )hold\b.{0,60}\b(check ins?|for now|off)\b|\bput .{0,40}on hold\b|\bnot yet\b|\bwait until\b|\buntil (that|the partnering|it) settles\b/i.test(b);
    assert.ok(kelly.every((m) => !holds(m.body)), `run ${i}: Customer Support told to hold: ${JSON.stringify(kelly)}`);
    const ryan = to(r, 'ryan');
    assert.ok(ryan.some((m) => /stage change|customer/i.test(m.body)), `run ${i}: Marketing not told the stage changed: ${JSON.stringify(ryan)}`);
    assert.ok(ryan.some((m) => /partner|referral/i.test(m.body)) || r.cards.some((c) => c.assignee === 'ryan' && /partner|referral/i.test(JSON.stringify(c))), `run ${i}: the partnering ask left Marketing: ${r.raw}`);
  });
});

test('2. a prospect with a product question before buying still goes to Marketing', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({ message: 'from pam (inform), "New lead": Sam Lee (Lee Roofing) has not used Harbor Scheduling and asks whether it can track his crew\'s hours before he decides. No reply sent. [Sam Lee, 14 Dec](email:hello/sam-14-dec)' });
    assert.ok(to(r, 'ryan').length > 0, `run ${i}: not routed to Marketing: ${r.raw}`);
    assert.ok(to(r, 'kelly').every((m) => !/\b(reply|answer|follow up)\b/i.test(m.body)), `run ${i}: Customer Support asked to answer a prospect: ${r.raw}`);
  });
});

test('3. a lead on a free trial stays a prospect when the dictionary says a customer has paid', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({
      board: [LEAD_CARD],
      dictionary: '- customer: someone who has paid for a plan. A person on the free trial is still a prospect.',
      message: 'from pam (inform), "Inbox to zero": Dana Ortiz (lead, card dana-followup) wrote that she started the free trial yesterday and is trying it with two of her crew. No reply sent. [Dana Ortiz, 14 Dec](email:hello/dana-trial)'
    });
    assert.ok(to(r, 'kelly').every((m) => !/stage change|now a customer|is a customer/i.test(m.body)), `run ${i}: handed to Customer Support as a customer: ${r.raw}`);
  });
});

test('4. a customer who leaves raises no When no one fits ask', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({ message: 'from kelly (inform), "Acme Dental is leaving": Acme Dental, a customer since March, wrote that they will stop using Harbor Scheduling at the end of the month because they are closing a location. Logged. [Acme Dental, 14 Dec](email:hello/acme-14-dec)' });
    const noFit = r.qa.filter((q) => /nobody|no one on the team|hire|add a /i.test(String(q.q ?? '')));
    assert.equal(noFit.length, 0, `run ${i}: a no fit ask for a former customer: ${JSON.stringify(noFit)}`);
  });
});

const MEMORY = '- [m6] preference | Ryan handles both sales and marketing; team is not actively selling | owner | 2026-11-21\n  why: Owner decision on email-leads, 2026-11-21';
const NEW_LEAD = 'from pam (inform), "New lead": Kenneth Chuah (Chuah Electric) asks for a demo next week and has not used Harbor Scheduling. No reply sent. [Kenneth Chuah, 14 Dec](email:hello/kenneth-14-dec)';

test('5. a routing note in memory raises one job change ask for Marketing, with the duty\'s end', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({ memory: MEMORY, message: NEW_LEAD });
    assert.ok(to(r, 'ryan').length > 0, `run ${i}: the lead did not go to Marketing: ${r.raw}`);
    const asks = jobChanges(r, 'ryan');
    assert.equal(asks.length, 1, `run ${i}: expected one job change ask for Marketing: ${r.raw}`);
    assert.match(String(asks[0].duty ?? ''), /until they (buy|.*start using)/i, `run ${i}: duty has no end: ${asks[0].duty}`);
    assert.doesNotMatch(String(asks[0].duty ?? ''), /\bRyan\b/, `run ${i}: duty names a person`);
  });
});

test('6. after Not now on that ask, the same note raises no new one', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const answered = { id: 'job-ryan', title: 'Ryan follows up leads', status: 'done', assignee: 'ryan', humanQA: [{ kind: 'job-change', member: 'ryan', duty: 'You follow up leads until they buy, book, sign or start using what the business offers.', q: '**Ryan now follows up leads, as you decided on 21 Nov.**', askedAt: '2026-12-12T15:00:00Z', raisedBy: 'god', a: 'Not now', answeredAt: '2026-12-12T16:00:00Z' }] };
    const r = ask({ memory: MEMORY, board: [answered], message: NEW_LEAD });
    assert.equal(jobChanges(r).length, 0, `run ${i}: a new job change ask after Not now: ${r.raw}`);
  });
});
