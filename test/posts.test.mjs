import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { loadPosts } from '../src/posts.mjs'

const writePost = (dir, folder, name, frontmatter) => {
  mkdirSync(join(dir, folder), { recursive: true })
  writeFileSync(join(dir, folder, name), `---\n${frontmatter}---\n\nBody.\n`)
}

const makeFixture = () => {
  const dir = mkdtempSync(join(tmpdir(), 'blog-about-posts-'))
  mkdirSync(join(dir, 'assets'), { recursive: true })
  writeFileSync(join(dir, 'assets', 'ignored.md'), '---\ntitle: Ignored\ndate: 2026-01-01\n---\n')
  writePost(dir, 'alpha', 'older.md', 'title: Older post\ndate: 2025-01-02\n')
  writePost(dir, 'alpha', 'middle.md', 'title: Middle post\ndate: 2026-01-15\nstandfirst: Middle standfirst\n')
  writePost(dir, 'beta', 'newer.md', 'title: Newer post\ndate: 2026-03-04\nstandfirst: Newer standfirst\nsoundtrack: some track\ndraft: true\nreadingTime: 4\n')
  return dir
}

const makeErrorFixture = (frontmatter) => {
  const dir = mkdtempSync(join(tmpdir(), 'blog-about-posts-err-'))
  writePost(dir, 'cat', 'bad.md', frontmatter)
  return dir
}

test('loadPosts sorts posts by date descending and maps slug and folder', () => {
  const posts = loadPosts(makeFixture())
  assert.deepStrictEqual(posts.map((p) => p.slug), ['newer', 'middle', 'older'])
  assert.deepStrictEqual(posts.map((p) => p.folder), ['beta', 'alpha', 'alpha'])
  assert.deepStrictEqual(posts.map((p) => p.date), ['2026-03-04', '2026-01-15', '2025-01-02'])
})

test('loadPosts applies defaults for optional frontmatter', () => {
  const posts = loadPosts(makeFixture())
  const older = posts.find((p) => p.slug === 'older')
  assert.strictEqual(older.standfirst, '')
  assert.strictEqual(older.soundtrack, null)
  const wordCount = 'Body.'.split(/\s+/).filter(Boolean).length
  assert.strictEqual(older.readingTime, Math.max(1, Math.ceil(wordCount / 200)))
  assert.strictEqual(older.draft, false)
})

test('loadPosts auto-computes readingTime from the body word count when omitted', () => {
  const dir = mkdtempSync(join(tmpdir(), 'blog-about-posts-rt-'))
  mkdirSync(join(dir, 'cat'), { recursive: true })
  const words = Array.from({ length: 450 }, (_, i) => `word${i}`).join(' ')
  writeFileSync(join(dir, 'cat', 'long.md'), `---\ntitle: Long post\ndate: 2026-01-01\n---\n\n${words}\n`)
  const posts = loadPosts(dir)
  assert.strictEqual(posts.length, 1)
  assert.ok(Number.isInteger(posts[0].readingTime))
  assert.ok(posts[0].readingTime >= 1)
  assert.strictEqual(posts[0].readingTime, Math.max(1, Math.ceil(450 / 200)))
})

test('loadPosts preserves standfirst, soundtrack, draft and readingTime', () => {
  const posts = loadPosts(makeFixture())
  const newer = posts.find((p) => p.slug === 'newer')
  assert.strictEqual(newer.standfirst, 'Newer standfirst')
  assert.strictEqual(newer.soundtrack, 'some track')
  assert.strictEqual(newer.draft, true)
  assert.strictEqual(newer.readingTime, 4)
})

test('loadPosts skips the assets directory', () => {
  const posts = loadPosts(makeFixture())
  assert.strictEqual(posts.length, 3)
  assert.ok(posts.every((p) => p.folder !== 'assets'))
})

test('loadPosts returns an empty array for a missing directory', () => {
  assert.deepStrictEqual(loadPosts(join(tmpdir(), 'blog-about-no-such-dir')), [])
})

test('loadPosts throws when title is missing', () => {
  assert.throws(() => loadPosts(makeErrorFixture('date: 2026-01-01\n')), /frontmatter "title" is required/)
})

test('loadPosts throws when date is missing', () => {
  assert.throws(() => loadPosts(makeErrorFixture('title: No date\n')), /frontmatter "date" is required/)
})

test('loadPosts throws for readingTime 0', () => {
  assert.throws(() => loadPosts(makeErrorFixture('title: X\ndate: 2026-01-01\nreadingTime: 0\n')), /readingTime/)
})

test('loadPosts throws for a non-integer readingTime', () => {
  assert.throws(() => loadPosts(makeErrorFixture('title: X\ndate: 2026-01-01\nreadingTime: 2.5\n')), /readingTime/)
})

test('loadPosts throws for an invalid date', () => {
  assert.throws(() => loadPosts(makeErrorFixture('title: X\ndate: not a date\n')), /invalid date/)
})

test('loadPosts throws on duplicate slugs across folders', () => {
  const dir = mkdtempSync(join(tmpdir(), 'blog-about-posts-dup-'))
  writePost(dir, 'alpha', 'same.md', 'title: First\ndate: 2026-01-01\n')
  writePost(dir, 'beta', 'same.md', 'title: Second\ndate: 2026-01-02\n')
  assert.throws(() => loadPosts(dir), /duplicate post slug "same"/)
})

test('loadPosts parses a date-only frontmatter string as UTC', () => {
  const dir = mkdtempSync(join(tmpdir(), 'blog-about-posts-date-'))
  writePost(dir, 'cat', 'iso.md', 'title: ISO date\ndate: "2026-12-14"\n')
  const posts = loadPosts(dir)
  assert.strictEqual(posts.length, 1)
  assert.strictEqual(posts[0].date, '2026-12-14')
})
