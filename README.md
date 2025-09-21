# ThreeCraft

A small Three.js experiment inspired by Minecraft. It procedurally builds a chunky overworld with custom-made pixel textures, animated water, and basic first-person exploration controls.

## Features

- Procedural heightmap terrain with grasslands, beaches, and cliffs
- Hand-crafted canvas textures for every block type (grass, dirt, stone, sand, wood, leaves)
- Animated translucent water plane with gentle waves and reflections
- Randomly scattered voxel trees to break up the landscape
- Pointer lock controls with WASD movement, jumping, and gravity grounding
- Daylight cycle lighting, volumetric fog, and a gradient skydome

## Getting Started

```bash
npm install
npm run dev
```

The dev server opens automatically. Click the canvas to capture the mouse, then use `WASD` + `Space` to explore.

To create a production build:

```bash
npm run build
```

Built files are emitted to the `dist/` folder.

## Project Structure

- `index.html` – HUD overlay and entry point
- `src/main.js` – renderer setup, controls, animation loop, and lighting
- `src/world.js` – terrain generation, procedural textures, foliage, and water
- `vite.config.js` – Vite configuration for local dev/build

## Notes

- No audio is included per requirement.
- Textures are generated procedurally at runtime via off-screen canvas to avoid external assets.
