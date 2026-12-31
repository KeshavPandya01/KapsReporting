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
"Covers", chosen by the user on 31 December 2026. Dark ground, IBM Plex Sans for all reading, IBM Plex Mono only for the name and for code.

- **Covers.** Every story has a picture the app draws itself (`src/art.ts`), from its topic and logo. The drawing means something: a wall with a brick missing (vulnerability), a group of infected packages (malware), rings broken open (breach), uptime bars that drop (outage), steps up (release), a field of dots (AI), contour lines (research), lines of print (other news). A story always gets the same drawing. It is used when a story has no picture of its own.
- **Pictures** (user's wish, 31 December 2026). A story shows the picture its own source offers for link previews, loaded from the source and labelled with its name. We never copy or edit it. Logos, small or upright pictures and banners used on several stories are refused (`pictured` in `scripts/lib/explain.ts`), and a picture that doesn't load becomes our drawing.
- **Stock photos.** A story whose source has no usable picture gets a free photo that fits its topic, stored in the app and labelled "Stock photo" (`src/stock.ts`, sources in `src/stock/SOURCES.md`). The app's own drawing only shows when that fails too.
- **In Browse** the picture is shown whole at the top of the card. Under the facts come "Does it affect me?", "What should I do?" and the first steps of what happened, as many as fit the screen, so a tall phone has no empty space.
- **Swipe sideways** to move between Home, Browse, Search and Saved.
- **Colour is the topic**, never decoration. Reds for security, orange for outages, blue for releases, teal for AI, green for research, grey for the rest. Each topic has a deep ground, two quiet tones and one bright part.
- **One large cover** on Home, for the newest story. All other stories have the same small one.
- **On a Browse card** the words keep their size and the cover takes the space that is left. The diagram is on the breakdown page.
- **Motion:** the bright part switches on when a card arrives, and a diagram draws itself once. Nothing else moves by itself.

Rejected along the way: 3D models, playful interaction, code-style type for headlines.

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
