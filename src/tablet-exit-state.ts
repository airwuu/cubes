/** Scroll distance is independent of the camera's opening animation. */
export class TabletExitState {
  progress = 0;
  phase: 'idle' | 'charging' | 'draining' | 'closing' = 'idle';
  private lastInput = 0;
  private heldProgress = 0;

  reset() {
    this.progress = this.heldProgress = 0;
    this.phase = 'idle';
  }

  advance(now: number) {
    if (this.phase === 'closing' || this.phase === 'idle') return;
    const elapsed = now - this.lastInput - 400;
    if (elapsed < 0) return;
    this.phase = 'draining';
    this.progress = this.heldProgress * Math.max(0, 1 - elapsed / 300);
    if (this.progress === 0) this.reset();
  }

  input(delta: number, now: number) {
    if (this.phase === 'closing') return;
    if (delta >= 0) { this.reset(); return; }
    this.advance(now);
    // Large wheel deltas and clustered momentum events must not commit a close.
    // Limit each event to 8%, and sustained input to 100% per second. A pause
    // cannot bank time: even the first event after a pause contributes at most 8%.
    const budget = this.phase === 'idle' ? 48 : Math.min(48, Math.max(0, now - this.lastInput) * .6);
    const distance = Math.min(-delta, budget);
    this.progress = Math.min(1, this.progress + distance / 250);
    this.heldProgress = this.progress;
    this.lastInput = now;
    this.phase = this.progress === 1 ? 'closing' : 'charging';
  }
}
