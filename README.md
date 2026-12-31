# Kaps Reporting

What happened in tech in the last 24 hours, for developers. A phone-first web app you can install.

```
npm install          # install scripts are turned off in .npmrc
npm run dev          # work on the app
npm test             # unit tests
npm run build        # checks the content and types, then builds to dist/
npm run test:phone   # uses the built app like a phone would (needs Microsoft Edge)
npm run live         # rebuilds the automatic part of the feed, the last 7 days
npm run write        # writes missing breakdowns with Claude, and checks them
npm run collect      # saves the last 24 hours of leads to inbox/
npm run one-file     # packs the app into one HTML file for a quick preview
```

Every story has the same card and the same breakdown page (`src/post.ts`), newest first. Some are written and checked by hand. The rest are put together automatically by `scripts/live.ts` from the sources in `scripts/lib/sources.ts` with no rewriting, from what the source publishes (`scripts/lib/explain.ts`): the attack route from the official severity score, affected versions, outage updates, or the page's own short description.

Optional repository secret `GOATCOUNTER_KEY` (a GoatCounter API key that may only read statistics): shows visits on the monitoring page, inside its locked file.

Optional repository secret `HEALTHCHECK_URL` (a healthchecks.io ping address): sends an email when no refresh has worked for a while.

`.github/workflows/live.yml` runs about every 2 hours. `timer.yml` is the scheduler: it waits 115 minutes and starts a refresh, which starts the timer again when it ends. The wait is a repository setting (Settings, Environments, `refresh-timer`, Wait timer). GitHub's own schedule is the backup. Each refresh works like this: it collects the news, writes up to 25 missing breakdowns, and puts the site on GitHub Pages. To turn it on: push to a public GitHub repository, then set Settings, Pages, Source to "GitHub Actions". Breakdowns need one repository secret, `CLAUDE_CODE_OAUTH_TOKEN` (from `claude setup-token`) or `ANTHROPIC_API_KEY`. Without it the site still updates, with short news stories.

The writer (`scripts/write.ts`) gives Claude the article and no tools, so an article can't make it do anything. A second pass compares every breakdown with its article. Unsupported claims are corrected once, and if any remain the story stays short. GitHub pauses scheduled jobs after 60 days without a commit.

People can save stories (kept on their own device) and share them. Each story gets a small page in `dist/s/`, so chat apps show its headline. Shared links work for 60 days.

A day's written stories are one file in `public/content/`. See `docs/editor.md` for how to write one, and `docs/design.md` for why things are the way they are.

Logos come from Devicon (MIT) and Simple Icons (CC0), line icons from Lucide (ISC), fonts are IBM Plex (OFL). Logos are trademarks of their owners and only show what a story is about.

Browse shows only stories this device hasn't shown before (`src/seen.ts`): half a second on screen, or opening the breakdown, counts as seen. Home, Search and Saved always show everything.

## Desktop widget (Windows)

A small window for the desktop. It stays quiet until you ask, then shows the five most important stories of the last 24 hours and can read them aloud.

```
powershell -ExecutionPolicy Bypass -File widget\setup.ps1   # needs Python 3 and Node; makes a desktop shortcut, Ctrl+Alt+N
node tests/widget.mjs                                        # tests its screen (after npm run widget)
widget\.venv\Scripts\python -m unittest discover widget      # tests its Windows side
```

`src/brief.ts` picks the stories with fixed rules: the kind of event, whether to act now, how widely used the product is, the severity score, the Hacker News points, the number of outlets and the age. At most 3 are about security. `src/widget/` is the screen, and `widget/app.py` is the window and the voice (the one built into Windows, offline). It reads the news from the live site. Other programs on the computer can ask it to `show`, `read` or `stop` over the named pipe `kaps-reporting-widget`; JARVIS does this for "tell me the news".
