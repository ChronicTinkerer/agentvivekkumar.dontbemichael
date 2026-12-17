/* Where the Today card sits and what it never changes (docs/designs/today-calendar.md):
 * not counted in Needs you, behind a blocker's rest line, outside the closing
 * lock; the chip never closes an All clear column first; plain copy. AskMeTab
 * needs the store and window.api, so these read its source, as the other
 * AskMe tests do. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const src = (p) => readFileSync(join(__dirname, '..', p), 'utf8');
const askMe = src('src/renderer/src/components/AskMeTab.tsx');

test('the card sits in the unfolded branch, before the closing lock', () => {
  const folded = askMe.indexOf('{restFolded ? (');
  const card = askMe.indexOf('<TodayCard ');
  const lock = askMe.indexOf('data-askme-locked=');
  assert.ok(folded > 0 && card > folded, 'after the rest line branch opens, so a blocker folds it');
  assert.ok(lock > card, 'outside the inert lock');
});

test('the card never counts: Needs you, All clear and the board count leave it out', () => {
  const boardEmpty = askMe.match(/const boardEmpty = [^\n]+/)[0];
  assert.doesNotMatch(boardEmpty, /today/i);
  const needs = src('src/renderer/src/shell/useNeedsYou.ts');
  assert.doesNotMatch(needs, /today/i);
});

test('the chip opens the column without the All clear click closing it first', () => {
  assert.match(src('src/renderer/src/App.tsx'), /\[data-today-chip\]/);
  assert.match(src('src/renderer/src/components/TodayCard.tsx'), /data-today-chip=""/);
  assert.match(askMe, /focusReq\.focus === 'today'/);
});

test('the Today strings have no dashes and no markup', () => {
  const en = JSON.parse(src('src/renderer/src/i18n/locales/en.json')).today;
  for (const [k, v] of Object.entries(en)) {
    assert.doesNotMatch(v, /[–—]| - /, `${k} has a dash`);
    assert.doesNotMatch(v, /[<>*_`]/, `${k} has markup`);
  }
});

test('event text is rendered as text, never as HTML or markdown', () => {
  const card = src('src/renderer/src/components/TodayCard.tsx');
  assert.doesNotMatch(card, /dangerouslySetInnerHTML|MarkdownPreview/);
});

test('the day\'s events open Needs you once, and a click outside leaves it open while they show', () => {
  const app = src('src/renderer/src/App.tsx');
  assert.match(app, /if \(todayEvents && !had && useStore\.getState\(\)\.rightColumn === 'closed'\) useStore\.getState\(\)\.setRightColumn\('board', \{ claim: false \}\);/);
  assert.match(app, /const allClear = [^;]*&& !todayEvents &&[^;]*;/);
});

test('the quiet pill opens the Today card when it has events, and stays a label otherwise', () => {
  const bar = src('src/renderer/src/shell/TopBar.tsx');
  assert.match(bar, /if \(todayEvents\) \{\s*return slot\(<button id=\{NEEDS_YOU_PILL_ID\} onClick=\{\(\) => useStore\.getState\(\)\.openNeedsYou\(\{ focus: 'today' \}\)\}/);
  assert.match(bar, /return slot\(<span className="cth-titlebar-nodrag" style=\{quietPill\}>\{t\('shell\.nothingNeedsYou'\)\}<\/span>\);/);
});

test('no empty lines: nothing to show and nothing failed hides the card', () => {
  const card = src('src/renderer/src/components/TodayCard.tsx');
  assert.match(card, /if \(s\.state === 'ready' && !s\.today\.length && !s\.tomorrow\?\.length && !s\.failures\.length\) return null;/);
  assert.doesNotMatch(card, /nothingToday|nothingTomorrow/);
  const en = JSON.parse(src('src/renderer/src/i18n/locales/en.json')).today;
  assert.equal(en.nothingToday, undefined);
  assert.equal(en.more, '{{count}} more');
});

test('the Today card unfolds the column only past a blocker that is up, and its tomorrow date is the next calendar day', () => {
  // Value: protects=a blocker that arrives after the chip or a waiting link was used still shows alone, and the Tomorrow heading never shows today's date on a clock change day; fails_when=the chip or "N waiting on you" sets the unfold with no blocker up, or the heading adds 24 hours to now; why_new=ship review of 0.6.4 found both; seam=source read, as the other AskMe tests; no_claim=how the column looks
  const unfolds = askMe.match(/setShowRest\(true\)/g) ?? [];
  const guarded = askMe.match(/if \(blockers > 0\) setShowRest\(true\)/g) ?? [];
  // The rest line's own "show" link is the only unguarded one: it is there only while a blocker is up.
  assert.equal(unfolds.length - guarded.length, 1, 'only the rest line link unfolds without a check');
  assert.equal(guarded.length, 2, 'the chip focus and the waiting link both check for a blocker');
  const card = src('src/renderer/src/components/TodayCard.tsx');
  assert.match(card, /const tomorrowAt = dayStart\(now, 1\);/);
  assert.doesNotMatch(card, /24 \* 3600_000/, 'no 24 hour step for a calendar day');
});
