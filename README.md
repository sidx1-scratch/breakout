# breakout

A visual systems architecture editor for mapping software systems, infrastructure, and data flows.

**Live demo:** https://breakout-six-rho.vercel.app

breakout is a design and visualization tool — it does not execute workflows or generate application code.

## Features

- **Infinite canvas** with pan, zoom, dot grid, snapping, minimap, and fit-to-view
- **Components** with custom names, descriptions, metadata, colors, icons, and multiple configurable ports
- **Connections** with labels, protocols, descriptions, arrowheads, and straight/curved/elbow routing
- **Nested subsystems** with multi-level breadcrumbs, focused internal canvases, and cross-subsystem connections
- **Library and templates** with search, category filters, drag/drop, and reusable custom component templates
- **Full properties editor** for components, connections, selections, and diagram settings
- **Projects and diagrams** with create, rename, duplicate, delete, switching, autosave, and reload persistence
- **Native JSON** import/export with validation
- **Diagram export** to SVG, high-resolution PNG, and A4 PDF
- **Undo/redo**, multi-select, grouping, duplication, keyboard shortcuts, and outline navigation

Projects are stored locally in the browser using IndexedDB. No account or backend is required.

## Tech stack

- React 19 + TypeScript
- Vite
- React Flow (`@xyflow/react`)
- Zustand
- IndexedDB (`idb`)
- jsPDF

## Development

```bash
npm install
npm run dev
```

Open http://localhost:5173.

## Build

```bash
npm run build
npm run preview
```

## Lint

```bash
npm run lint
```

## Deployment

The production site is hosted on Vercel and deploys automatically from the `main` branch on every push.

- **Production:** https://breakout-six-rho.vercel.app
- **Repository:** https://github.com/sidx1-scratch/breakout

Manual deployments are still available:

```bash
vercel deploy --prod
```

## Project structure

```text
src/
  components/     Canvas, library, properties, dialogs, nodes, edges
  data/           Built-in templates and sample project
  hooks/          Export and other app hooks
  lib/            Graph utilities, persistence, export renderers, project files
  store/          Zustand application store, history, autosave
  types/          Shared TypeScript types
```
