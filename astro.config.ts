import { mermaidBlocks } from './src/lib/mermaid';
import editor from './src/editor/integration';
import { defineConfig, passthroughImageService } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import { blockExpressiveCode, inlineExpressiveCode } from './src/lib/expressive-code';
import { temmlMath } from './src/lib/math';
import { calloutDirective } from './src/lib/callout';
import { externalLinks } from './src/lib/external-links';
import { headingAnchors } from './src/lib/heading-anchors';

export default defineConfig({
  site: 'https://airwu.dev',
  output: 'static',
  devToolbar: { enabled: false },
  prefetch: { prefetchAll: false },
  compressHTML: true,
  image: { service: passthroughImageService() },
  integrations: [sitemap(), editor()],
  markdown: {
    syntaxHighlight: false,
    processor: satteri({
      features: { directive: true, math: true },
      mdastPlugins: [mermaidBlocks, calloutDirective, inlineExpressiveCode, temmlMath],
      hastPlugins: [externalLinks, blockExpressiveCode, headingAnchors],
    }),
  },
});
