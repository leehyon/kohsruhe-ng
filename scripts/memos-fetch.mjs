// Reads the memos that should be published to the Moments column from the Memos instance and reports what the
// site would show. Nothing is published by this script: it only reads, and only the records that pass all three
// rules (top level, public, tagged) are listed. The rules live in worker/moments.mjs, shared with the Worker
// and the vite dev endpoint so the three cannot drift apart.
//
// Configuration comes from the environment, or from ~/.config/kohsruhe/memos.env (override with MEMOS_ENV_FILE):
//   MEMOS_BASE_URL    default https://memos.kohsruhe.com
//   MEMOS_TOKEN       personal access token, optional: without it only public records are visible
//   MEMOS_PUBLISH_TAG default kohsruhe
//   MEMOS_PAGE_SIZE   default 50
//
// Run by hand: node scripts/memos-fetch.mjs [--json out.json]
import fs from 'node:fs'

import { ENV_FILE, memosConfigFromEnv } from './memos-env.mjs'
import {
  fetchPublishedMoments, listMemos, publishFilter,
} from '../worker/moments.mjs'

const config = memosConfigFromEnv()
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : ''
const oneLine = (text, width = 70) => {
  const flat = (text ?? '').replace(/\s+/g, ' ').trim()
  return flat.length > width ? `${flat.slice(0, width)}…` : flat
}

console.log(`Memos      ${config.baseUrl}`)
console.log(`Token      ${config.token ? 'Bearer (from env)' : 'none, public records only'}`)
console.log(`Publish    ${publishFilter(config.tag)}`)
console.log(`Env file   ${fs.existsSync(ENV_FILE) ? ENV_FILE : '(not found, environment only)'}`)

let published
try {
  published = await fetchPublishedMoments(config)
} catch (e) {
  console.error(`fetch failed: ${e.message}`)
  process.exit(1)
}

console.log(`\n${published.length} record(s) pass the publish rules\n`)
for (const moment of published) {
  console.log(`  ${moment.createdAt.slice(0, 19).replace('T', ' ')}  ${moment.id}`)
  console.log(`      ${oneLine(moment.text)}`)
}

// Diagnostics: what a reader would see but must not publish, and what the author tagged but kept private.
const publicAll = await listMemos(config, 'parent == null && visibility == "PUBLIC"')
const taggedPrivate = config.token
  ? await listMemos(config, `parent == null && "${config.tag}" in tags && visibility != "PUBLIC"`)
  : []

console.log(`\ndiagnostics`)
console.log(`  public top-level records: ${publicAll.length}`)
console.log(`  public but without #${config.tag}: ${publicAll.filter(record => !(record.tags ?? []).includes(config.tag)).length}`)
console.log(`  tagged #${config.tag} but not public: ${taggedPrivate.length}` + (config.token ? '' : ' (needs a token to see)'))
for (const memo of taggedPrivate)
  console.log(`      ${(memo.createTime ?? '').slice(0, 19).replace('T', ' ')}  ${memo.visibility ?? 'PRIVATE'}  ${memo.name ?? ''}`)

if (jsonOut) {
  fs.writeFileSync(jsonOut, `${JSON.stringify(published, null, 2)}\n`)
  console.log(`\nwrote ${published.length} record(s) to ${jsonOut}`)
}
