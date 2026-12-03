const { test } = require('node:test')
const assert = require('node:assert/strict')
const { buildProjectStatistics } = require('../src/services/projectStatistics')

// Задаємо старі й актуальні версії та звіряємо, які переклади й автори враховані.
test('статистика враховує останні версії, актуальність і авторів поточних перекладів', () => {
  const statistics = buildProjectStatistics({
    locales: [
      { id: 1, code: 'de', name: 'Німецька' },
      { id: 2, code: 'uk', name: 'Українська' }
    ],
    pages: [
      {
        id: 10,
        name: 'Checkout',
        versions: [
          {
            id: 102,
            number: 2,
            name: 'New checkout',
            translationKeys: [
              {
                translations: [
                  {
                    localeId: 1,
                    value: 'Pay',
                    status: 'REVIEWED',
                    currentVersion: 2,
                    versions: [
                      { number: 1, authorId: 7, authorName: 'Ola' },
                      { number: 2, authorId: 8, authorName: 'Max' }
                    ]
                  },
                  {
                    localeId: 2,
                    value: 'Сплатити',
                    status: 'OUTDATED',
                    currentVersion: 1,
                    versions: [{ number: 1, authorId: 7, authorName: 'Ola' }]
                  }
                ]
              },
              {
                translations: [
                  {
                    localeId: 1,
                    value: 'Cancel',
                    status: 'TRANSLATED',
                    currentVersion: 1,
                    versions: [{ number: 1, authorId: 8, authorName: 'Max' }]
                  }
                ]
              }
            ]
          },
          {
            id: 101,
            number: 1,
            translationKeys: [{ translations: [] }, { translations: [] }, { translations: [] }]
          }
        ]
      }
    ]
  })

  assert.deepEqual(statistics.summary, {
    pageCount: 1,
    completedPages: 0,
    keyCount: 2,
    localeCount: 2,
    totalUnits: 4,
    translatedUnits: 2,
    reviewedUnits: 1,
    translationPercent: 50,
    reviewPercent: 25
  })
  assert.equal(statistics.pages[0].versionId, 102)
  assert.equal(statistics.pages[0].completedLocales, 1)
  assert.equal(statistics.locales.find((locale) => locale.code === 'de').translationPercent, 100)
  assert.equal(statistics.locales.find((locale) => locale.code === 'uk').translationPercent, 0)
  assert.deepEqual(
    statistics.contributors.map(({ name, translatedUnits }) => ({ name, translatedUnits })),
    [{ name: 'Max', translatedUnits: 2 }]
  )
})

// Перевіряємо, що відсутність цільових мов не робить сторінку завершеною.
test('проєкт без цільових мов не позначає порожні сторінки завершеними', () => {
  const statistics = buildProjectStatistics({
    locales: [],
    pages: [
      {
        id: 1,
        name: 'Home',
        versions: [{ id: 2, number: 1, translationKeys: [{ translations: [] }] }]
      }
    ]
  })

  assert.equal(statistics.summary.pageCount, 1)
  assert.equal(statistics.summary.completedPages, 0)
  assert.equal(statistics.summary.translationPercent, 0)
})
