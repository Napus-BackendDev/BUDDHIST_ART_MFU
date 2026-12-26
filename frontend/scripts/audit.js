// npm audit for the packages that reach visitors. Findings listed in audit-exceptions.json have a written reason
// and an end date; every other High or Critical finding fails the build.
const { spawnSync } = require('child_process')
const exceptions = require('./audit-exceptions.json')

const run = spawnSync('npm audit --omit=dev --json', { shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
const report = JSON.parse(run.stdout)
if (!report.vulnerabilities) {
  console.error('npm audit gave no result:', run.stdout.slice(0, 500), run.stderr)
  process.exit(1)
}
const today = new Date().toISOString().slice(0, 10)
let failed = false
Object.values(report.vulnerabilities).forEach(({ name, via }) => via.forEach(finding => {
  if (typeof finding === 'string' || !['high', 'critical'].includes(finding.severity)) return
  const allowed = exceptions.find(item => item.advisory === finding.url.split('/').pop() && item.package === name && item.until >= today)
  console.log(`${allowed ? 'explained' : 'NEW      '} ${finding.severity} ${name}: ${finding.title} ${finding.url}`)
  if (!allowed) failed = true
}))
if (!failed) console.log('No unexplained High or Critical finding.')
process.exit(failed ? 1 : 0)
