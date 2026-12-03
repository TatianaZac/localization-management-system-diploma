const { test } = require('node:test')
const assert = require('node:assert/strict')

// Порівнюємо той самий термін у різному регістрі та перевіряємо, що частина іншого слова не збігається.
test('зіставлення термінів враховує регістр, Unicode і межі слів', async () => {
  const {
    applyTerminologyAnalysis,
    matchesGlossaryTerm: matches,
    rankGlossaryMatches
  } = await import('../../client/src/utils/glossary.js')
  assert.equal(matches('Please SIGN IN now.', 'Sign in'), true)
  assert.equal(matches('category', 'cat'), false)
  assert.equal(matches('Увійти зараз', 'увійти'), true)
  assert.equal(matches('Вхідний', 'вхід'), false)
  assert.equal(matches('Use C++ here', 'C++'), true)
  assert.equal(matches('account.addresses.add', 'Account'), true)

  const entries = [
    {
      id: 1,
      conceptId: 10,
      status: 'APPROVED',
      term: 'order',
      translation: 'замовлення',
      example: 'Your order has been shipped'
    },
    {
      id: 2,
      conceptId: 20,
      status: 'APPROVED',
      term: 'order',
      translation: 'порядок',
      example: 'Put items in the correct order'
    }
  ]
  const recommended = rankGlossaryMatches('The order was shipped', entries)
  assert.equal(recommended[0].recommended.translation, 'замовлення')
  assert.equal(recommended[0].ambiguous, false)
  const ambiguous = rankGlossaryMatches('Check the order', entries)
  assert.equal(ambiguous[0].recommended, null)
  assert.equal(ambiguous[0].ambiguous, true)

  const resolvedByMeaning = applyTerminologyAnalysis(ambiguous, {
    matches: [
      {
        key: ambiguous[0].key,
        recommendedEntryId: 1,
        resolution: 'SEMANTIC',
        candidates: [
          { entryId: 1, lexicalScore: 0, semanticScore: 0.51 },
          { entryId: 2, lexicalScore: 0, semanticScore: 0.33 }
        ]
      }
    ]
  })
  assert.equal(resolvedByMeaning[0].recommended.translation, 'замовлення')
  assert.equal(resolvedByMeaning[0].resolvedSemantically, true)
  assert.equal(resolvedByMeaning[0].ambiguous, false)

  const repeated = rankGlossaryMatches('Order the items in the order shown', [
    {
      ...entries[0],
      translation: 'упорядкуйте',
      example: 'Order the items alphabetically'
    },
    {
      ...entries[1],
      translation: 'порядок',
      example: 'Use the order shown'
    }
  ])
  assert.equal(repeated.length, 2)
  assert.equal(repeated[0].recommended.translation, 'упорядкуйте')
  assert.equal(repeated[1].recommended.translation, 'порядок')
  assert.deepEqual(
    repeated.map((match) => [match.occurrenceNumber, match.occurrenceCount]),
    [
      [1, 2],
      [2, 2]
    ]
  )

  const { buildMergeComparison } = await import('../../client/src/utils/mergeComparison.js')
  const projectVersion = (translation) => ({
    translationKeys: [
      {
        key: 'checkout.order',
        sourceTexts: [{ value: 'Your order was shipped', isCurrent: true }],
        translations: [
          {
            locale: { code: 'uk' },
            value: translation,
            status: 'TRANSLATED',
            versions: []
          }
        ]
      }
    ]
  })
  const comparison = buildMergeComparison(
    projectVersion('Ваше замовлення відправлено'),
    projectVersion('Ваш порядок відправлено'),
    'uk',
    entries.map((entry) => ({ ...entry, locale: { code: 'uk' } }))
  )
  assert.equal(comparison[0].targetTerminology.compliant, true)
  assert.equal(comparison[0].incomingTerminology.warnings[0].translation, 'замовлення')
  assert.equal(comparison[0].terminologyConflict, true)
})
