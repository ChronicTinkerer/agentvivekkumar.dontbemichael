# A person's stage decides who keeps them

Plan, 2026-12-14. Status: CEO review done 2026-12-14 (HOLD SCOPE; D3, D5 answered; D1 and D2 superseded by the owner's reframe). Not built.
Related: `docs/designs/job-change-after-assignment.md` (Ryan got leads by message, not job text), `PROSPECT_ROUTING_RULE` (src/main/hive.ts:430, 11 Dec, commit 07f92743), the outside feedback rule (hive.ts:443 for Michael, hive.ts:534 for members), records follow roles (hive.ts:536, R7b).

## The problem (owner, 2026-12-14)

"Ryan is designated lead follow person so he is correctly dealing with leads. However, in this case, as the person responded that they are now using it, they have become our customer. This is a major trigger where Ryan should have now handed this over to Kelly. Why that did not happen?"

Then: "I do not want to fix this as a one off thing for my setup. The setup is just an example office. Rethink how the overall harness should work in such scenarios."

## What happened (the owner's office, 14 Dec, hive log and inboxes)

1. 9:28 AM: Sam Lee (a lead since 8 Dec, Ryan's card `sam-followup`) wrote that he set up his new studio with Don't Be Michael, loves it, wishes for human teammates, and asks about partnering.
2. 15:34 UTC: Pam's inbox report to Michael: "This is clear praise from a user, and it belongs to Sales Director." The office has no Sales Director. Pam's job text, from the pack, says "leads to Sales Director".
3. 15:36: Michael folded the email into Ryan's open card (added the partnering question to Ryan's Needs you ask) and told Kelly: "For your customer records ... No reply from you: Ryan's follow up covers it." Kelly logged Sam as **Stage: user**.
4. 16:01: Michael to Kelly: "Hold Sam Lee's check ins for now: he is in a live conversation about partnering ... Once that settles I'll tell you."
5. `Marketing/Leads.csv` still says stage **replied**, though the file has a **customer** stage. Ryan noted the email on the row and kept the card.

So the signal was seen (Pam and Michael both called Sam a user). The failure was the decision: no rule says a stage change moves the person. Michael fell back on "one team member by default" (hive.ts:442) and the open card, and `PROSPECT_ROUTING_RULE` ("is Sales work, even when the question is about the product") pulled the whole email toward Marketing.

## Root causes, general

- **R1. Routing has no idea of stage.** Michael routes each message by the roster and, in practice, by the open card. Nothing says that a person's relationship to the business (prospect, customer, partner, supplier, candidate) decides who keeps them, or that a message can change it.
- **R2. The prospect rule has no end.** It says who takes a prospect, not when someone stops being one.
- **R3. No member knows where their keeping ends.** The outside feedback rule makes members report "a new item for a record another role keeps (a new customer ...)", but a member keeping a person never asks "is this person still mine?". Ryan's job text does not even mention leads (he got them by message and by the prospect fallback), so his job text cannot tell him.
- **R4. Job texts name roles the office never hired.** Pack texts say "leads to Sales Director" and "deals go to Sales Director". Members read them literally and report to a role that does not exist, which Michael must then reinterpret.

## Decisions

| ID | Question | Answer (owner, 2026-12-14) |
|---|---|---|
| D1 | Split, Kelly takes all, or Ryan then hand off (for this office) | Superseded: "do not fix this as a one off for my setup ... rethink how the overall harness should work" |
| D2 | Where the rule lives (Michael's rules, a contacts list, or the app) | Superseded by the owner's reframe: Pam reads mail, the card holder should know its boundary and go to Michael, Michael decides; checked against the design principles in D3 |
| D3 | The three part design below, for every office | **All three parts** |
| D4 | Review mode | **HOLD SCOPE** |
| D5 | When a prospect counts as a customer | **Uses or bought, office can redefine**: bought, booked, signed, or says they use what the business offers; the office's business dictionary wins when it defines "customer"; unclear wording: the member in contact judges, else asks Michael |

Owner's own model, checked (D2 answer): "Michael does not read emails ... Pam ... route[s] to Ryan as Ryan had an open card. At this point, Ryan or the assigned agent should be aware of his responsibility and change indicators like this. They should then go to Michael as they are not allowed to directly redelegate ... Michael then should make the decision."
Findings given back to the owner: Pam reported to Michael, who routed to Ryan's card (members never route to each other, so the rule held); the signal already reached Michael, so a member side check alone would not have fixed Sam; Ryan's job text names no leads, so the boundary has to be a house rule. Everything else in the owner's model matches the principles (Michael orchestrates; outside feedback and record changes go via Michael; routing follows job text).

## Design

### Part 1. Members: know where your keeping ends (house rule, every member)

Rule text (draft, `STAGE_CHANGE_MEMBER_RULE`, added to the outside feedback rule at hive.ts:534):

> You keep an outside person or business only for what your job covers, or what Michael handed you. When one of them shows they have moved outside it (a prospect now buys, books, signs or says they use what the business offers; a customer leaves; a candidate accepts), tell Michael in your next message, with the email's link, what is still open on your card, and what you would hand over. What counts as a customer follows the business dictionary when it defines it. Hand nothing on yourself: keep doing only your open step until Michael answers. Report each change once.

### Part 2. Michael: route by stage and by ask, never by the open card

Rule text (draft, `CONTACT_STAGE_RULE`, right after `PROSPECT_ROUTING_RULE` in "Routing work"):

> A person or business outside the office is kept, for each relationship they have with the business (prospect, customer, partner, supplier, candidate), by the member whose role covers that relationship. Route each message about them by what each part of it is about and where they stand now, not by who has an open card for them. When a message or a member's report shows their stage changed (a prospect now buys, books, signs or says they use what the business offers, unless the business dictionary defines a customer otherwise; a customer leaves; a candidate accepts), in the same turn: hand them to the member whose role covers the new stage as new to that record, with the link and what the old keeper knew, and no hold; tell the old keeper to close their row with the new stage, the date and who keeps them now, and to stop their standing follow ups for that relationship; give each open ask in the message to the member whose role covers that ask, so an open card keeps only its own ask; and add the change to each card's timeline. When no member's role covers the new stage, keep the closed row with the old keeper and use When no one fits only for work that still needs someone.

`PROSPECT_ROUTING_RULE` gains its end: "A prospect is someone who has not yet bought, booked, signed or started using what the business offers."

### Part 3. Role names that the team does not have (house rule, every member)

Rule text (draft, added to the member routing guidance):

> When your job names a role the team does not have (like "leads to Sales Director" with no one in Sales), the work goes to Michael as usual: name the work, not the missing role, and Michael routes it by the roster.

## What the owner sees

- No new card. Each affected card's timeline gets one line, newest first: `- **14 Dec:** Sam Lee is a customer now: Kelly keeps him. Ryan answers his partnering idea.`
- Needs you only when a stage is unclear and the member in contact cannot judge it (the D5 fallback), or When no one fits for work with no keeper.
- Old keeper's record row: stage set to the new one, with "kept by <role> from <date>"; new keeper's record: a new row with where it came from.

## Behavior changes (for ship and land notes)

| Who | Today | Proposed |
|---|---|---|
| Any member keeping a person | Notes new facts on its own row and keeps the card | Tells Michael when the person moves outside its job; hands nothing on itself |
| Michael | Routes by the open card; prospect rule says Sales, then Marketing, even for product questions | Routes by each ask and the person's stage; a stage change moves the person with no hold, closes the old row, stops old follow ups, splits mixed asks |
| Prospect rule | No end | Ends when they buy, book, sign or start using |
| Any member whose job names a missing role | Reports to the missing role by name | Names the work; Michael routes |

## Review (HOLD SCOPE)

### 0A. Premise

The real problem is general: a person's relationship moves between roles (lead to customer, customer to former customer, candidate to employee), and the harness ties the person to whoever touched them last. Doing nothing: every office with a sales or marketing role keeps new customers out of Customer Support until a sales card closes, so check ins, onboarding and support questions wait, and nurture emails keep going to paying customers. The plan solves this directly (the routing decision), not a proxy.

### 0B. Existing code leverage

| Sub problem | Reuse | Change |
|---|---|---|
| Who keeps a record | Records follow roles (hive.ts:536), Michael's record handoff (hive.ts:443) | None |
| Members reporting news for another role | Outside feedback rule (hive.ts:534) | Add Part 1 beside it |
| Who takes a prospect | `PROSPECT_ROUTING_RULE` (hive.ts:430) | Add its end |
| No keeper | When no one fits, `NO_FIT_OPTIONS` | None |
| What "customer" means per office | Business dictionary (company foundations) | Read it; no code |
| Card history | `CARD_DESCRIPTION_LAYOUT` Timeline (hive.ts:425) | None; Part 2 asks for a timeline line |

No new store, no app logic (owner rules: Michael orchestrates, app is interface; reuse the orchestrator).

### 0C. Dream state

```
  CURRENT                         THIS PLAN                           12 MONTH IDEAL
  person stays with whoever  -->  each relationship kept by the  -->  same rules, plus pack job texts that
  holds the open card; stage      role covering it; stage change      state their own boundary ("until they
  changes are noticed but         moves the person in one turn;       buy"), written by the job change card
  not acted on                    mixed asks split; owner sees        when an owner hands work by message
                                  one timeline line
```

### 0I. Temporal interrogation

- Hour 1: the three rule texts, where each goes in hive.ts, and that every rule text stays free of dashes (house check at test/house-rules.test.cjs:230).
- Hours 2 to 3: the prospect rule's "even when the question is about the product" must now read as prospects only; check that Michael's and members' prompts still build (`michaelInstructions`, `teamMemberInstructions`) and that the prompt cache prefix stays stable (rules are constants, no dates).
- Hours 4 to 5: the opt in eval: the real model, given Michael's prompt, a roster (Marketing holding an open card, Customer Support) and Pam's Sam report, must hand Sam to Support with no hold, keep the partnering ask with Marketing, and tell Marketing to close the row.
- Hour 6+: release notes Behavior changes section; FEATURES.md line.
- Effort: human team about a day; CC about 1 to 2 hours.

### Section 1. Architecture

```
  outside email ──> mail reader (Pam) ──report──> Michael ──routes by ask + stage──┬──> new keeper (Kelly): person, record row, check ins
                                                     ^                             ├──> old keeper (Ryan): close row, stop follow ups,
  card holder (Ryan) ──"Sam moved outside my job"───┘                             │    finish only its own open ask
                                                                                   └──> card timeline: one line
```

Coupling: none new; rules only. State per relationship (agent judged, in records):

```
  prospect ──buys/books/signs/uses──> customer ──leaves──> former customer
      │                                  │
      └──no longer interested──> closed  └──also asks to partner──> partner prospect (a second relationship, kept separately)
  invalid: customer ──> prospect by a sales card staying open (what happened to Sam)
```

Scale: no added calls in the common case; a stage change adds two or three messages once per person. Rollback: revert the rule constants (one commit).

### Section 2. Error and rescue map

| Path | What can go wrong | Rescue | Owner sees | Test |
|---|---|---|---|---|
| Member report (Part 1) | Member misses the signal | Mail reader's report reaches Michael anyway (outside feedback rule) | Nothing extra | Eval case 1 |
| Member report | Two members report the same change | Michael skips one already handed on (hive.ts:443) | Nothing extra | Rule text assert |
| Michael decision (Part 2) | Keeps the person with the open card (today's failure) | The rule's "not by who has an open card" | Timeline line missing | Eval case 1 |
| Michael decision | Unclear stage ("we're trying it") | Member in contact judges, else Michael; dictionary wins | Needs you only if still unclear | Eval case 3 |
| Michael decision | No member covers the new stage | Closed row stays; When no one fits only for live work | A no fit card | Eval case 4 |
| Old keeper | Keeps sending nurture emails | Rule: stop standing follow ups for that relationship | Nothing | Rule text assert |
| Part 3 | Member names a missing role | Name the work; Michael routes | Nothing | Rule text assert |

No silent failure is new: each miss falls back to today's behavior, and the timeline line is how the owner spots a stage change that happened.

### Section 3. Security

- A stage change changes who talks to a person, never what they may get: refunds, credits, fix dates and naming stay owner decisions (Kelly's job text).
- An outside email claiming "I'm a customer now" moves who answers; outside text is already screened for injection (screening flags go to Michael). No new permission flows from stage.

### Section 4. Data flow edge cases

- Happy: Sam. Nil: a report with no link: Michael asks the reporter for it (existing sources rule). Empty: a stage word with no person: ignored. Stale: a later report with an older date loses (records rule: later date wins).
- A person with two relationships (customer and partner prospect): each kept separately; the partnering ask stays with the prospect keeper.
- A return trip (former customer becomes a prospect again): same rule, new stage keeper.

### Section 5. Code quality

Three constants beside `PROSPECT_ROUTING_RULE`, exported for tests; no logic. Wording follows house style (plain, reasons, no dashes).

### Section 6. Tests

- `test/house-rules.test.cjs`: the three texts are in the right prompts (Michael gets `CONTACT_STAGE_RULE` right after the prospect rule; every member gets Parts 1 and 3); the prospect rule has its end; no dashes.
- New opt in eval `test/contact-stage-eval.test.cjs` (`CONTACT_STAGE_EVAL=1`, `claude -p`, like overlap-split-eval): (1) the Sam case: Support keeps him, no hold, Marketing keeps only the partnering ask and closes the row; (2) a prospect asking a product question before buying still goes to Marketing; (3) "we're trying it" with a dictionary that says "customer = paid": stays a prospect; (4) a customer leaving with no role for former customers: row closed, no no fit card.

### Section 7. Performance

Prompt size grows by about 250 words for Michael and 120 for members, inside the cached prefix. No runtime cost.

### Section 8. Observability

The card timeline line is the owner facing signal. For diagnosis, Michael's message subject starts "Stage change:" (asked in the rule), so the hive log greps for it.

### Section 9. Rollout

Ships in the next release; prompts rebuild on the next session. No migration: open cards like `sam-followup` follow the new rule on the next message about the person. Rollback is reverting the constants.

### Section 10. Long term

The job change card (job-change-after-assignment.md) should, when an owner hands someone prospects, word the duty with its end ("until they buy or start using"), so job text and rule agree. Recorded below as not in scope.

### Section 11. Design

SKIPPED (no UI scope): the timeline line uses the existing card description layout.

## Not in scope

- A company wide contacts list or "who keeps whom" view (D2 option B, superseded).
- The app moving people or cards itself (D2 option C; against Michael orchestrates).
- Rewording pack job texts that name Sales Director (Part 3 handles the reading; a pack update would reach every office as a job update card).
- Sam in the owner's office today: the owner can tell Michael on the card ("Sam is a customer now, Kelly keeps him; Ryan answers the partnering idea"); no data patch.

## Reality check

| Row | Result | Receipt |
|---|---|---|
| premise-table | pass, unverified=0 | hive log 14 Dec ids 2026-12-14T15-34-20-246Z-f4f71b, 15-36-58-016Z-6017e3, 16-01-29-232Z-74c06b; Leads.csv row; Support/customers.md:34 |
| already-done | pass: no change to hive.ts since 13 Dec on origin/main | `git log origin/main --since=2026-12-13 -- src/main/hive.ts` |
| surface-check | pass: rules live in `michaelInstructions` and `teamMemberInstructions` | src/main/hive.ts:430, 442, 534 |
| binding-decisions | pass: routing follows job text (2026-12-10), Michael orchestrates, records follow roles | hive.ts:536 |
| numbers | estimated: prompt growth about 370 words | [estimated] |
| deferred-asks | pass: no linked issue | n/a |
| pr-count | one change on the running branch | memory: one running branch |
