import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { get } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const port = 20000 + Math.floor(Math.random() * 20000)
const base = `http://localhost:${port}`

const rawStatus = (path) => new Promise((resolve, reject) => {
  const req = get({ host: 'localhost', port, path }, (res) => {
    res.resume()
    resolve(res.statusCode)
  })
  req.on('error', reject)
  req.setTimeout(5000, () => req.destroy(new Error(`timeout on ${path}`)))
})

test('serve.mjs serves dist and rejects traversal and malformed URLs', async (t) => {
  const child = spawn(process.execPath, [join(root, 'src', 'serve.mjs')], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  t.after(() => child.kill())
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('server did not start in time')), 10000)
    child.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('serving')) {
        clearTimeout(timer)
        resolve()
      }
    })
    child.on('exit', () => {
      clearTimeout(timer)
      reject(new Error('server exited before listening'))
    })
  })

  const rss = await fetch(`${base}/rss.xml`, { signal: AbortSignal.timeout(5000) })
  assert.strictEqual(rss.status, 200)

  const dotdot = await rawStatus('/%2e%2e/package.json')
  assert.strictEqual(dotdot, 403)

  const encodedSlash = await rawStatus('/..%2fpackage.json')
  assert.strictEqual(encodedSlash, 403)

  const malformed = await fetch(`${base}/%`, { signal: AbortSignal.timeout(5000) })
  assert.strictEqual(malformed.status, 400)
})
