// Which side windows' pages said they are ready (« peek », « peek-1 »…). A page says so once loaded (peekPage.ts
// peek:ready), and that may come before or after the panel learns the window's label, so the panel keeps what it
// heard. A closed window's label is free again (lib.rs side_window takes the first free `peek-N`): forgotten as the
// window closes, or the next window of that name was taken for ready before its page listened, and what the panel sent
// it was lost. Closing a card's window, the next card did not open; a second click did, in « peek-2 » (owner's Mac,
// 2026-12-16).

export class SideReadiness {
  private readonly ready = new Set<string>();
  private readonly waiting = new Map<string, (() => void)[]>();

  /** The window's page said it is ready. */
  said(label: string): void {
    this.ready.add(label);
    const waiters = this.waiting.get(label) ?? [];
    this.waiting.delete(label);
    waiters.forEach((done) => done());
  }

  /** The window is closing: its label will name a new window, whose page has not said anything yet. */
  closed(label: string): void {
    this.ready.delete(label);
  }

  has(label: string): boolean {
    return this.ready.has(label);
  }

  /** Once the window's page said it is ready: true; false when it did not within `timeout` ms (the caller closes
   * that window rather than send it what would be lost). */
  when(label: string, timeout = 5000): Promise<boolean> {
    if (this.ready.has(label)) return Promise.resolve(true);
    return new Promise((done) => {
      const finish = () => done(true);
      this.waiting.set(label, [...(this.waiting.get(label) ?? []), finish]);
      setTimeout(() => done(this.ready.has(label)), timeout);
    });
  }
}
