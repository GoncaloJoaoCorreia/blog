import { createInterface } from 'node:readline'

const clientId = process.env.SPOTIFY_CLIENT_ID
const clientSecret = process.env.SPOTIFY_CLIENT_SECRET
if (!clientId || !clientSecret) {
  console.error('Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET first.')
  process.exit(1)
}

const redirectUri = 'http://127.0.0.1:8888/callback'
const authorizeUrl = `https://accounts.spotify.com/authorize?response_type=code&client_id=${clientId}&scope=user-top-read&redirect_uri=${encodeURIComponent(redirectUri)}`

console.log('1. In your Spotify app settings, add this redirect URI:', redirectUri)
console.log('2. Open this URL in a browser and authorize:')
console.log(authorizeUrl)

const rl = createInterface({ input: process.stdin, output: process.stdout })
const answer = await new Promise((resolve) => rl.question('3. Paste the full redirect URL you were sent to: ', resolve))
rl.close()

const code = new URL(answer.trim()).searchParams.get('code')
if (!code) {
  console.error('No code found in the pasted URL.')
  process.exit(1)
}

const res = await fetch('https://accounts.spotify.com/api/token', {
  method: 'POST',
  headers: {
    Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
    'Content-Type': 'application/x-www-form-urlencoded',
  },
  body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri }),
})
if (!res.ok) {
  console.error(`Token exchange failed: ${res.status}`)
  process.exit(1)
}
const { refresh_token: refreshToken } = await res.json()
console.log('4. Add this as the SPOTIFY_REFRESH_TOKEN secret in the GitHub repo settings:')
console.log(refreshToken)
