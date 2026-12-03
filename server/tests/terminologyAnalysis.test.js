const { test } = require('node:test')
const assert = require('node:assert/strict')
const prismaPath = require.resolve('../src/prisma')
const semanticPath = require.resolve('../src/services/semanticTerminology')
const semantic = require(semanticPath)

const entries = [
  {
    id: 1,
    concept: { term: 'bank', definition: 'A financial institution.' },
    translation: 'банк',
    example: 'bank account'
  },
  {
    id: 2,
    concept: { term: 'bank', definition: 'Land along a river.' },
    translation: 'берег',
    example: 'river bank'
  }
]
require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: {
    locale: { findFirst: async () => ({ id: 2, isSource: false }) },
    glossaryEntry: {
      findMany: async (query) => {
        assert.deepEqual(query.include, { concept: true })
        return entries
      }
    }
  }
}
require.cache[semanticPath].exports = {
  ...semantic,
  addSemanticRecommendations: (items) =>
    semantic.addSemanticRecommendations(items, {
      embed: async (texts) =>
        new Map(
          texts.map((text) => {
            const score =
              text === 'The bank approved the mortgage.'
                ? 1
                : text === entries[0].concept.definition
                  ? 0.912345
                  : text === entries[0].example
                    ? 0.4
                    : 0.1
            return [text, [score, Math.sqrt(1 - score ** 2)]]
          })
        )
    })
}
const { analyzeTerminologyContexts } = require('../src/controllers/terminologyController')
require.cache[semanticPath].exports = semantic

// Викликає обробник аналізу напряму з підставними даними й повертає тіло відповіді.
async function analyze(text) {
  let response
  await analyzeTerminologyContexts(
    {
      params: { projectId: '1' },
      projectLocaleIds: [2],
      body: { localeCode: 'uk', sources: [{ id: 'source', text }] }
    },
    {
      json: (body) => {
        response = body
      }
    },
    (error) => {
      throw error
    }
  )
  return response.items[0].matches[0]
}

// Звіряємо запропонований варіант і всі три бали: за приклади, за визначення та підсумковий.
test('API повертає окремі оцінки прикладів і визначення та їхню спільну рекомендацію', async () => {
  const match = await analyze('The bank approved the mortgage.')
  assert.equal(match.recommendedEntryId, 1)
  assert.equal(match.resolution, 'SEMANTIC')
  assert.equal(match.candidates[0].exampleSemanticScore, 0.4)
  assert.equal(match.candidates[0].definitionSemanticScore, 0.9123)
  assert.equal(match.candidates[0].semanticScore, 0.6562)
})

// Для Bank без уточнень очікуємо причину відмови та порожні оцінки.
test('API повідомляє про відсутність контексту без вигаданих семантичних балів', async () => {
  const match = await analyze('Bank')
  assert.equal(match.recommendedEntryId, null)
  assert.equal(match.resolution, 'AMBIGUOUS')
  assert.equal(match.resolutionReason, 'INSUFFICIENT_CONTEXT')
  assert.ok(match.candidates.every((candidate) => candidate.semanticScore === null))
})

// Коли лексичних збігів достатньо, API повертає вибір без семантичних балів.
test('API зберігає лексичні рекомендації та порожні семантичні оцінки', async () => {
  const match = await analyze('bank account')
  assert.equal(match.recommendedEntryId, 1)
  assert.equal(match.resolution, 'LEXICAL')
  assert.equal(match.resolutionReason, null)
  assert.ok(match.candidates.every((candidate) => candidate.definitionSemanticScore === null))
})
