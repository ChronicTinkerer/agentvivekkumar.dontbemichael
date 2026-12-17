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
