// Guards a publication: `check` before the build, `tag` after a successful
// deploy. Both run inside `npm run deploy`.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))

/** Is `a` a higher version than `b`? Both are x.y.z. */
function higher(a, b) {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number))
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]
  return false
}

/** The version on the site; null before the first publication with a version.json. */
async function live() {
  const host = /"pattern":\s*"([^"]+)"/.exec(readFileSync('wrangler.jsonc', 'utf8'))[1]
  const res = await fetch(`https://${host}/version.json`, { cache: 'no-store' })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`${res.url} answered ${res.status}`)
  return (await res.json()).version
}

function controller() {
  const env = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : ''
  return (process.env.XKYMD_CONTROLLER ?? /^XKYMD_CONTROLLER=["']?([^"'\n]*)/m.exec(env)?.[1])?.trim()
}

if (process.argv[2] === 'check') {
  const problems = []
  const published = await live()
  if (published && !higher(version, published))
    problems.push(`The site already has version ${published}, and package.json says ${version}. Raise it: npm version patch --no-git-tag-version (or minor).`)
  if (!controller()) problems.push('Nobody is named on the privacy pages. Put XKYMD_CONTROLLER="Full name" in .env.local (README, "Settings").')
  if (git('status', '--porcelain')) problems.push('There are changes to commit.')
  if (git('branch', '--show-current') !== 'main') problems.push('The branch is not main.')
  git('fetch', '--quiet', 'origin', 'main')
  if (git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')) problems.push('The last commit is not on GitHub (origin/main).')
  for (const problem of problems) console.error(`✕ ${problem}`)
  if (problems.length) process.exit(1)
  console.log(`Publishing ${version}${published ? ` over ${published}` : ''}.`)
} else if (process.argv[2] === 'tag') {
  git('tag', '-s', `v${version}`, '-m', `XkyMD ${version}`)
  console.log(`Tagged v${version}. Send it to GitHub: git push origin v${version}`)
} else {
  console.error('Use: node scripts/release.mjs check | tag')
  process.exit(1)
}
