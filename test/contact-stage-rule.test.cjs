'use strict';

/**
 * A person's stage decides who keeps them (docs/designs/contact-stage-keeper.md,
 * owner D3 and D5, 2026-12-14): Michael routes by each ask and the person's
 * stage, never by the open card; a member tells Michael when a person moves
 * outside its job; a job naming a role the team lacks names the work instead.
 * Prompt text only; the opt in eval (contact-stage-eval) replays the cases on
 * the model.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const loadTs = require('./load-ts.cjs');

const { CONTACT_STAGE_RULE, PROSPECT_ROUTING_RULE, REPLY_ASK_RULE, replyMemberRule, stageChangeMemberRule, missingRoleRule, michaelInstructions, teamMemberInstructions } = loadTs('src/main/hive.ts');

const paths = { inbox: 'i', inboxDone: 'd', outbox: 'o', protocol: 'p', hiveRoot: 'h' };
const business = { name: 'Northwind Cafe', city: 'Austin' };
const NO_DASHES = /[–—]| - /;

test('Michael routes by the stage, right after the prospect rule', () => {
  // Value: protects=Michael's prompt carries the stage rule beside the prospect rule; fails_when=the rule leaves the prompt or moves away from routing; why_new=a lead who said he uses the product stayed with Marketing's open card (owner, 2026-12-14); seam=none; no_claim=Michael's live routing (prompt text only)
  const text = michaelInstructions('Michael', business, paths);
  assert.ok(text.includes(PROSPECT_ROUTING_RULE + ' ' + CONTACT_STAGE_RULE), 'right after the prospect rule');
});

test('the stage rule moves the person in one turn, splits mixed asks and never holds', () => {
  // Value: protects=each part of D3 part 2 and D5 stays in the rule; fails_when=a clause is dropped; why_new=Michael kept a new customer with the open card and told Customer Support to hold; seam=none; no_claim=none beyond protects
  assert.match(CONTACT_STAGE_RULE, /for each relationship they have with the business \(prospect, customer, partner, supplier, candidate\), by the member whose role covers that relationship/);
  assert.match(CONTACT_STAGE_RULE, /not by who has an open card for them/);
  assert.match(CONTACT_STAGE_RULE, /a prospect now buys, books, signs or says they use what the business offers, unless the business dictionary defines a customer otherwise/, 'D5');
  assert.match(CONTACT_STAGE_RULE, /as new to that record, with the link and what the old keeper knew, and no hold/);
  assert.match(CONTACT_STAGE_RULE, /tell the old keeper to close their row with the new stage, the date and who keeps them now, and to stop their standing follow ups for that relationship/);
  assert.match(CONTACT_STAGE_RULE, /so an open card keeps only its own ask/);
  assert.match(CONTACT_STAGE_RULE, /add the change to each affected card's timeline/);
  assert.match(CONTACT_STAGE_RULE, /Start each of those messages "Stage change:"/, 'so the hive log shows them');
  assert.match(CONTACT_STAGE_RULE, /the old keeper keeps the closed row, and only work that still needs someone goes to When no one fits/);
  assert.doesNotMatch(CONTACT_STAGE_RULE, NO_DASHES);
});

test('the prospect rule ends when they buy, book, sign or start using', () => {
  // Value: protects=a prospect stops being one; fails_when=the definition loses its end; why_new=the prospect rule had no end, so a customer stayed Sales work (2026-12-14); seam=none; no_claim=none beyond protects
  assert.match(PROSPECT_ROUTING_RULE, /^A prospect, someone who has not yet bought, booked, signed or started using what the business offers and is deciding whether to/);
});

test('every member tells Michael when a person moves outside its job, and names work, not a missing role', () => {
  // Value: protects=members carry D3 parts 1 and 3; fails_when=either leaves the member prompt or loses a clause; why_new=the card holder never asked whether a person was still theirs, and a report named a Sales Director the team never hired (2026-12-14); seam=none; no_claim=a member's live behavior
  const text = teamMemberInstructions('Sam', 'Marketing Lead', 'Michael', business, { inbox: 'IN', inboxDone: 'DONE', outbox: 'OUT', protocol: 'p', hiveRoot: 'h' });
  const stage = stageChangeMemberRule('Michael');
  const missing = missingRoleRule('Michael');
  assert.ok(text.includes(stage), 'stage change rule');
  assert.ok(text.includes(missing), 'missing role rule');
  assert.ok(text.indexOf(stage) > text.indexOf('Feedback from outside and news for another role\'s record'), 'beside the outside feedback rule');
  assert.match(stage, /a prospect now buys, books, signs or says they use what the business offers; a customer leaves; a candidate accepts/);
  assert.match(stage, /tell Michael in your next message, with the email's link, what is still open on your card and what you would hand over/);
  assert.match(stage, /What counts as a customer follows the business dictionary when it defines one/);
  assert.match(stage, /Hand nothing on yourself: keep doing only your open step until Michael answers\. Report each change once\./);
  assert.match(missing, /When your job names a role the team does not have \(like "leads to Sales Director" with no one in Sales\), name the work, not the missing role/);
  for (const s of [stage, missing]) assert.doesNotMatch(s, NO_DASHES);
});

// docs/designs/email-reply-ownership.md (owner R1, D3, D4, D5, D6, 2026-12-17):
// an email from a person that is not a question still gets a reply.
test('Michael asks one member to reply to an email nobody answered, after the feeling news rule', () => {
  // Value: protects=praise, complaints and offers nobody answered get one reply request; fails_when=a clause leaves Michael's prompt; why_new=Brad's praise was only filed on 8, 14 and 17 Dec; seam=none; no_claim=model behavior (contact-stage-eval cases 7 to 13)
  const text = michaelInstructions('Michael', business, paths);
  assert.ok(text.includes('that does not make them the keeper of any record. ' + REPLY_ASK_RULE), 'beside the feeling news hand off');
  assert.match(REPLY_ASK_RULE, /does not say a reply went out or is being written, ask one member to reply, with the email's link as written/, 'O2: a missing status still asks');
  assert.match(REPLY_ASK_RULE, /a customer before a lead or partner; a lead or partner by the prospect rule above\), else the member who read the email, saying the owner's rules assign it to them/, 'O6 order, D5, O7');
  assert.match(REPLY_ASK_RULE, /Ask once per email: that member writes one reply covering every part of it, and when the same member also gets the feeling news, put both in one request/, 'F3, E3');
  assert.match(REPLY_ASK_RULE, /Ask for no reply to words quoted from an email the office already answered, or to an answer to our own thank you that asks nothing/, 'O5, O13');
  assert.match(REPLY_ASK_RULE, /ask the member who reads that mailbox to send it word for word as a reply to that email, as its Sending setting allows and with any promises lines, and tell the writer how it went/, 'D4, O1, O3');
  assert.match(REPLY_ASK_RULE, /put it on Needs you now, in this turn, as an ask with options, never as a notice and without waiting for its reply/, 'O4: the card does not wait for the reply text');
  assert.match(REPLY_ASK_RULE, /add that text to that ask so it goes with the owner's answer, folding the reply's promise into that card; after the answer, ask that member to send it, or the changed version/, 'D6, O12');
  assert.doesNotMatch(REPLY_ASK_RULE, NO_DASHES);
});

test('every member says whether a reply went out, replies in the thread as Sending allows, and holds an offer reply', () => {
  // Value: protects=the member side of replies reaches every member; fails_when=a clause leaves the member protocol; why_new=no member rule covered replies to praise or offers; seam=none; no_claim=model behavior
  const text = teamMemberInstructions('Kelly', 'Customer Support', 'Michael', business, paths);
  const rule = replyMemberRule('Michael');
  assert.ok(text.includes(rule), 'in the member protocol');
  assert.ok(text.indexOf(rule) > text.indexOf('Feedback from outside and news for another role'), 'right after the feedback rule');
  assert.match(rule, /check its thread and the sent folder first and say whether a reply went out/, 'rule 1, O11');
  assert.match(rule, /When your role answers that person and you read that mailbox, reply yourself and say so, except to an offer/, 'O11');
  assert.match(rule, /An offer \(a partnership, a deal, an introduction\) is an ask for the owner, never a notice/, 'O4');
  assert.match(rule, /Never promise money, a refund, a credit, a date or a yes the owner has not given, and set promises/, 'F4');
  assert.match(rule, /with reply_to when you read the mailbox it came to, or by proposing with answers set to its link when you may propose from that mailbox. Otherwise send Michael the reply's exact text, its promises lines and the email's link/, 'D4, O1');
  assert.match(rule, /A reply to an offer under Can send also goes to Michael as text, never sent/, 'D6');
  assert.match(rule, /send it as written, not a new reply/, 'O14');
  assert.doesNotMatch(rule, NO_DASHES);
});
