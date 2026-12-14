# On the Line — Sahil Pandey

An interactive, cinematic portfolio: a playable intro ("Ignition"), a showreel, and four
playable levels — eBay (put out the incident), CME Group (market floor), Intel (silicon
inspection), and VIT (Player One arcade) — plus a skills loadout and a figure collection.

Static Next.js 15 export (`output: 'export'`), TypeScript, three.js / React Three Fiber,
GSAP + Lenis, Web Audio. No server required.

## Commands

| | |
|---|---|
| `npm ci` | install the locked dependencies |
| `npm run dev` | development server (`npx next dev -p 3001` for port 3001) |
| `npm run typecheck` | TypeScript check |
| `npm run build` | production build → static site in `out/` |
| `npx serve out` | preview the production build locally |

> Stop the dev server before `npm run build` — both write to `.next/`. If the dev server
> ever shows 500s afterwards: `rm -rf .next && npx next dev -p 3001`.

## Configuration (`.env.local`, read at build time)

- `NEXT_PUBLIC_SITE_URL` — the deployed address, e.g. `https://sahilpandey.dev`. Used for the
  social-share preview (`public/og.jpg`). Set it in your host's environment variables too.
- `NEXT_PUBLIC_GA_ID` — optional Google Analytics 4 Measurement ID (`G-…`). When set, GA4 loads and
  receives custom events: `intro_enter`, `level_complete` (ebay / cme / intel / vit), `sound_toggle`,
  `recruiter_mode`. Résumé downloads and outbound links are tracked by GA4's enhanced measurement.
- Vercel Web Analytics + Speed Insights load automatically on Vercel builds (enable them in the project).
- `PORTFOLIO_PUBLIC_EMAIL` — enables the email/copy controls in Contact. Blank = résumé and
  profile links only.

## Deploy

**Vercel** (recommended): import the repo → framework "Next.js" → add the env vars above →
deploy. `vercel.json` sets long-lived caching for media and security headers.

**Netlify / Cloudflare Pages**: build command `npm run build`, publish directory `out`.
Caching and security headers come from `public/_headers`.

**GitHub Pages / any static host**: upload the contents of `out/`.

## Performance notes

- Fonts are self-hosted via `next/font` (no render-blocking Google request).
- All artwork is WebP (`public/media`, `public/figures`). The `.jpg`/`.png` originals are kept
  only as sources for `scripts/render-reel.sh`; the site never requests them.
- The WebGL world loads after the intro, when the browser is idle; it drops to 1× DPR on
  phones and when frame rate dips, and stops rendering when off-screen.
- The showreel and soundtrack are skipped on data-saver / 2G connections; Recruiter Mode and
  reduced motion get a static, lightweight version of every section.
- Sound: original theme (`public/audio`) + real-time synthesized intro sound design.
  Browsers allow audio only after a click/tap/key; the intro handles that ("tap for sound").

## Regenerating media

`sh scripts/render-reel.sh` rebuilds `public/reel/*` from the artwork and the theme
(needs FFmpeg with libx264 + libaom).
