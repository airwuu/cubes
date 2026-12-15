export function initDivider() {
 const panes = document.querySelector<HTMLElement>('.workspace-panes')!;
 const divider = document.querySelector<HTMLElement>('.editor-divider')!;
 let share = 0.5;
 try {
  const saved = Number(localStorage.getItem('editor-split'));
  if (saved >= 0.25 && saved <= 0.75) share = saved;
 } catch {}
 const apply = () => {
  const available = panes.clientWidth - 12;
  if (available < 720) return;
  const minimum = Math.max(0.25, 360 / available);
  const actual = Math.max(minimum, Math.min(1 - minimum, share));
  panes.style.setProperty('--writer-share', `${actual * available}px`);
  divider.setAttribute('aria-valuemin', String(Math.ceil(minimum * 100)));
  divider.setAttribute('aria-valuemax', String(Math.floor((1 - minimum) * 100)));
  divider.setAttribute('aria-valuenow', String(Math.round(actual * 100)));
  divider.setAttribute('aria-valuetext', `Writer ${Math.round(actual * 100)}%, preview ${Math.round((1 - actual) * 100)}%`);
 };
 const update = (value: number) => {
  const minimum = Math.max(0.25, 360 / Math.max(720, panes.clientWidth - 12));
  share = Math.max(minimum, Math.min(1 - minimum, value));
  apply();
 };
 const save = () => { try { localStorage.setItem('editor-split', String(share)); } catch {} };
 let dragging = false;
 divider.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  event.preventDefault();
  dragging = true;
  divider.focus();
  divider.setPointerCapture(event.pointerId);
  document.body.classList.add('resizing');
 });
 divider.addEventListener('pointermove', event => {
  if (!dragging) return;
  update((event.clientX - panes.getBoundingClientRect().left - 6) / (panes.clientWidth - 12));
 });
 const finish = () => {
  dragging = false;
  document.body.classList.remove('resizing');
  save();
 };
 divider.addEventListener('pointerup', finish);
 divider.addEventListener('pointercancel', finish);
 divider.addEventListener('lostpointercapture', finish);
 divider.addEventListener('dblclick', () => { update(0.5); save(); });
 divider.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const current = Number(divider.getAttribute('aria-valuenow')) / 100;
  update(event.key === 'Home' ? 0.25 : event.key === 'End' ? 0.75 : current + (event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 0.1 : 0.02));
  save();
 });
 const observer = new ResizeObserver(apply);
 observer.observe(panes);
 apply();
 document.addEventListener('astro:before-swap', () => { observer.disconnect(); document.body.classList.remove('resizing'); }, {once:true});
}
