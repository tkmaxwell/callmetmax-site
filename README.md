# callmetmax-site

My personal website — a landing spot for a few things I care about: the music I return to, the
books I finish, the trips I remember, and the work I do.

🌐 **Live at [tkmaxwell.com](https://tkmaxwell.com)**

## Sections

- **Home** — intro plus a "Currently" box (what I'm reading, listening to, and reading on the web).
- **Music & Books** — year-by-year favorites (2020–2026): an album list (ranked, except 2026) with Spotify links
  and a Spotify playlist embed, plus fiction/non-fiction picks with cover art.
- **Travel** — trips captured on video, each linking out to YouTube.
- **Professional** — where I've worked and the kinds of projects I've been involved in.

## Tech stack

- **[Astro](https://astro.build)** — a static-site framework that ships zero JavaScript by default,
  so the site is fast and mostly plain HTML + CSS.
- **Vercel** — hosting. Every push to the `main` branch automatically builds and deploys the live site.
- No CSS framework — styling is hand-written, themed from CSS custom properties (see the `:root`
  block in `src/layouts/BaseLayout.astro`; change `--accent` to re-theme the whole site).

## Running it locally

All commands run from the project root:

| Command             | Action                                             |
| :------------------ | :------------------------------------------------- |
| `npm install`       | Install dependencies                               |
| `npm run dev`       | Start the local dev server at `localhost:4321`     |
| `npm run build`     | Build the production site to `./dist/`             |
| `npm run preview`   | Preview the production build locally               |

## Project structure

```text
src/
├── layouts/
│   └── BaseLayout.astro     # shared shell: <head>, nav, and all global CSS
├── pages/                   # one file per URL
│   ├── index.astro          # home page ("/")
│   ├── music-books/         # hub + a dynamic [year] page
│   ├── travel/
│   └── work/
└── data/
    └── music-books/         # per-year album/book data (generated — see below)
content/                     # source CSVs for Music & Books
public/                      # images and static assets served as-is
generate-music-books.mjs     # turns the CSVs into src/data/music-books/*.js
```

## Updating the Music & Books data

The per-year data files in `src/data/music-books/` are **generated**, not edited by hand. To change
albums, books, or playlists:

1. Edit the source CSVs in `content/` (`Albums.csv`, `Books.csv`, `Playlists.csv`).
2. Regenerate the data files:

   ```sh
   node generate-music-books.mjs
   ```

3. Check the result locally with `npm run dev`, then commit and push.

## Deploying

There's no manual deploy step. Pushing to `main` triggers Vercel to build and publish the live site:

```sh
git add <files>
git commit -m "Describe what changed"
git push
```
