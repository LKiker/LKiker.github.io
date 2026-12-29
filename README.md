# Landrey Kiker — Portfolio

A personal portfolio that looks like a CRT television. The screen is the site: point and click on it, or use the buttons and knobs on the set. Built with Astro.

**Live site:** [https://lkiker.github.io](https://lkiker.github.io)

## Pages

- **`/`** is the TV, with channels for home, projects, skills, contact and picture setup. Picture setup switches each screen effect on or off and explains how it works. Phones get a simple scrolling page here instead.
- **`/simple/`** is that same easy-reading page at any screen size.
- **`/ripple/`** is a playable 2D and 3D water ripple simulation.

## How the TV works

Everything is in `src/scripts/crt/`:

- `screens.ts` draws each channel as a flat picture on a 2D canvas, with help from `ui.ts`.
- `tube.ts` passes that picture to WebGL2 shaders, which add afterglow, bloom, curved glass, scanlines, phosphor stripes, grain and the plastic surround.
- `main.ts` runs the loop and lays real links and buttons over the picture, so the mouse, keyboard and screen readers work normally.
- `frame.ts` runs a live website on the screen, for projects with an `embed` address.
- `ripple.ts` runs the ripple simulation on the screen, in 2D and 3D.
- `clips.ts` lists the picture or video for each project.

## Editing content

- Projects: `src/data/projects.ts`, plus an entry in `clips.ts` for the picture.
- Skills: `src/data/skills.ts`.

## Tech

[Astro](https://astro.build), TypeScript, WebGL2, [three.js](https://threejs.org) (3D ripple view only), VT323 and Zilla Slab fonts. Hosted on GitHub Pages through GitHub Actions.
