Personal webside and blog. Plain Javascript with a NodeJS buildscript.

## Build & Run - Local dev

```bash
npm run build:drafts && npm run serve
```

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
