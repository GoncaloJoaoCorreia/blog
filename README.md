Personal webside and blog. Plain Javascript with a NodeJS buildscript.

## Build & Run - Local dev

```bash
npm run build:drafts && npm run serve
```

## Static content
### YAML content files
This site uses YAML files for static strings.

| Content File   | What it's for                                |
|----------------|----------------------------------------------|
| `profile.yaml` | Site and personal identity                   |
| `contact.yaml` | Footer contact block                         |
| `ui.yaml`      | All UI strings                               |
| `licenses.yaml` | License presets for the post `license` property |
| `tracks.yaml`  | Tracks list for a future music section (TBD) |
| `repos.yaml`   | Active repos section                         |

### Blog articles
Articles are [Obsidian](https://obsidian.md/)-style markdown, placed in the `posts` folder. Sub folders are rendered as categories in the blog section navigation bar.
Image assets should be placed in the `posts/assets` folder, which gets copied to `dist/` at build time.

> [!NOTE]
> Articles marked as drafts are not published.

Post frontmatter takes `title` and `date` (required) plus optional `standfirst`, `soundtrack`, `draft`, `readingTime` and `license`; `readingTime` is auto-computed from the body word count (200 words per minute, minimum 1) when omitted.

`license` declares the article's license and is rendered at the bottom of the post. Set it to a known id from `content/licenses.yaml` (`license: cc-by-sa`), add overrides (`license: { id: cc-by-sa, note: … }`), or declare a fully custom license (`license: { name: …, url: … }`). Omit it to render no license line.

Articles are rendered to HTML using [marked]( https://marked.js.org) + [marked-highlight](https://github.com/markedjs/marked-highlight) + [KaTeX](https://katex.org). Custom marked extensions used to support certain Obsidian-style elements: callout blocks, highlights, footnotes, math, and timelines.

> [!CAUTION]
> The sister repo [obsidian-timeline](https://github.com/GoncaloJoaoCorreia/obsidian-timeline) implements an Obsidian plugin to preview the same timeline block rendered by the `marked` extension bundled here.
> Changes to the extension that change the rendered component should also be reflected in the Obsidian plugin.

## Dynamic content
[`update-activity.js`](./scripts/update-activity.mjs) updates the "now playing" and "active repos" sections by querying the Github and Spotify APIs.
Runs in a scheduled weekly workflow [`update-activity.yml`](.github/workflows/update-activity.yml) which directly updates `main`.

### Spotify API auth
[`spotify-auth.js`](./scripts/spotify-auth.mjs) is a helper script meant to generate the Spotify token needed by the workflow. For secret rotation, run locally and follow the steps.

```bash
SPOTIFY_CLIENT_ID=... SPOTIFY_CLIENT_SECRET=... node scripts/spotify-auth.js
```

## Deployment
Hosted on 🇪🇺 as `goncalo.statichost.eu`. See [`statichost.yml`](./statichost.yml) for details.

Deploys on every push to `main` through [`trigger-build.yml`](.github/workflows/trigger-build.yml).

## License
All code in this repo is released to the public domain under the [Unlicense](https://unlicense.org).

Each article declares its own license in its frontmatter `license` property (everything on this site uses CC0 1.0); see `content/licenses.yaml` for the known presets.