/**
 * The owner's day on Needs you, the next event chip in the bottom bar, and
 * tomorrow's first events on the closing bar (docs/designs/today-calendar.md;
 * look 5A, busy day P1, chip P2, first read 2A, keyboard 6A).
 *
 * Never counted in Needs you: the card only shows the day. Event text is plain
 * text from Google, never markdown or HTML.
 */
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import {
  countdowns, foldLimit, joinOpen, nextEvent, todaySections, waitingFor, countdown,
  type Countdown, type TodayEvent, type WaitingHold, type WaitingMail
} from '@shared/todayEvents';
import { parsePlace } from '@shared/settingsPlaces';
import { openPlace } from '@/markdown/PlaceChip';
import { useStore } from '@/store/store';
import { refreshToday, useToday } from '@/shell/useToday';
import { InfoTip } from './InfoTip';
import { partLabel } from './fieldText';

const clockTime = (t: number, lng: string): string => new Date(t).toLocaleTimeString(lng, { hour: 'numeric', minute: '2-digit' });
const dayLabel = (t: number, lng: string): string => new Date(t).toLocaleDateString(lng, { weekday: 'short', day: 'numeric', month: 'short' });
const titleOf = (e: TodayEvent, t: TFunction): string => e.title || t('today.noTitle');

function soonText(c: Countdown | undefined, t: TFunction): string {
  if (!c) return '';
  if (c.kind === 'now') return t('today.now');
  return c.kind === 'min' ? t('today.inMin', { count: c.n }) : t('today.inHour', { count: c.n });
}
function spokenSoon(c: Countdown | undefined, t: TFunction): string {
  if (!c) return '';
  if (c.kind === 'now') return t('today.spokenNow');
  return c.kind === 'min' ? t('today.spokenMin', { count: c.n }) : t('today.spokenHour', { count: c.n });
}

const open = (url: string | undefined): void => { if (url) void window.cth.openExternal(url); };

const ClockIcon = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
    <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
  </svg>
);

const card: CSSProperties = {
  flexShrink: 0, background: 'var(--cth-card)', borderRadius: 'var(--cth-r-xl)', padding: '12px 14px 10px',
  boxShadow: 'inset 0 0 0 1px var(--cth-line), var(--cth-shadow-sm)', fontFamily: 'var(--cth-font-ui)', color: 'var(--cth-ink)'
};
const linkBtn: CSSProperties = {
  border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', font: 'inherit',
  fontSize: 11, lineHeight: '15px', fontWeight: 600, color: 'var(--cth-indigo-text)', textDecoration: 'none'
};
const quiet: CSSProperties = { fontSize: 12, lineHeight: '16.5px', color: 'var(--cth-ink-3)', padding: '4px 0' };

export interface TodayCardProps {
  /** Cards wait on the owner: the lists show 2, then "N more" (P1). */
  busy: boolean;
  /** The column is hidden: an opened "N more" folds back. */
  hidden: boolean;
  mail: readonly WaitingMail[];
  holds: readonly WaitingHold[];
  /** Opening or closing time: the waiting count shows but does not open. */
  locked: boolean;
  /** Opens the first card a "N waiting on you" counts (E4b). */
  onWaiting: (keys: string[]) => void;
}

/** The Today card at the top of Needs you. */
export function TodayCard({ busy, hidden, mail, holds, locked, onWaiting }: TodayCardProps) {
  const { t, i18n } = useTranslation();
  const lng = i18n.language;
  const { view, now } = useToday();
  const [moreToday, setMoreToday] = useState(false);
  const [moreTomorrow, setMoreTomorrow] = useState(false);
  useEffect(() => { if (hidden) { setMoreToday(false); setMoreTomorrow(false); } }, [hidden]);
  const s = useMemo(() => (view ? todaySections(view, now) : null), [view, now]);
  const soon = useMemo(() => (s ? countdowns(s.today, now) : new Map<number, Countdown>()), [s, now]);
  if (!s || s.state === 'none') return null;
  const limit = foldLimit(busy);
  const tomorrowAt = now + 24 * 3600_000;

  const header = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
      <ClockIcon />
      <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>{t('today.title')}</span>
      <span style={{ fontSize: 11, lineHeight: '15px', color: 'var(--cth-ink-3)' }}>{dayLabel(now, lng)}</span>
      <span style={{ marginInlineStart: 'auto', display: 'inline-flex' }}><InfoTip text={t('today.info')} align="end" /></span>
    </div>
  );

  const row = (e: TodayEvent, c: Countdown | undefined, key: string) => {
    const title = titleOf(e, t);
    const when = e.allDay ? t('today.allDay') : clockTime(e.start, lng);
    const muted = e.type === 'outOfOffice' || e.type === 'focusTime';
    const spoken = spokenSoon(c, t);
    const label = t(e.open ? 'today.rowLabel' : 'today.rowLabelPlain', { when, title, soon: spoken ? `, ${spoken}` : '' });
    const join = joinOpen(e, now) ? e.join : undefined;
    const waits = waitingFor(e, mail, holds);
    const timeStyle: CSSProperties = e.allDay
      ? { fontSize: 11, lineHeight: '15px', color: 'var(--cth-ink-3)' }
      : { fontFamily: 'var(--cth-font-mono)', fontSize: 12, fontWeight: muted ? 400 : 600, color: muted ? 'var(--cth-ink-3)' : 'var(--cth-ink)' };
    const main = (
      <>
        <span style={{ width: 64, flexShrink: 0, ...timeStyle }}>{when}</span>
        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13, lineHeight: '18px', color: muted ? 'var(--cth-ink-3)' : 'var(--cth-ink)' }}>{title}</span>
      </>
    );
    const mainStyle: CSSProperties = { flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, minHeight: 28, padding: 0, border: 'none', background: 'transparent', textAlign: 'start', font: 'inherit', color: 'inherit' };
    return (
      <div key={key} className="cth-today-row" style={{ margin: '0 -6px', padding: '1px 6px', borderRadius: 'var(--cth-r-sm)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 30 }}>
          {e.open
            ? <button type="button" title={title} aria-label={label} onClick={() => open(e.open)} style={{ ...mainStyle, cursor: 'pointer' }}>{main}</button>
            : <div title={title} style={mainStyle}>{main}</div>}
          {c && (c.kind === 'now'
            ? <span aria-hidden="true" style={{ fontSize: 10, lineHeight: '13px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em', color: 'var(--cth-green-text)', background: 'var(--cth-green-soft)', borderRadius: 'var(--cth-r-pill)', padding: '2px 7px', whiteSpace: 'nowrap' }}>{soonText(c, t)}</span>
            : <span aria-hidden="true" style={{ fontSize: 11, lineHeight: '15px', fontWeight: 600, color: 'var(--cth-indigo-text)', whiteSpace: 'nowrap' }}>{soonText(c, t)}</span>)}
          {join && (
            <span style={{ height: 28, display: 'inline-flex', alignItems: 'center' }}>
              <button type="button" onClick={() => open(join)} aria-label={t('today.joinLabel', { title })} title={t('today.joinHost', { host: hostOf(join) })}
                style={{ height: 26, padding: '0 10px', border: 'none', borderRadius: 'var(--cth-r-md)', background: 'var(--cth-indigo)', color: 'var(--cth-on-indigo)', font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                {t('today.join')}
              </button>
            </span>
          )}
        </div>
        {waits.length > 0 && (
          <div style={{ paddingInlineStart: 72, marginTop: -4, paddingBottom: 2 }}>
            <button type="button" disabled={locked} onClick={() => onWaiting(waits)} aria-label={t('today.waitingLabel', { count: waits.length, title })}
              style={{ ...linkBtn, color: 'var(--cth-coral-text)', cursor: locked ? 'default' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--cth-coral-base)' }} />
              {t('today.waiting', { count: waits.length })}
            </button>
          </div>
        )}
      </div>
    );
  };

  const list = (events: TodayEvent[], expanded: boolean, setExpanded: (v: boolean) => void, moreKey: 'today.moreToday' | 'today.moreTomorrow', withCountdown: boolean) => {
    const shown = expanded ? events : events.slice(0, limit);
    const rest = events.length - shown.length;
    return (
      <>
        {shown.map((e, i) => row(e, withCountdown ? soon.get(i) : undefined, `${e.accountId}|${e.calendarId}|${e.eventId}`))}
        {rest > 0 && <button type="button" onClick={() => setExpanded(true)} style={{ ...linkBtn, padding: '4px 0 2px' }}>{t(moreKey, { count: rest })}</button>}
        {expanded && events.length > limit && <button type="button" onClick={() => setExpanded(false)} style={{ ...linkBtn, padding: '4px 0 2px' }}>{t('today.showLess')}</button>}
      </>
    );
  };

  return (
    <section role="region" aria-label={t('today.title')} data-today-card="" tabIndex={-1} style={card}>
      {header}
      {s.state === 'reading' ? (
        <div style={quiet}>{t('today.reading')}</div>
      ) : (<>
        {s.today.length > 0 && list(s.today, moreToday, setMoreToday, 'today.moreToday', true)}
        {s.todayEmpty && <div style={quiet}>{t('today.nothingToday')}</div>}
        {s.tomorrow && (s.tomorrow.length > 0 || s.tomorrowEmpty) && (<>
          <div style={{ ...partLabel, display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0 2px' }}>
            {t('today.tomorrow', { date: dayLabel(tomorrowAt, lng) })}
            <span aria-hidden="true" style={{ flex: 1, height: 1, background: 'var(--cth-line)' }} />
          </div>
          {list(s.tomorrow, moreTomorrow, setMoreTomorrow, 'today.moreTomorrow', false)}
          {s.tomorrowEmpty && <div style={quiet}>{t('today.nothingTomorrow')}</div>}
        </>)}
        {s.cutShort && <div style={{ ...quiet, fontSize: 11 }}>{t('today.cutShort')}</div>}
      </>)}
      {s.failures.map((f) => (
        <div key={f.accountId} role="status" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 11, lineHeight: '15px', color: 'var(--cth-amber-text)', background: 'var(--cth-amber-soft)', borderRadius: 'var(--cth-r-sm)', padding: '5px 8px', marginTop: 6 }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true" style={{ flexShrink: 0 }}>
            <path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
          </svg>
          <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{t('today.failed', { email: f.email })}</span>
          {f.signIn && (
            <button type="button" onClick={() => { const p = parsePlace('dbm:settings/connections/google'); if (p) openPlace(p); }}
              style={{ ...linkBtn, marginInlineStart: 'auto', whiteSpace: 'nowrap' }}>{t('today.signIn')}</button>
          )}
        </div>
      ))}
    </section>
  );
}

function hostOf(url: string): string {
  try { return new URL(url).hostname; } catch { return ''; }
}

/** The next event chip in the bottom bar (P2): its own look beside Next job. */
export function NextEventChip() {
  const { t, i18n } = useTranslation();
  const { view, now } = useToday();
  const s = useMemo(() => (view ? todaySections(view, now) : null), [view, now]);
  if (!s || s.state !== 'ready') return null;
  const next = nextEvent(s.today, now);
  const openToday = () => useStore.getState().openNeedsYou({ focus: 'today' });
  const chip: CSSProperties = {
    pointerEvents: 'auto', height: 40, padding: '0 12px', display: 'inline-flex', alignItems: 'center', gap: 8,
    maxWidth: 300, border: 'none', borderRadius: 'var(--cth-r-lg)', cursor: 'pointer',
    background: 'var(--cth-card)', boxShadow: 'inset 0 0 0 1px var(--cth-line), var(--cth-shadow-sm)',
    fontFamily: 'var(--cth-font-ui)', fontSize: 11.5, color: 'var(--cth-ink-2)', whiteSpace: 'nowrap'
  };
  if (!next) {
    // Every account failed and nothing was ever read: say so, nothing else.
    const neverRead = view!.accounts.every((a) => !a.covered) && s.failures.length === view!.accounts.length;
    if (!neverRead) return null;
    return (
      <button type="button" data-today-chip="" onClick={openToday} aria-label={t('today.notReadLabel')} style={chip}>
        <ClockIcon /><span style={{ color: 'var(--cth-amber-text)', fontWeight: 600 }}>{t('today.notRead')}</span>
      </button>
    );
  }
  const c = countdown(next, now);
  const lead = !c ? '' : c.kind === 'now' ? t('today.chipNow') : c.kind === 'min' ? t('today.chipInMin', { count: c.n }) : t('today.chipInHour', { count: c.n });
  const title = titleOf(next, t);
  const label = t('today.chipLabel', { title, time: clockTime(next.start, i18n.language), soon: spokenSoon(c ?? undefined, t) });
  return (
    <button type="button" data-today-chip="" onClick={openToday} aria-label={label} title={label} style={chip}>
      <ClockIcon />
      <span style={{ color: 'var(--cth-indigo-text)', fontWeight: 600 }}>{lead}</span>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--cth-ink)' }}>{title}</span>
    </button>
  );
}

/** Tomorrow's first events on the closing bar (E5): the cache at once, a fresh read if it lands. */
export function ClosingTomorrow() {
  const { t, i18n } = useTranslation();
  const { view } = useToday();
  const [at] = useState(() => Date.now());
  // A stale copy reads again here, with 5 seconds to land; closing never waits on it.
  useEffect(() => { void refreshToday({ wait: true, waitMs: 5_000 }); }, []);
  const s = useMemo(() => (view ? todaySections(view, at) : null), [view, at]);
  if (!s || s.state !== 'ready') return null;
  // Tomorrow's first events whatever today holds: the owner is leaving.
  const t1 = new Date(at); const start = new Date(t1.getFullYear(), t1.getMonth(), t1.getDate() + 1).getTime();
  const end = new Date(t1.getFullYear(), t1.getMonth(), t1.getDate() + 2).getTime();
  const tomorrow = (view ? todaySections(view, start).today : []).filter((e) => e.allDay || e.start < end).slice(0, 3);
  if (!tomorrow.length) return null;
  return (
    <div role="group" aria-label={t('today.closingTomorrow')} style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', borderTop: '1px solid var(--cth-line)', margin: '0 14px', padding: '10px 0 12px', fontSize: 12, color: 'var(--cth-ink-2)' }}>
      <span style={partLabel}>{t('today.closingTomorrow')}</span>
      {tomorrow.map((e) => (
        <span key={`${e.accountId}|${e.eventId}`} style={{ display: 'inline-flex', gap: 4, minWidth: 0, maxWidth: 260 }}>
          <span style={{ fontFamily: 'var(--cth-font-mono)', fontWeight: 600, color: 'var(--cth-ink)' }}>{e.allDay ? t('today.allDay') : clockTime(e.start, i18n.language)}</span>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--cth-ink)' }}>{titleOf(e, t)}</span>
        </span>
      ))}
    </div>
  );
}
