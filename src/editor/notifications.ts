let timer: ReturnType<typeof setTimeout> | undefined;
export function notify(message: string, kind: 'success' | 'error' | 'progress' = 'success') {
 const container = document.querySelector('#editor-toasts');
 if (!container) return;
 clearTimeout(timer);
 const toast = document.createElement('div');
 toast.className = 'editor-toast';
 toast.dataset.kind = kind;
 toast.setAttribute('role', kind === 'error' ? 'alert' : 'status');
 const text = document.createElement('span');
 text.textContent = message;
 const dismiss = document.createElement('button');
 dismiss.type = 'button';
 dismiss.textContent = '×';
 dismiss.setAttribute('aria-label', 'Dismiss notification');
 dismiss.onclick = () => { clearTimeout(timer); toast.remove(); };
 toast.append(text, dismiss);
 container.replaceChildren(toast);
 if (kind === 'success') {
  const schedule = () => { clearTimeout(timer); timer = setTimeout(() => toast.remove(), 5000); };
  toast.addEventListener('mouseenter', () => clearTimeout(timer));
  toast.addEventListener('focusin', () => clearTimeout(timer));
  toast.addEventListener('mouseleave', schedule);
  toast.addEventListener('focusout', schedule);
  schedule();
 }
}
