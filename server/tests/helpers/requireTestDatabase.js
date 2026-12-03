// Цей модуль має завантажуватися до Prisma в кожному інтеграційному тесті.
require('dotenv').config({ quiet: true })
const { assertTestDatabaseUrl } = require('../../scripts/testDatabase')

assertTestDatabaseUrl(process.env.DATABASE_URL)
