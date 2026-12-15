cubes

Write diagrams in fenced `mermaid` blocks. In writer mode (`npm run dev`, then
`/__editor/`), use the **Diagram** toolbar button or `/` insert menu for a starter.
Diagrams render in the live preview and published posts, with light/dark themes.

```mermaid
flowchart LR
    A[Write] --> B[Preview]
    B --> C[Publish]
```

Mermaid loads only when a page contains a diagram. Rendering requires JavaScript;
the diagram source remains readable if JavaScript is disabled.
