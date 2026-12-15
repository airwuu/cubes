let queue = Promise.resolve();
let nextId = 0;
const states = new WeakMap<Element, string>();

export function renderDiagrams() {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'default';
  for (const block of document.querySelectorAll<HTMLElement>('.mermaid-diagram')) {
    if (states.get(block) === theme) continue;
    const source = block.querySelector('.mermaid-source')?.textContent;
    if (!source) continue;
    states.set(block, theme);
    queue = queue.then(async () => {
      if (!block.isConnected || states.get(block) !== theme) return;
      const output = document.createElement('div');
      output.className = 'mermaid-output';
      try {
        const { default: mermaid } = await import('mermaid');
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme, suppressErrorRendering: true });
        const { svg } = await mermaid.render(`blog-diagram-${++nextId}`, source);
        if (!block.isConnected || states.get(block) !== theme) return;
        output.innerHTML = svg;
        block.querySelector('.mermaid-source')?.setAttribute('hidden', '');
      } catch (error) {
        output.className = 'mermaid-output mermaid-error';
        output.setAttribute('role', 'status');
        output.textContent = `Could not render diagram: ${error instanceof Error ? error.message : String(error)}`;
        block.querySelector('.mermaid-source')?.removeAttribute('hidden');
      }
      block.querySelector('.mermaid-output')?.remove();
      block.append(output);
    });
  }
}

document.addEventListener('astro:page-load', renderDiagrams);
new MutationObserver(renderDiagrams).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
renderDiagrams();
