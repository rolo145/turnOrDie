# Turn or Die

A real-time multiplayer snake game built with Nuxt 3 and Socket.io. Control your snake, collect food, avoid collisions, and dominate the leaderboard in this fast-paced arena battle.

## Features

- **Real-time Multiplayer**: Play with others in real-time using Socket.io
- **Dynamic Gameplay**: Turn left/right and boost your way to victory
- **Power-ups & Effects**:
  - 🌟 Immortality: Temporary invincibility
  - 🐛 Bug: Reverses your controls
  - 🚀 Speed boost: Move faster
  - 🐌 Slow effect: Reduces your speed
- **Visual Polish**:
  - Customizable snake head icons
  - Custom colors for each player
  - Smooth trail rendering with visual effects
  - Minimap for arena overview
  - Grid-based arena
- **Audio System**: Background music and sound effects with toggle controls
- **Leaderboard**: Real-time score tracking
- **Responsive Canvas**: Adapts to any screen size with device pixel ratio support

## Tech Stack

- **Framework**: [Nuxt 4](https://nuxt.com/)
- **UI**: [Nuxt UI](https://ui.nuxt.com/) + [Tailwind CSS 4](https://tailwindcss.com/)
- **Real-time**: [Socket.io](https://socket.io/) (client + server)
- **Language**: TypeScript
- **Runtime**: Node.js

## Prerequisites

- Node.js 18+ or Bun
- npm, pnpm, yarn, or bun

## Setup

Install dependencies:

```bash
npm install
# or
pnpm install
# or
yarn install
# or
bun install
```

## Development

Start the development server on `http://localhost:3000`:

```bash
npm run dev
```

For LAN access (play with others on your network):

```bash
npm run lan
```

This starts the server on `http://0.0.0.0:3001`

## Production

Build the application:

```bash
npm run build
```

Preview production build:

```bash
npm run preview
```

## Game Controls

| Key | Action |
|-----|--------|
| ← / → | Turn left/right |
| Space | Boost (increases speed) |
| Enter | Respawn when dead |
| H | Toggle controls panel |

## Game Mechanics

### Objective
- Grow your snake by collecting food
- Avoid running into other snakes' trails
- Score points to climb the leaderboard

### Snake Behavior
- Your snake continuously moves forward
- Turn left or right to navigate
- Boost consumes score but increases speed (disabled during speed effects)
- Colliding with trails (including your own) kills you

### Power-ups
- **Regular Food**: Standard score points
- **Immortality** (⭐): Makes you invincible for a limited time
- **Bug** (🐛): Reverses your controls temporarily
- **Speed Boost** (🚀): Increases your movement speed
- **Slow** (🐌): Decreases your movement speed

### Death & Respawn
- When you die, you can respawn immediately
- Your score resets on respawn
- Ghost players appear translucent on the leaderboard

## Project Structure

```
turnOrDie/
├── app/
│   ├── components/      # Vue components (GameCanvas, etc.)
│   └── ...
├── server/              # Server-side code including Socket.io logic
├── public/              # Static assets
├── scripts/             # Utility scripts
├── nuxt.config.ts       # Nuxt configuration
├── tailwind.config.ts   # Tailwind CSS configuration
└── package.json         # Dependencies and scripts
```

## Available Scripts

```bash
npm run dev        # Start development server
npm run lan        # Start dev server with LAN access (port 3001)
npm run build      # Build for production
npm run generate   # Generate static site
npm run preview    # Preview production build
```

## Contributing

Feel free to submit issues and enhancement requests.

## License

MIT
