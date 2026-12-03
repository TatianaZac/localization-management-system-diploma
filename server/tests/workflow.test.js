// Регресійний сценарій використовує HTTP та завжди прибирає власні тимчасові дані.
const { test } = require('node:test')
require('./helpers/requireTestDatabase')
const prisma = require('../src/prisma')
const { checkWorkflow } = require('../scripts/checkWorkflow')
// Запускаємо наскрізний HTTP-сценарій власника, редактора й рецензента з тестовою базою.
test('повний HTTP-сценарій трьох ролей', async () => {
  try {
    await checkWorkflow()
  } finally {
    await prisma.$disconnect()
  }
})
