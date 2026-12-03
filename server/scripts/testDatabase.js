// Спільні запобіжники не дозволяють інтеграційним тестам працювати з демонстраційною БД.
function getDatabaseName(connectionString) {
  const url = new URL(connectionString)
  return decodeURIComponent(url.pathname.replace(/^\//, ''))
}

function isTestDatabaseName(name) {
  return /(^|[_-])test($|[_-])/i.test(name)
}

function assertTestDatabaseUrl(connectionString) {
  if (!connectionString) throw new Error('DATABASE_URL is not configured')
  const name = getDatabaseName(connectionString)
  if (!name || !isTestDatabaseName(name)) {
    throw new Error(
      `Інтеграційні тести заблоковано: база "${name || '<empty>'}" не має позначки test`
    )
  }
  return name
}

function resolveTestDatabaseUrl(sourceConnectionString, explicitTestConnectionString) {
  const source = new URL(sourceConnectionString)
  const target = explicitTestConnectionString
    ? new URL(explicitTestConnectionString)
    : new URL(sourceConnectionString)
  if (!explicitTestConnectionString) {
    const sourceName = getDatabaseName(sourceConnectionString)
    target.pathname = `/${encodeURIComponent(sourceName + '_test')}`
  }
  if (target.toString() === source.toString()) {
    throw new Error('TEST_DATABASE_URL має відрізнятися від DATABASE_URL')
  }
  assertTestDatabaseUrl(target.toString())
  return target.toString()
}

module.exports = {
  getDatabaseName,
  isTestDatabaseName,
  assertTestDatabaseUrl,
  resolveTestDatabaseUrl
}
