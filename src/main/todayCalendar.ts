/**
 * The owner's Today card data (docs/designs/today-calendar.md, A1): one copy
 * per Google account with Calendar, in memory only. The window asks once a
 * minute; a copy over 15 minutes old, or not covering today and tomorrow, is
 * read again. One read at a time; a request during a read runs one more after
 * it. A Google account change (signed in again, Calendar lost, removed) is
 * seen on the next ask, so no settings hook is needed.
 *
 * Network and 5xx failures retry on the next minute and show their line only
 * after two in a row, so the usual reconnect after waking never flashes one.
 * Nothing here is written to disk or logged beyond fixed words.
 */
import type { GoogleAccount } from '../shared/google';
import { dayStart, type TodayAccount, type TodayView } from '../shared/todayEvents';
import type { TodayCalendarEntry, TodayReadResult } from './google';

export const TODAY_STALE_MS = 15 * 60_000;
export const TODAY_RETRY_MS = 60_000;
export const TODAY_LIST_MS = 60 * 60_000;
export const TODAY_DEADLINE_MS = 60_000;
/** Network failures in a row before the card says so. */
export const TODAY_QUIET_FAILURES = 2;

export interface TodayCalendarDeps {
  /** Every Google account in config, any status. */
  accounts: () => GoogleAccount[];
  read: (account: GoogleAccount, opts: { from: number; to: number; calendars?: TodayCalendarEntry[]; readCalendars?: boolean }) => Promise<TodayReadResult>;
  /** Whether a needs attention account's line offers Sign in again. */
  signInHelps: (account: GoogleAccount) => boolean;
  now?: () => number;
  /** Fixed words only. */
  log?: (line: string) => void;
  deadlineMs?: number;
}

interface Copy {
  sig: string;
  rows: TodayAccount['rows'];
  covered?: { from: number; to: number };
  readAt?: number;
  triedAt?: number;
  /** The last read failed, and how. */
  failed?: { kind: 'auth' | 'network' | 'other'; signIn: boolean; inARow: number };
  cutShort?: boolean;
  calendars?: TodayCalendarEntry[];
  calendarsAt?: number;
}

const hasCalendar = (a: GoogleAccount): boolean => a.services.includes('calendar');
const sigOf = (a: GoogleAccount): string => `${a.status}|${a.services.join(',')}|${a.updatedAt}`;

export class TodayCalendar {
  private copies = new Map<string, Copy>();
  private running: Promise<void> | null = null;
  private again = false;

  constructor(private deps: TodayCalendarDeps) {}

  private now(): number { return (this.deps.now ?? Date.now)(); }

  /** Accounts the card covers, in config order, with copies matched to config. */
  private sync(): GoogleAccount[] {
    const list = this.deps.accounts().filter(hasCalendar);
    const ids = new Set(list.map((a) => a.id));
    for (const id of [...this.copies.keys()]) if (!ids.has(id)) this.copies.delete(id);
    for (const a of list) {
      const sig = sigOf(a);
      const cur = this.copies.get(a.id);
      if (!cur) this.copies.set(a.id, { sig, rows: [] });
      else if (cur.sig !== sig) {
        // The account changed (a new sign in, a refusal): keep the last list
        // for the card (F1) but read it again, calendar list included.
        this.copies.set(a.id, { ...cur, sig, readAt: undefined, triedAt: undefined, failed: undefined, calendars: undefined, calendarsAt: undefined });
      }
    }
    return list;
  }

  /** Whether a connected account's copy should be read now. */
  private due(c: Copy, now: number): boolean {
    const from = dayStart(now, 0), to = dayStart(now, 2);
    if (c.failed) {
      const wait = c.failed.kind === 'network' ? TODAY_RETRY_MS : TODAY_STALE_MS;
      return now - (c.triedAt ?? 0) >= wait;
    }
    if (!c.readAt || !c.covered) return true;
    if (c.covered.from > from || c.covered.to < to) return true;
    return now - c.readAt >= TODAY_STALE_MS;
  }

  /** The view for the window. Starts a read when a copy is due; `wait` waits for it, up to `waitMs`. */
  async get(opts: { wait?: boolean; waitMs?: number } = {}): Promise<TodayView> {
    const list = this.sync();
    const now = this.now();
    if (list.some((a) => a.status === 'connected' && this.due(this.copies.get(a.id) as Copy, now))) this.kick();
    if (opts.wait && this.running) {
      let timer: NodeJS.Timeout | undefined;
      await Promise.race([this.running, new Promise<void>((r) => { timer = setTimeout(r, opts.waitMs ?? 15_000); })]);
      if (timer) clearTimeout(timer);
    }
    return this.view();
  }

  /** What the card shows from the copies as they are. */
  view(): TodayView {
    const accounts: TodayAccount[] = [];
    for (const a of this.deps.accounts().filter(hasCalendar)) {
      const c = this.copies.get(a.id);
      const out: TodayAccount = { accountId: a.id, email: a.email, rows: c?.rows ?? [] };
      if (c?.covered) out.covered = c.covered;
      if (c?.cutShort) out.cutShort = true;
      if (a.status !== 'connected') out.failure = { signIn: this.deps.signInHelps(a) };
      else if (c?.failed && (c.failed.kind !== 'network' || c.failed.inARow >= TODAY_QUIET_FAILURES)) out.failure = { signIn: c.failed.signIn };
      accounts.push(out);
    }
    return { accounts };
  }

  /** Starts a read, or asks the one running to go again when it ends. */
  private kick(): void {
    if (this.running) { this.again = true; return; }
    this.running = this.readDue().finally(() => {
      this.running = null;
      if (this.again) { this.again = false; void this.get(); }
    });
  }

  private async readDue(): Promise<void> {
    const now = this.now();
    const from = dayStart(now, 0), to = dayStart(now, 2);
    const due = this.sync().filter((a) => a.status === 'connected' && this.due(this.copies.get(a.id) as Copy, now));
    if (!due.length) return;
    const pending = new Set(due.map((a) => a.id));
    // Set once the deadline passes: a slow read that answers later never lands
    // over a newer one (one read at a time).
    let over = false;
    const one = async (a: GoogleAccount): Promise<void> => {
      const c = this.copies.get(a.id);
      const readCalendars = !c?.calendars || now - (c.calendarsAt ?? 0) >= TODAY_LIST_MS;
      let res: TodayReadResult;
      try { res = await this.deps.read(a, { from, to, calendars: c?.calendars, readCalendars }); } catch { res = { ok: false, kind: 'other', signIn: false }; }
      if (over) return;
      pending.delete(a.id);
      this.land(a, res, from, to);
    };
    let timer: NodeJS.Timeout | undefined;
    await Promise.race([Promise.all(due.map(one)), new Promise<void>((r) => { timer = setTimeout(r, this.deps.deadlineMs ?? TODAY_DEADLINE_MS); })]);
    if (timer) clearTimeout(timer);
    over = true;
    // Past the deadline: the slow ones count as a network failure this time.
    for (const id of pending) {
      const a = due.find((x) => x.id === id);
      if (a) this.land(a, { ok: false, kind: 'network', signIn: false }, from, to);
    }
  }

  /** A read result lands, only for an account still in config with Calendar and unchanged. */
  private land(a: GoogleAccount, res: TodayReadResult, from: number, to: number): void {
    const cur = this.deps.accounts().find((x) => x.id === a.id);
    const c = this.copies.get(a.id);
    if (!cur || !hasCalendar(cur) || !c || c.sig !== sigOf(a)) return;
    const now = this.now();
    if (res.ok) {
      if (c.failed && c.failed.inARow >= TODAY_QUIET_FAILURES) this.deps.log?.('today: read works again');
      if (res.cutShort && !c.cutShort) this.deps.log?.('today: cut short');
      this.copies.set(a.id, {
        sig: c.sig, rows: res.rows, covered: { from, to }, readAt: now, triedAt: now, cutShort: res.cutShort,
        calendars: res.calendars, calendarsAt: res.calendarsRead ? now : c.calendarsAt
      });
      return;
    }
    const inARow = (c.failed?.inARow ?? 0) + 1;
    if (res.kind !== 'network' || inARow === TODAY_QUIET_FAILURES) this.deps.log?.(`today: read failed (${res.kind})`);
    this.copies.set(a.id, { ...c, triedAt: now, failed: { kind: res.kind, signIn: res.signIn, inARow }, ...(res.calendars ? { calendars: res.calendars } : {}) });
  }

  /** For tests: resolves when the read running now (and any it queued) is done. */
  async settle(): Promise<void> {
    while (this.running) await this.running;
  }
}
