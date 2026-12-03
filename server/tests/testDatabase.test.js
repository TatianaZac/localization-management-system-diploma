const { test } = require('node:test')
const assert = require('node:assert/strict')
const {
  assertTestDatabaseUrl,
  resolveTestDatabaseUrl,
  getDatabaseName
} = require('../scripts/testDatabase')

// Передаємо адресу звичайної бази й очікуємо, що запобіжник зупинить запуск.
test('запобіжник блокує запуск інтеграційних тестів на звичайній базі', () => {
  assert.throws(
    () => assertTestDatabaseUrl('postgresql://user:secret@localhost/localization_management'),
    /заблоковано/
  )
})

// Звіряємо назву окремої тестової бази та перевіряємо, що вихідна адреса збереглася.
test('тестова адреса виводиться окремо й не змінює адресу вихідної бази', () => {
  const source = 'postgresql://user:secret@localhost:5432/localization_management?schema=public'
  const testUrl = resolveTestDatabaseUrl(source)
  assert.equal(getDatabaseName(source), 'localization_management')
  assert.equal(getDatabaseName(testUrl), 'localization_management_test')
  assert.notEqual(testUrl, source)
  assert.equal(new URL(testUrl).search, '?schema=public')
})
