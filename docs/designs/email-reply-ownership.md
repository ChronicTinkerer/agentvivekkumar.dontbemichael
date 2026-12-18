# Every email from a person gets a reply offered

Status: CEO review in progress (2026-12-17).

## The owner's issue (2026-12-17, screenshot of Michael's answer)

"if a user sent an email why agent would not proactively offer a response? in this case owner has to inquire about it."

The owner asked Michael "what was done for the email saying it is an awesome tool?" and learned Brad's email had no reply: his words went on the website, Kelly logged the praise, Ryan added a referral lead, and nobody followed up his partner offer. Michael then offered a thank you reply, only because the owner asked.

## Audit (what happened to Brad's email, dev office log `~/HarnessAgents 2/hive/log.jsonl`)

| # | Finding | Evidence |
|---|---|---|
| F1 | Pam's inbox run read Brad's reply and routed it to Michael as one line, then archived it | log 2026-12-17T19-00-40 pam to michael "Inbox to zero 1 PM: Brad's testimonial, yes to the listing, and a case study"; Pam's job: "Route it: send Michael one line with the sender, what they want, the role it belongs to" (resources/packs/saas-consulting.json, pam) |
| F2 | Michael handed the praise to Kelly as information for the customers file and asked Ryan for the website page; nobody was asked to reply | log 2026-12-17T19-01-10 god to kelly "Customer praise for your customers file" (act inform) and god to ryan (request, website page) |
| F3 | Michael's rule for outside feedback hands only the record item, never a reply | src/main/hive.ts:473 "Team members tell you about feedback from outside (a customer's complaint or praise) and new items for a record another role keeps: hand each to the member whose role keeps that record" |
| F4 | The same happened on 14 Dec (praise) and 8 Dec (a partnership offer in the inbox report, passed to Ryan as a lead) | log 2026-12-14T15-36-58 god to kelly "Praise from a user: Brad Hayden" (inform); 2026-12-08T22-40-40 pam "Brad replied, partnership offer" then god to ryan "Leads and partners" (inform) |
| F5 | Kelly, whose job is replying to customers, never sees the email itself, only Michael's note; Pam, who has the email, only routes | Kelly's job "A good reply answers what the customer asked"; Pam's job routes and archives |

Root cause: replying is owned by nobody once an email is classed as feedback or an offer instead of a question. Customer questions work because Michael requests Support to answer; praise, thanks and offers go to a record keeper as information.

## Decision ledger

| ID and owner | Contract and evidence | Current | Proposed | Status | Exact approval and scope |
|---|---|---|---|---|---|
| R1 who offers the reply (owner) | F1 to F5; memory "Michael orchestrates", "Outside feedback via Michael" (owner 2026-11-07) | Nobody, unless the mail is a question | The member Michael hands a customer's praise or complaint to offers the reply (a thank you, or an acknowledgment) | approved | Owner 2026-12-17, after the design facts: "well if michael routed to kelly then kelly should have offered a thank you note back". Scope: the member who receives Michael's hand off of outside feedback offers the reply |

## currentDecision (R1)
Question: D1 — R1: When an email from a person isn't a question (praise, thanks, an offer), who should offer a reply? Project: dontbemichael, every office. ELI10: today Pam reads the inbox and passes each email to Michael in one line. Michael asks Support to answer customer questions, but praise and offers go to a record keeper as information only, so nobody replies. That is why Brad's email sat. Recommendation: A because Michael already routes every email, so one rule in his instructions fixes every office, and the reply goes to the role that owns that relationship (Support for a customer, Sales for a partner or lead).
A) Michael asks the right member to reply (recommended)
B) Whoever reads the email replies
C) Both

## D1 answer (2026-12-17): a question back, no choice made

Owner: "i thought by design pam try to get a response from other members as long as she can carry on with the task and go to michael if she cant or need a redelegation. is that correct? i will advise based on that what should be done"

Answer, from the code:
- Half right. A member asks teammates for facts before going to Michael (src/main/hive.ts:562, owner 2026-11-06: "When work in your role needs a fact that is not in your own records or mail, ask your teammates before you go to Michael").
- But a member never hands a teammate work (hive.ts:562 "Never give a teammate work yourself"), and outside praise or complaints go only to Michael (hive.ts:564, owner 2026-11-07).
- Pam's Work style gives every email one outcome: route (one line to Michael), track, file or clear. Writing a reply is not one of them; replies appear only under approvals (resources/packs/saas-consulting.json, pam).
- So for Brad: Pam routed the email to Michael, as designed; Michael handed the praise to Kelly's record and the website job to Ryan; no rule anywhere said someone replies.

## Asked again with the design facts (D2, superseded by the owner's answer below)
Question: D2 — R1: Who should offer the reply to an email from a person that isn't a question? Recommendation: A, Pam replies herself, because it matches how you expected Pam to work: she holds the thread and the Sending setting, asks teammates for any facts she needs (already the design), and goes to Michael only when the reply needs another role's work or your decision.
A) Pam replies herself when she can (recommended)
B) Michael asks the relationship owner
C) Pam may ask a teammate to reply

## R1 answer (owner, 2026-12-17)
"well if michael routed to kelly then kelly should have offered a thank you note back"

Mode: SELECTIVE EXPANSION (owner, 2026-12-17).

## Accepted base (R1)
- Michael, handing on outside feedback that came by email (src/main/hive.ts:473), sends it to the record keeper as a request, not information, when no reply has gone out: "offer the reply", with the email's link as written (hive.ts:552 already makes him pass email links). He asks exactly one member: the keeper he hands it to.
- The member's protocol (hive.ts:564) gains: when Michael asks you to offer a reply to outside feedback, write a short one (a thank you for praise; for a complaint, an acknowledgment and the next step, never a refund, credit or date the owner has not set) and send or propose it as your Sending setting allows, with the email's link in "answers" so it goes in the same thread. Then do the record work as today.
- No reply when one already went out in that thread, or the sender is automated.

## Expansion candidates
| ID | Candidate | Evidence | Status |
|---|---|---|---|
| E1 | Offers from outside (partnership, deal, introduction) always reach the owner as a Needs you card, and the relationship owner offers a holding reply | Brad's 8 Dec partner offer went to Ryan as information and was never answered (log 2026-12-08T22-41-01 god to ryan, inform); Abiogenic's offer the same day got a card and a reply (log 2026-12-08T22-59-30) | accepted: D3 answer 2026-12-17 "Add to this plan (recommended)" |

## Answered: E1 (D3)
Question: D3 — E1: Should an offer by email (partnership, deal, introduction) always get a card for you and a holding reply?
A) Add to this plan (recommended)
B) Defer to TODOS.md
C) Skip

## The change (exact, revised after the outside voice)

Both in `src/main/hive.ts`, so every office gets it with no pack update.

1. Member protocol, feedback rule (hive.ts:564), appended: "When you report feedback or an offer that came by email, say whether you replied, will reply, or no one has, and copy the email's link as written."
2. Michael's feedback rule (hive.ts:473), appended: "When a report says no one has replied to an email from a person (praise, a complaint, an offer), ask one member to reply: the member whose role answers that person at their stage (the Contact stage rule: Customer Support for a customer, Sales for a lead or partner), with the email's link as written; when the report has no link, ask the member who read it for one. One reply per email: that member covers every part of it (thanks for praise, the next step for a complaint, for an offer that the owner will come back). A testimonial or other words a teammate passes on from a customer already answered is not a new email: ask for no reply."
3. Member protocol, appended: "When Michael asks you to reply to an email, write a short reply in plain words covering every part of it. Never promise money, a refund, a credit, a date or a yes the owner has not given; when you say the owner will come back, set promises so the follow up is tracked. Send it or propose it as your Sending setting allows." Plus the threading line decided in D4.
4. E1, tied to the rule that already exists: Michael's notice rule (hive.ts:486, a customer or partner waiting makes a card) names an emailed offer explicitly, so the offer card comes from that rule, and rule 2 adds the holding reply. One decision card plus one reply proposal per offer.

Behavior changes (memory highlight-agent-behavior-changes):
| Who | Today | After | Owner sees |
|---|---|---|---|
| Every member | Reports feedback to Michael | Also says whether a reply went out, with the email link | Nothing new |
| Michael | Hands praise or a complaint to the record keeper as information | Also asks the member who answers that person for one reply, only when nobody replied; offer card per hive.ts:486 | A reply proposal (Sending on approval) per unanswered email; a card per offer |
| Answering member | Replies only to questions | Replies to praise, complaints and offers when Michael asks | Thank you and holding reply drafts |

## 0I. Temporal interrogation
- Hour 1: the answering member may not read the mailbox the email came to. A reply threads only from that same mailbox (src/shared/mailProposals.ts:434 approvedThread, ship review 2026-12-09); "answers" from another mailbox neither threads nor shows on the card. Owner decision D4.
- Hour 2: Kelly's testimonial rule (6c1a7f76) asks for a testimonial when praise comes in and the row is due: the thank you and the testimonial ask must not be two emails. Decided: one email; Kelly asks for the testimonial inside the thank you when the row is due (both rules are hers, rule 3 covers every part).
- Hour 3: a praise email that also asks a question: Michael's existing request to answer the question covers it; no second reply (rule 1 "Ask only that one member").
- Hour 6+: tests pin both sentences (ask-teammates-first.test.cjs, contact-stage-rule.test.cjs style).

## Review sections
1. Architecture: two prompt sentences; no code path, store or IPC. Michael stays the router (memory michael-orchestrates); no peer to peer work (hive.ts:562 kept).
2. Errors: the keeper has no mailbox at all: the protocol already says to ask Michael when a tool is missing; the reply then becomes a card. A reply proposed twice (Michael asks twice for the same thread): "skip one you already handed on" (hive.ts:473) covers it.
3. Security: replies go out only under the Sending setting (send-on-approval), no new send path. Promises of money or dates are forbidden in rule 2.
4. Edge cases: praise in a thread the owner already answered (no reply); a complaint from an angry customer (acknowledge, no commitments); an offer from a lead (Sales owns it).
5. Code quality: text only, beside the rules it extends.
6. Tests: pin rules 1 to 4; add Brad's case (praise plus a partner offer, reported by the inbox keeper with no reply) to the existing routing eval test/contact-stage-eval.test.cjs: Michael asks Kelly for one reply and makes one offer card.
7. Cost: per unanswered email from a person, one request from Michael (a card on the board, hive.ts:496) and one reply proposal for the owner on Send on approval.
8. Observability: the reply proposal is a card on Needs you; the hive log shows Michael's request.
9. Deployment: ships with 0.6.6; no migration (instructions are rebuilt at each start).
10. Long term: reversible 5/5. Path: later, the same rule can cover any unanswered email from a person (scope expansion option, not taken).
11. Design: no new screens.

## NOT in scope
- A general "no email from a person goes unanswered" rule (not chosen in mode selection).
- Pam replying herself or members giving each other work (owner chose Michael's hand off; hive.ts:562 kept).

## What already exists
Michael's feedback hand off (hive.ts:473), the member feedback rule (hive.ts:564), the "answers" thread link in the mail tool (md-mail-mcp.cjs:52), the Sending setting.

## Outside voice (Claude Plan subagent, 2026-12-17): 10 findings, VERDICT FINDINGS
| # | Sev | Finding | Disposition |
|---|---|---|---|
| F1 | Critical | answers does not thread across mailboxes (mailProposals.ts:434, 447) | verified; owner decision D4 |
| F2 | Critical | the record keeper is the wrong member (stock Marketing has no email) | verified (pack ryan connections); fixed: rule 2 names the member who answers that person, which is what the owner asked ("kelly should have offered") |
| F3 | High | praise plus an offer got two replies | fixed: one reply per email, covering every part |
| F4 | High | "when we will come back" contradicts no dates; no partner role | fixed: "the owner will come back", promises set; partner goes by the Contact stage rule, When no one fits otherwise |
| F5 | High | Michael cannot see whether a reply went out | fixed: rule 1, the reporter says so |
| F6 | Medium | email link rule misattributed (552 binds members) | fixed: rule 1 and 2 copy the link; ask the reader when missing |
| F7 | Medium | E1 overlaps hive.ts:486 | fixed: rule 4 builds on 486; card count corrected |
| F8 | Medium | a testimonial passed on could trigger another reply | fixed: rule 2 last sentence |
| F9 | Low | wording pins only | fixed: routing eval case |
| F10 | Low | cost understated | fixed: section 7 |

## Answered: D4, threading
Question: D4 — When the member who should reply doesn't read the mailbox the email came to, how should the reply go out? Recommendation: A, the answering member writes it and the inbox keeper sends it in the thread, because the customer sees a real reply in their conversation and no rule about mailboxes changes.
A) Writer drafts, inbox keeper sends in thread (recommended)
B) New email from the writer's mailbox
C) Change the app so it threads across mailboxes

D4 answer (owner, 2026-12-17): "Writer drafts, inbox keeper sends (recommended)".

Rule 3, threading line: "When you read the mailbox the email came to, reply with reply_to; when you may only send from it, propose with answers set to its link. Otherwise send Michael the reply's exact text and the email's link, and he asks the member who reads that mailbox to propose it in that thread."
Rule 2 gains: "When a member sends you a reply's text for a mailbox they cannot send from, ask the member who reads that mailbox to propose it, word for word, as a reply to that email." (precedent: log 2026-12-14T21-04-42 Michael asked Pam to send Ryan's reply to Brad).

## Decision ledger (final)
| ID | Decision | Status |
|---|---|---|
| R1 | The member who answers that person replies to praise, complaints and offers nobody answered | approved (owner) |
| Mode | SELECTIVE EXPANSION | approved (owner) |
| E1 | Emailed offers: a card (hive.ts:486) plus a holding reply | approved (owner, D3) |
| D4 | Writer drafts, inbox keeper sends in the thread | approved (owner) |
| F2 to F10 | Outside voice mechanics | applied under the small mechanics rule |

## GSTACK REVIEW REPORT
| Runs | Status | Findings |
|---|---|---|
| CEO review (SELECTIVE EXPANSION) | complete | 1 premise decision, 1 expansion accepted, 1 threading decision |
| Outside voice (Claude Plan subagent) | complete, VERDICT FINDINGS | 10 (2 critical, 3 high, 3 medium, 2 low), all resolved |
| Eng review | not run | required before building |

VERDICT: CEO CLEARED, eng review required.
NO UNRESOLVED DECISIONS
