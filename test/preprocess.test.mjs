import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { embedsToImages, extractFootnotes } from '../src/markdown/preprocess.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const ctx = {
  filePath: join(root, 'posts', 'demo', 'markdown-render-test.md'),
  assetsDir: join(root, 'posts', 'assets'),
}

test('extractFootnotes collects definitions and strips them from the body', () => {
  const body = 'Text with a note.[^a]\n\n[^a]: The note text.\n[^b]: Another note.\n'
  const { cleaned, definitions } = extractFootnotes(body)
  assert.strictEqual(definitions.size, 2)
  assert.strictEqual(definitions.get('a'), 'The note text.')
  assert.strictEqual(definitions.get('b'), 'Another note.')
  assert.ok(!cleaned.includes('[^a]:'))
  assert.ok(!cleaned.includes('[^b]:'))
  assert.ok(cleaned.includes('Text with a note.[^a]'))
})

test('extractFootnotes returns an empty map when there are no definitions', () => {
  const { cleaned, definitions } = extractFootnotes('Plain body.\n')
  assert.strictEqual(definitions.size, 0)
  assert.strictEqual(cleaned, 'Plain body.\n')
})

test('embedsToImages converts an embed to image markdown with alt text', () => {
  assert.strictEqual(embedsToImages('![[demo.png|the demo embed]]', ctx), '![the demo embed](/assets/demo.png)')
})

test('embedsToImages falls back to the file name for a numeric alt', () => {
  assert.strictEqual(embedsToImages('![[demo.png|300]]', ctx), '![demo.png](/assets/demo.png)')
})

test('embedsToImages throws for a missing file in posts/assets', () => {
  assert.throws(() => embedsToImages('![[nope.png|alt]]', ctx), /embed not found/)
})

test('embedsToImages URL-encodes asset names with spaces', () => {
  const assetsDir = mkdtempSync(join(tmpdir(), 'blog-about-assets-'))
  writeFileSync(join(assetsDir, 'my file.png'), 'png')
  const out = embedsToImages('![[my file.png]]', { filePath: 'x.md', assetsDir })
  assert.strictEqual(out, '![my file.png](/assets/my%20file.png)')
})

test('extractFootnotes leaves footnote definitions inside fenced code blocks verbatim', () => {
  const body = 'Text with a note.[^a]\n\n```\n[^a]: inside the fence\n```\n\n[^b]: real definition\n'
  const { cleaned, definitions } = extractFootnotes(body)
  assert.strictEqual(definitions.size, 1)
  assert.strictEqual(definitions.get('b'), 'real definition')
  assert.ok(!definitions.has('a'))
  assert.ok(cleaned.includes('[^a]: inside the fence'))
  assert.ok(!cleaned.includes('[^b]:'))
})

test('extractFootnotes leaves tilde-fenced code blocks untouched', () => {
  const body = '~~~\n[^x]: tilde definition\n~~~\n'
  const { cleaned, definitions } = extractFootnotes(body)
  assert.strictEqual(definitions.size, 0)
  assert.strictEqual(cleaned, body)
})

test('embedsToImages leaves Obsidian embeds inside fenced code blocks verbatim', () => {
  const body = '```\n![[demo.png]]\n```\n\n![[demo.png|top level]]\n'
  const out = embedsToImages(body, ctx)
  assert.ok(out.includes('```\n![[demo.png]]\n```'))
  assert.ok(out.includes('![top level](/assets/demo.png)'))
  assert.ok(!out.includes('![[demo.png|top level]]'))
})
