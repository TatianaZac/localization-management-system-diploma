// Готує окрему PostgreSQL-базу, застосовує міграції та запускає лише інтеграційні тести.
const path = require('node:path')
const { spawn } = require('node:child_process')
const { Client } = require('pg')
const { resolveTestDatabaseUrl, assertTestDatabaseUrl, getDatabaseName } = require('./testDatabase')

require('dotenv').config({ quiet: true })

function run(command, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env, stdio: 'inherit' })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      if (code === 0) resolve()
      else reject(new Error(`${path.basename(command)} завершився з кодом ${code ?? signal}`))
    })
  })
}

async function createDatabaseIfMissing(sourceUrl, testUrl) {
  const targetName = assertTestDatabaseUrl(testUrl)
  const maintenanceUrl = new URL(sourceUrl)
  maintenanceUrl.pathname = '/postgres'
  const client = new Client({ connectionString: maintenanceUrl.toString() })
  await client.connect()
  try {
    const existing = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      targetName
    ])
    if (existing.rowCount) return false
    const identifier = '"' + targetName.replaceAll('"', '""') + '"'
    await client.query(`CREATE DATABASE ${identifier}`)
    return true
  } finally {
    await client.end()
  }
}

async function resetTestDatabase(testUrl) {
  assertTestDatabaseUrl(testUrl)
  const client = new Client({ connectionString: testUrl })
  await client.connect()
  try {
    const tables = await client.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
    )
    if (!tables.rows.length) return
    const identifiers = tables.rows.map(
      ({ tablename }) => '"' + tablename.replaceAll('"', '""') + '"'
    )
    await client.query(`TRUNCATE TABLE ${identifiers.join(', ')} RESTART IDENTITY CASCADE`)
  } finally {
    await client.end()
  }
}

async function main() {
  const sourceUrl = process.env.DATABASE_URL
  if (!sourceUrl) throw new Error('DATABASE_URL is not configured')
  const testUrl = resolveTestDatabaseUrl(sourceUrl, process.env.TEST_DATABASE_URL)
  const created = await createDatabaseIfMissing(sourceUrl, testUrl)
  const env = {
    ...process.env,
    DATABASE_URL: testUrl,
    NODE_ENV: 'test',
    DOTENV_CONFIG_QUIET: 'true',
    NODE_NO_WARNINGS: '1',
    PRISMA_HIDE_UPDATE_MESSAGE: 'true'
  }
  console.log(`${created ? 'Створено' : 'Використано'} ізольовану базу ${getDatabaseName(testUrl)}`)
  const prismaCli = path.join(__dirname, '..', 'node_modules', 'prisma', 'build', 'index.js')
  await run(process.execPath, [prismaCli, 'migrate', 'deploy'], env)
  await resetTestDatabase(testUrl)
  await run(
    process.execPath,
    [
      '--test',
      '--test-concurrency=1',
      'tests/glossary.test.js',
      'tests/mergeVersions.test.js',
      'tests/pageVersions.test.js',
      'tests/workflow.test.js'
    ],
    env
  )
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
