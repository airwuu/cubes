import { defineMdastPlugin } from 'satteri';

const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const mermaidBlocks = defineMdastPlugin({
  name: 'mermaid-blocks',
  code(node) {
    if (node.lang !== 'mermaid') return;
    return { type: 'html', value: `<div class="mermaid-diagram"><pre class="mermaid-source">${escape(node.value)}</pre></div>` };
  },
});
