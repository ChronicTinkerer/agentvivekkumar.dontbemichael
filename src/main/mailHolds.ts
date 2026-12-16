/**
 * Keeps the flagged emails that hold replies (shared/mailHolds.ts) in the
 * office's data folder, so a restart never lets a held reply through.
 */
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { heldBy, withFlagged, type FlaggedEmail, type OutgoingShape } from '../shared/mailHolds';

export interface MailHoldDeps {
  path: string;
  now?: () => number;
  /** Tells a member its reply was released. */
  tell?: (agentId: string, subject: string, body: string) => void;
  /** Michael's current name. */
  michael?: () => string;
}

export class MailHoldStore {
  private list: FlaggedEmail[] = [];
  private loaded = false;
  constructor(private readonly deps: MailHoldDeps) {}

  private now(): number { return (this.deps.now ?? Date.now)(); }

  private load(): void {
    if (this.loaded) return;
    try {
      const raw = JSON.parse(readFileSync(this.deps.path, 'utf8')) as { flagged?: unknown };
      if (Array.isArray(raw.flagged)) {
        this.list = raw.flagged.filter((f): f is FlaggedEmail => !!f && typeof f === 'object'
          && typeof (f as FlaggedEmail).mailbox === 'string' && typeof (f as FlaggedEmail).id === 'string' && typeof (f as FlaggedEmail).at === 'number');
      }
    } catch { /* no file yet */ }
    this.loaded = true;
  }

  private save(): void {
    const tmp = `${this.deps.path}.tmp`;
    writeFileSync(tmp, JSON.stringify({ flagged: this.list }, null, 2), { mode: 0o600 });
    renameSync(tmp, this.deps.path);
  }

  /** An email a member read had lines aimed at an AI. */
  flagged(f: Omit<FlaggedEmail, 'at'>): void {
    this.load();
    this.list = withFlagged(this.list, { ...f, at: this.now() });
    this.save();
  }

  /** The flagged email holding this send, or null to send. `first` is true
   *  the first time this member is held by it, so Michael is told once. */
  check(agentId: string, out: OutgoingShape): { held: FlaggedEmail; first: boolean } | null {
    this.load();
    const f = heldBy(this.list, out, this.now());
    if (!f) return null;
    const first = !f.heldFor?.includes(agentId);
    if (first) {
      f.heldFor = [...(f.heldFor ?? []), agentId];
      try { this.save(); } catch { /* the hold stands */ }
    }
    return { held: { ...f }, first };
  }

  /** Michael's release: replies to it go from now on. Returns the members told. */
  release(mailbox: string, id: string, why: string): { found: boolean; told: string[] } {
    this.load();
    const f = this.list.find((x) => x.mailbox === mailbox && x.id === id);
    if (!f) return { found: false, told: [] };
    f.releasedAt = this.now();
    this.save();
    const told = f.heldFor ?? [];
    for (const agentId of told) {
      try {
        this.deps.tell?.(agentId, 'Reply released', `${this.deps.michael?.() ?? 'Michael'} released your reply about the email${f.from ? ` from ${f.from}` : ''}${f.subject ? ` (subject ${JSON.stringify(f.subject.slice(0, 120))})` : ''}. You can send it now.${why ? ` Their note: ${why.slice(0, 500)}` : ''}`);
      } catch { /* the release stands */ }
    }
    return { found: true, told };
  }
}
