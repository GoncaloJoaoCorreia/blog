import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aboutPage, rssFeed } from '../src/templates.mjs'

const profile = { name: 'Test Person', siteUrl: 'https://example.com', bio: 'A test bio' }

test('rssFeed includes the atom namespace, language, self link and lastBuildDate', () => {
  const feed = rssFeed({ profile, posts: [] })
  assert.ok(feed.includes('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">'))
  assert.ok(feed.includes('<language>en</language>'))
  assert.ok(feed.includes('<atom:link href="https://example.com/rss.xml" rel="self" type="application/rss+xml" />'))
  assert.ok(feed.includes('<lastBuildDate>'))
})

test('rssFeed escapes the site URL in the atom self link', () => {
  const feed = rssFeed({ profile: { ...profile, siteUrl: 'https://example.com/?a=1&b=2' }, posts: [] })
  assert.ok(feed.includes('href="https://example.com/?a=1&amp;b=2/rss.xml"'))
})

test('aboutPage renders the server-side waveform without an inline script', () => {
  const ui = {
    whoami: '$ whoami',
    readBlog: 'read the blog',
    hearNoise: 'hear the noise',
    locationLabel: 'location',
    languagesLabel: 'languages',
    playsLabel: 'plays',
    nowPlayingLabel: 'now playing',
    recentTransmissions: 'transmissions',
    activeRepos: 'repos',
    allRepos: 'all repos',
    latestWriting: 'latest writing',
    allPosts: 'all posts',
  }
  const fullProfile = {
    name: 'Test Person',
    brand: 'test',
    bio: 'A test bio',
    location: 'somewhere',
    languages: 'en',
    plays: 'chess',
    nowPlaying: { title: 'Track', artist: 'Artist', year: '2026' },
  }
  const html = aboutPage({ profile: fullProfile, ui, posts: [], tracks: { tracks: [] }, repos: { repos: [] } })
  assert.ok(html.includes('<div class="waveform" aria-hidden="true">'))
  assert.ok(html.includes('class="wave-bar"'))
  assert.ok(!html.includes('<script>'))
})

test('aboutPage renders repo updated timestamps as time elements with an ISO datetime', () => {
  const ui = {
    whoami: '$ whoami',
    readBlog: 'read the blog',
    hearNoise: 'hear the noise',
    locationLabel: 'location',
    languagesLabel: 'languages',
    playsLabel: 'plays',
    nowPlayingLabel: 'now playing',
    recentTransmissions: 'transmissions',
    activeRepos: 'repos',
    allRepos: 'all repos',
    latestWriting: 'latest writing',
    allPosts: 'all posts',
  }
  const fullProfile = {
    name: 'Test Person',
    brand: 'test',
    bio: 'A test bio',
    location: 'somewhere',
    languages: 'en',
    plays: 'chess',
    nowPlaying: { title: 'Track', artist: 'Artist', year: '2026' },
  }
  const repos = {
    allReposUrl: 'https://github.com/test',
    repos: [
      {
        name: 'demo',
        url: 'https://github.com/test/demo',
        description: 'Demo repo',
        language: 'TypeScript',
        languageColor: '#3178c6',
        commits: 5,
        updatedAt: '2026-12-14T10:00:00.000Z',
      },
    ],
  }
  const html = aboutPage({ profile: fullProfile, ui, posts: [], tracks: { tracks: [] }, repos })
  assert.ok(html.includes('<time class="repo-updated" datetime="2026-12-14T10:00:00.000Z">2026-12-14</time>'))
})
