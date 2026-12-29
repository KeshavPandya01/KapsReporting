# Developer news: design

Agreed with the user on 29 December 2026. Working name: "Developer news".

## Why
Developers want to know what happened in tech in the last 24 hours without reading ten sites. Anyone can bring the news; how it is brought is the product.

## What it is
- It opens on today's headlines: what happened, what was affected, and when. Tap one to jump to it.
- A phone-first feed follows. One story fills the screen, swipe for the next.
- Every story answers three questions: what happened, does it affect me, what should I do.
- "Read the breakdown" opens one page: a diagram, what happened at each layer, checks for your own setup, a timeline, what is still unclear, and sources.
- It ends. After the last story: "That's everything for today."

## Look
Dark, code-style type (IBM Plex Mono) with plain type for paragraphs. Red means "this went wrong" or "act now", nothing else. Logos show which technology a story is about. Each diagram draws itself once. No other motion.

Rejected along the way: colourful posters, 3D models, playful interaction.

## Approaches considered
1. Web app installed from the browser. One codebase, no store, instant updates.
2. **Chosen: web app first, packaged for the Play Store later.**
3. Fully native (React Native). Little gain for text and small diagrams, and much more work.

## How it is built
- React, TypeScript and Vite. No server: the app is static files.
- A day's news is one JSON file, `public/content/YYYY-MM-DD.json`. `src/content/schema.ts` defines it and `npm run check:content` refuses anything invalid.
- Diagrams are data, not drawings. Five types: `path`, `tree`, `bars`, `lanes`, `diff`.
- Logos are picked by id (`python`, `npm`, ...) from `src/icons`. An unknown id fails the check.
- A small service worker keeps the last edition readable offline.

## How a story gets made
1. `npm run collect` reads official feeds and saves the last 24 hours to `inbox/`.
2. A writer (Claude, then a person) picks stories and writes them following `docs/editor.md`.
3. `npm run check:content` must pass before anything ships.

## Not in the first version
Accounts, comments, notifications, search, payments, Play Store packaging.

## Still to decide
Name, hosting, who approves each edition, and what time it comes out.
