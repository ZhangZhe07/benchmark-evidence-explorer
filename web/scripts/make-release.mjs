import { createHash } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = new URL('../', import.meta.url)
const output = await build({
  root: fileURLToPath(root),
  configFile: false,
  logLevel: 'error',
  build: {
    lib: { entry: fileURLToPath(new URL('src/release-input.ts', root)), formats: ['es'], fileName: 'release' },
    write: false,
    minify: false,
  },
})
const bundles = Array.isArray(output) ? output : [output]
const chunks = bundles.flatMap(bundle => bundle.output.filter(item => item.type === 'chunk'))
if (chunks.length !== 1) throw new Error('快照生成器应只包含一个模块')
const { createSnapshot } = await import('data:text/javascript;base64,' + Buffer.from(chunks[0].code).toString('base64'))
const snapshot = createSnapshot()

const frozenFiles = new URL('../首轮证据/SHA256.json', root)
const frozen = JSON.parse(await readFile(frozenFiles, 'utf8'))
const inputs = [
  'prepare_data.py', 'scripts/make-release.mjs', 'src/audit.ts', 'src/capability-design.ts', 'src/catalog.ts',
  'src/evidence.generated.json', 'src/experiments.ts', 'src/grader-audit.json', 'src/protocol.ts', 'src/quality-evidence.json',
  'src/quality.ts', 'src/release-input.ts', 'src/tasks.ts', '../校准评测.py', '../复算首轮.py',
  '../首轮证据/SHA256.json', '../首轮证据/复算摘要.json', '../首轮证据/evalplus_results.json',
  ...Object.keys(frozen).map(name => '../首轮证据/' + name),
].sort()
const sha256 = value => createHash('sha256').update(value).digest('hex')
const inputHashes = Object.fromEntries(await Promise.all(inputs.map(async name => [
  name, sha256(await readFile(new URL(name, root))),
])))
const contents = { ...snapshot, inputHashes }
const id = sha256(JSON.stringify(contents))
const target = new URL('src/release.generated.json', root)
const temporary = new URL('src/release.generated.' + process.pid + '.tmp', root)
try {
  await writeFile(temporary, JSON.stringify({ id, ...contents }, null, 2) + '\n', 'utf8')
  await rename(temporary, target)
} finally {
  await rm(temporary, { force: true })
}
console.log('元评测快照 ' + id.slice(0, 12) + ' · ' + snapshot.rankings.length + ' 项 · Grader 抽查 ' +
  snapshot.grading.after + '/' + snapshot.grading.sampleCount)
