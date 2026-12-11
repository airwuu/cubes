/** Direct manipulation of the app card inside the tablet's fixed bezel. */
export function initializeHomeBar(screen: HTMLElement, signal: AbortSignal, prepare: () => void, exit: () => Promise<void>) {
 const bar = screen.querySelector<HTMLElement>('.tablet-home-bar');
 if (!bar) return;
 const desktop = matchMedia('(min-width: 701px) and (hover: hover) and (pointer: fine)');
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 let pointer: number | undefined;
 let startY = 0, distance = 0, previousY = 0, previousTime = 0, velocity = 0;
 let moved = false, busy = false, frame = 0;
 const paint = (amount: number) => {
  const progress = Math.min(1, amount / Math.min(360, screen.clientHeight * .6));
  screen.style.setProperty('--home-lift', `${-amount * .55}px`);
  screen.style.setProperty('--home-bar-lift', `${-amount * .55}px`);
  screen.style.setProperty('--home-scale', String(1 - progress * .38));
  screen.style.setProperty('--home-radius', `${progress * 32}px`);
  screen.style.setProperty('--home-chrome', String(1 - progress));
  screen.dispatchEvent(new Event('reader:paint'));
 };
 const clear = () => {
  screen.classList.remove('home-gesture', 'home-dragging');
  for (const name of ['--home-lift', '--home-bar-lift', '--home-scale', '--home-radius', '--home-chrome', '--home-opacity', '--home-origin']) screen.style.removeProperty(name);
 };
 const settle = (commit: boolean) => {
  if (busy) return;
  busy = true;
  screen.classList.remove('home-dragging');
  const from = reduced.matches ? 0 : distance, started = performance.now();
  const releaseScale = 1 - Math.min(1, from / Math.min(360, screen.clientHeight * .6)) * .38;
  if (commit) {
   // Move the transform origin to the card's center without changing its position.
   paint(from);
   screen.style.setProperty('--home-origin', '50% 50%');
   const cardHeight = screen.querySelector<HTMLElement>('.journal-shell')?.offsetHeight ?? screen.clientHeight;
   screen.style.setProperty('--home-lift', `${-from * .55 + cardHeight * (1 - releaseScale) / 2}px`);
  }
  const tick = (now: number) => {
   const t = reduced.matches ? 1 : Math.min(1, (now - started) / (commit ? 160 : 320));
   const ease = commit ? 1 - (1 - t) ** 3 : 1 - Math.exp(-7 * t) * Math.cos(8 * t);
   if (commit) {
    screen.style.setProperty('--home-scale', String(releaseScale * (1 - .12 * ease)));
    screen.style.setProperty('--home-opacity', String(1 - ease));
    screen.style.setProperty('--home-chrome', String((1 - ease) * (1 - Math.min(1, from / 360))));
    screen.dispatchEvent(new Event('reader:paint'));
   } else paint(t === 1 ? 0 : from * (1 - ease));
   if (t < 1) frame = requestAnimationFrame(tick);
   else if (commit) void exit().finally(() => { if (!signal.aborted) { clear(); busy = false; } });
   else { clear(); busy = false; }
  };
  frame = requestAnimationFrame(tick);
 };
 const cancel = () => {
  if (pointer === undefined) return;
  const id = pointer; pointer = undefined;
  if (bar.hasPointerCapture(id)) bar.releasePointerCapture(id);
  settle(false);
 };
 bar.addEventListener('dragstart', event => event.preventDefault(), { signal });
 bar.addEventListener('pointerdown', event => {
  if (!desktop.matches || event.button !== 0 || !event.isPrimary || busy) return;
  event.preventDefault();
  pointer = event.pointerId; startY = previousY = event.clientY;
  previousTime = performance.now(); distance = velocity = 0; moved = false;
  bar.setPointerCapture(pointer);
  screen.classList.add('home-gesture', 'home-dragging');
  prepare();
 }, { signal });
 bar.addEventListener('pointermove', event => {
  if (event.pointerId !== pointer) return;
  const now = performance.now();
  velocity = (previousY - event.clientY) / Math.max(1, now - previousTime);
  previousY = event.clientY; previousTime = now;
  distance = Math.max(0, startY - event.clientY);
  moved ||= Math.abs(startY - event.clientY) > 5;
  paint(reduced.matches ? 0 : distance);
 }, { signal });
 bar.addEventListener('pointerup', event => {
  if (event.pointerId !== pointer) return;
  pointer = undefined; bar.releasePointerCapture(event.pointerId);
  const flick = performance.now() - previousTime < 100 && velocity > .5 && distance > 24;
  settle(moved && (distance > Math.min(140, screen.clientHeight * .2) || flick));
 }, { signal });
 bar.addEventListener('lostpointercapture', cancel, { signal });
 bar.addEventListener('pointercancel', cancel, { signal });
 window.addEventListener('blur', cancel, { signal });
 desktop.addEventListener('change', cancel, { signal });
 bar.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); cancel(); } }, { signal });
 // Suppress the click emitted after pointer release; only the gesture can exit.
 bar.addEventListener('click', event => event.preventDefault(), { signal });
 signal.addEventListener('abort', () => { cancelAnimationFrame(frame); clear(); }, { once: true });
}
