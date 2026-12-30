import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'

const readContent = (root, name) => parse(readFileSync(join(root, 'content', `${name}.yaml`), 'utf8'))

export const loadContent = (root) => ({
  profile: readContent(root, 'profile'),
  contact: readContent(root, 'contact'),
  tracks: readContent(root, 'tracks'),
  repos: readContent(root, 'repos'),
  ui: readContent(root, 'ui'),
  licenses: readContent(root, 'licenses'),
})
