# Generative UI
![sidnewby.com](sidnewby.com.png)


A generative UI playground where you spawn interactive tool components on demand. Explore generative UI patterns without AI — just pure component composition.

## Features

- **Component Spawning** — Click to spawn interactive tools or use keyboard shortcuts (1-6)
- **Six Interactive Tools**:
  - **Weather Widget** — Live weather with auto-location detection
  - **Calculator** — Scientific calculator with memory and history
  - **Color Lab** — Color picker with harmony generator and contrast checker
  - **Unit Converter** — Convert between length, weight, temperature, time, data size, and speed
  - **World Clock** — Multi-timezone clocks with analog displays
  - **Markdown Notepad** — Split-view markdown editor with live preview
- **Dynamic Layout** — Responsive grid that adapts to spawned components
- **Instance Management** — Minimize, dismiss, and spawn up to 8 components simultaneously
- **Glassmorphism UI** — Beautiful backdrop blur effects with accent colors

## Tech Stack

- [Next.js 16](https://nextjs.org/) — React framework with App Router
- [React 19](https://react.dev/) — UI library
- [Tailwind CSS v4](https://tailwindcss.com/) — Styling with inline theme configuration
- [TypeScript](https://www.typescriptlang.org/) — Type safety

## Getting Started

```bash
# Install dependencies
npm install
# or
bun install

# Run development server
npm run dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) to view the experiment.

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `1` | Spawn Weather Widget |
| `2` | Spawn Calculator |
| `3` | Spawn Color Lab |
| `4` | Spawn Unit Converter |
| `5` | Spawn World Clock |
| `6` | Spawn Markdown Notepad |
| `Esc` | Dismiss last spawned component |
| `Backspace` | Clear all components |

## Architecture

The experiment demonstrates a modular architecture for generative UI:

- **Tool Registry** — Centralized catalog of available tools with lazy loading
- **Component Palette** — Horizontal scrolling strip for spawning components
- **Canvas** — Dynamic grid that renders active tool instances
- **Tool Card Wrapper** — Consistent container with minimize/close controls
- **Tool Components** — Self-contained widgets with their own state

## License

MIT
