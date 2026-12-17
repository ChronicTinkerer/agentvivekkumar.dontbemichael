import { useSyncExternalStore } from 'react';
import { todayCardShows, todayHasEvents, type TodayView } from '@shared/todayEvents';

/**
 * The owner's day, shared by the Today card, the next event chip and the
 * closing bar (docs/designs/today-calendar.md, A1). One minute tick: it moves
 * the countdowns and asks main for the view; main reads Google only when its
 * copy is over 15 minutes old or does not cover today and tomorrow. Shared
 * here so the chip keeps working while the Needs you column is closed.
 */
export interface TodaySnapshot { view: TodayView | null; now: number }

const TICK_MS = 60_000;
/** While an account has not been read yet, ask again soon (2A). */
const FIRST_READ_POLL_MS = 3_000;

let snap: TodaySnapshot = { view: null, now: Date.now() };
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let soon: ReturnType<typeof setTimeout> | null = null;
let reads = 0;

function publish(next: Partial<TodaySnapshot>): void {
  snap = { ...snap, ...next };
  for (const l of listeners) l();
}

const waitingFirstRead = (v: TodayView | null): boolean => !!v && v.accounts.some((a) => !a.covered && !a.failure);

/** Asks main for the view now. `wait` waits for a read it starts (the first one, closing time). */
export async function refreshToday(opts: { wait?: boolean; waitMs?: number } = {}): Promise<TodayView | null> {
  if (!window.cth?.todayGet) return null;
  const mine = ++reads;
  try {
    const view = await window.cth.todayGet(opts);
    if (mine === reads) {
      publish({ view: view && Array.isArray(view.accounts) ? view : { accounts: [] }, now: Date.now() });
      if (soon) { clearTimeout(soon); soon = null; }
      if (waitingFirstRead(snap.view) && listeners.size) soon = setTimeout(() => { soon = null; void refreshToday(); }, FIRST_READ_POLL_MS);
    }
    return snap.view;
  } catch { return snap.view; }
}

function start(): void {
  if (timer) return;
  void refreshToday({ wait: true });
  timer = setInterval(() => { publish({ now: Date.now() }); void refreshToday(); }, TICK_MS);
  document.addEventListener('visibilitychange', onVisible);
}

function stop(): void {
  if (timer) { clearInterval(timer); timer = null; }
  if (soon) { clearTimeout(soon); soon = null; }
  document.removeEventListener('visibilitychange', onVisible);
}

function onVisible(): void {
  if (document.visibilityState === 'visible') { publish({ now: Date.now() }); void refreshToday(); }
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  start();
  return () => { listeners.delete(l); if (!listeners.size) stop(); };
}

export function useToday(): TodaySnapshot {
  return useSyncExternalStore(subscribe, () => snap, () => snap);
}

/** The Today card has events to show (todayHasEvents). */
export function useTodayHasEvents(): boolean {
  return useSyncExternalStore(subscribe, () => todayHasEvents(snap.view, snap.now), () => false);
}

/** The Today card shows events or a failed read (todayCardShows). */
export function useTodayCardShows(): boolean {
  return useSyncExternalStore(subscribe, () => todayCardShows(snap.view, snap.now), () => false);
}
