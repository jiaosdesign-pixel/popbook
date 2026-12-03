# Popbook

Send a photo or a line. Get a pop-up book page.

Popbook is a skill for AI agents. You send your agent a photo from your day (or one line about it), and it builds a page of a paper pop-up book you can play with: layers of cut paper stand up from the gutter, a pull-tab slides, a door swings open, a sun-and-moon dial turns day into night, and something in the scene keeps moving on its own. You get one HTML file. Open it, send it, host it anywhere. No server, no install, no network.

I built it for my own site, where the book holds one moment from my week. This is the same engine, packaged for you.

![Pages from Lights Up, a holiday pop-up book made with Popbook, each by day and by night: a house on Christmas Eve with Santa's legs in the chimney, and New Year's Eve over the Bay Bridge with fireworks over the city](docs/pages.jpg)

## Install

Popbook is an [Agent Skill](https://docs.claude.com/en/docs/agents-and-tools/agent-skills/overview): a folder with a `SKILL.md`.

- **Claude Code:** paste this in Terminal:

  ```
  npx degit jiaosdesign-pixel/popbook/popbook ~/.claude/skills/popbook
  ```

  Or, from a clone of this repo: `cp -R popbook ~/.claude/skills/` (it becomes `~/.claude/skills/popbook/`).
- **Claude app:** download [popbook.zip](https://jiao-design.vercel.app/playground/popbook/popbook.zip) (or zip the `popbook/` folder yourself) and add it under Settings, Capabilities, Skills.
- **Other agents:** point yours at `popbook/SKILL.md`.

You need Node 18 or newer. Python 3 with Pillow reads photos and makes the preview card. Playwright, if you have it, lets the agent check its own work in a headless browser.

## Use

Send a photo and a line:

> Morning swim before work. Steam coming off the pool. Nov 6.

Your agent reads the photo, picks pieces from the kit, folds them into a spread, checks it by day and by night, and hands you `book.html` with two caption options. Send another photo next week and it becomes the next page.

A whole book at once (a holiday, a trip) works too: your agent builds the pages side by side and binds them into one file with a dated tab per page. Lights Up, the five pages in the picture above, was made that way.

## What's inside

| Path | What |
|---|---|
| `popbook/SKILL.md` | the instructions your agent follows |
| `popbook/references/kit.md` | every paper piece, its parameters, and the fold-flat rules |
| `popbook/examples/` | worked examples: five scenes from my own book (my words and dates taken out), and the five pages of Lights Up, a holiday book across December, with its captions |
| `popbook/scripts/` | `new.mjs` starts a page, `build.mjs` makes the one HTML file, `check.mjs` tests it in a headless browser (open, then shut), `photo.py` reads a photo's date and colours |
| `popbook/book/` | the pop-up engine (three.js) |
| `popbook/vendor/`, `popbook/fonts/` | three.js and the two typefaces, with their licences |

## What's new

- **Dec 2, 2026 (proposed):** the book rests lighter on fast screens. While nobody touches it, the idle loops (steam, sway, the float) draw at most 60 times a second, even on a 120 Hz display. A touch, a drag or a page turn still runs at full speed. Nothing you can see changes.
- **Dec 2, 2026:** the book closes the way a real one does. Every layer folds flat inside the covers, the lights on a page go out as the cover comes down, and `check.mjs` now closes the book after its shots: anything left standing or still glowing fails the check.

## Credits

Made by [Jiao Shi](https://www.linkedin.com/in/jiaoshi/). Every book drawn by Claude with Claude Code. More on the [Popbook page](https://jiao-design.vercel.app/playground/popbook/).
Built on [three.js](https://threejs.org) (MIT). Type: Alegreya Sans by Huerta Tipográfica and Martian Mono by Evil Martians, both SIL Open Font License 1.1.

## License

MIT for the code and the examples. The fonts keep their own licence (`popbook/fonts/OFL-*.txt`), and three.js keeps its own (`popbook/vendor/three/LICENSE`).
