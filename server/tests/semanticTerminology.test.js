const { test } = require('node:test')
const assert = require('node:assert/strict')
const { rankEntries } = require('../src/services/terminologyCheck')
const { addSemanticRecommendations } = require('../src/services/semanticTerminology')

const source = 'The bank approved the mortgage.'
const entries = [
  {
    id: 1,
    concept: { term: 'bank', definition: 'A financial institution providing loans and deposits.' },
    translation: 'банк',
    example: 'bank account'
  },
  {
    id: 2,
    concept: { term: 'bank', definition: 'The land along the edge of a river or stream.' },
    translation: 'берег',
    example: 'river bank'
  }
]

// Готує оригінал і кандидатів у форматі, який очікує семантична перевірка.
function items(values = entries, text = source) {
  return [{ id: 'test', source: text, matches: rankEntries(text, values) }]
}

// Ці вектори перевіряють правила об'єднання оцінок? Повертає підставні вектори з відомими оцінками схожості замість запуску MiniLM.
function embedWith(scores, observed = []) {
  return async (texts) => {
    observed.push(...texts)
    return new Map(
      [...new Set(texts)].map((text) => {
        if (text === source) return [text, [1, 0]]
        const score = scores[text]
        assert.equal(typeof score, 'number', `Неочікуваний текст: ${text}`)
        return [text, [score, Math.sqrt(1 - score ** 2)]]
      })
    )
  }
}

// Задає близькі бали для прикладів і різні бали для визначень двох значень bank.
function scores() {
  return {
    'bank account': 0.4,
    'river bank': 0.38,
    [entries[0].concept.definition]: 0.9,
    [entries[1].concept.definition]: 0.1
  }
}

// Порівнює дробові оцінки з допуском на округлення.
function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} != ${expected}`)
}

// З прикладами бали надто близькі, а після додавання визначень система має вибрати «банк».
test('визначення розв’язує випадок зі слабким розривом між прикладами', async () => {
  const input = items()
  const baseline = await addSemanticRecommendations(input, {
    useDefinitions: false,
    embed: embedWith(scores())
  })
  const enhanced = await addSemanticRecommendations(input, { embed: embedWith(scores()) })
  assert.equal(baseline[0].matches[0].resolution, 'AMBIGUOUS')
  const match = enhanced[0].matches[0]
  assert.equal(match.chosen.id, 1)
  assert.equal(match.resolution, 'SEMANTIC')
  near(match.candidates[0].exampleSemanticScore, 0.4)
  near(match.candidates[0].definitionSemanticScore, 0.9)
  near(match.candidates[0].semanticScore, 0.65)
  assert.equal(input[0].matches[0].chosen, null)
  assert.equal(input[0].matches[0].candidates[0].semanticScore, undefined)
})

// Перевірка, що за відсутності визначень використовуються ті самі оцінки прикладів.
test('без визначень результат збігається з попереднім методом', async () => {
  const values = entries.map((entry) => ({ ...entry, concept: { term: 'bank' } }))
  const embed = embedWith({ 'bank account': 0.7, 'river bank': 0.2 })
  const baseline = await addSemanticRecommendations(items(values), { useDefinitions: false, embed })
  const enhanced = await addSemanticRecommendations(items(values), { embed })
  assert.deepEqual(enhanced, baseline)
  assert.equal(enhanced[0].matches[0].chosen.id, 1)
  assert.equal(enhanced[0].matches[0].candidates[0].definitionSemanticScore, null)
})

// Прибирає всі приклади й перевіряємо, що вибір можливий лише за визначеннями.
test('визначення може бути єдиним джерелом семантичних даних', async () => {
  const values = entries.map((entry) => ({ ...entry, example: '' }))
  const result = await addSemanticRecommendations(items(values), { embed: embedWith(scores()) })
  const match = result[0].matches[0]
  assert.equal(match.chosen.id, 1)
  assert.equal(match.candidates[0].exampleSemanticScore, null)
  near(match.candidates[0].semanticScore, 0.9)
})

// Передаємо порожнє визначення та перевіряємо, що воно не впливає на бал.
test('порожні визначення не потрапляють до моделі та не знижують оцінку', async () => {
  const values = entries.map((entry) => ({
    ...entry,
    concept: { term: 'bank', definition: ' \n\t ' }
  }))
  const observed = []
  const result = await addSemanticRecommendations(items(values), {
    embed: embedWith({ 'bank account': 0.7, 'river bank': 0.2 }, observed)
  })
  assert.ok(observed.every((text) => text.trim()))
  near(result[0].matches[0].candidates[0].semanticScore, 0.7)
})

// Додаємо приклади й перевіряємо, що їхній середній бал має ту саму вагу, що й визначення.
test('більша кількість прикладів не змінює вагу визначення', async () => {
  const values = entries.map((entry) => ({
    ...entry,
    example: Array(5).fill(entry.example).join('\n')
  }))
  const result = await addSemanticRecommendations(items(values), { embed: embedWith(scores()) })
  near(result[0].matches[0].candidates[0].semanticScore, 0.65)
})

// Вимикаємо визначення й перевіряємо фактичний список текстів для обчислення векторів.
test('режим порівняння не передає визначення до моделі', async () => {
  const observed = []
  await addSemanticRecommendations(items(), {
    useDefinitions: false,
    embed: embedWith(scores(), observed)
  })
  assert.deepEqual(new Set(observed), new Set([source, 'bank account', 'river bank']))
})

// Задаємо достатній лексичний відрив і перевіряємо, що модель навіть не викликається.
test('визначення не скасовує переконливий лексичний вибір', async () => {
  const result = await addSemanticRecommendations(items(entries, 'bank account'), {
    embed: async () => assert.fail('Модель не потрібна для лексичного вибору')
  })
  const match = result[0].matches[0]
  assert.equal(match.chosen.id, 1)
  assert.equal(match.resolution, 'LEXICAL')
  assert.equal(match.candidates[0].semanticScore, null)
})

// Приклади й визначення підтримують різні значення, тому за малого відриву вибору немає.
test('суперечливі джерела не дають рекомендації без достатнього відриву', async () => {
  const values = {
    'bank account': 0.8,
    'river bank': 0.2,
    [entries[0].concept.definition]: 0.2,
    [entries[1].concept.definition]: 0.8
  }
  const result = await addSemanticRecommendations(items(), { embed: embedWith(values) })
  assert.equal(result[0].matches[0].chosen, null)
  assert.equal(result[0].matches[0].resolution, 'AMBIGUOUS')
})

// Навіть за великої переваги відхиляємо кандидата, якщо його власний бал замалий.
test('низька підсумкова подібність не дає рекомендації навіть із великим відривом', async () => {
  const values = {
    'bank account': 0.1,
    'river bank': 0,
    [entries[0].concept.definition]: 0.3,
    [entries[1].concept.definition]: 0
  }
  const result = await addSemanticRecommendations(items(), { embed: embedWith(values) })
  assert.equal(result[0].matches[0].chosen, null)
})

// Без прикладів і визначень очікуємо неоднозначність і відсутність балів.
test('без прикладів і визначень вибір лишається неоднозначним', async () => {
  const values = entries.map((entry) => ({
    ...entry,
    example: '',
    concept: { term: 'bank', definition: '' }
  }))
  const result = await addSemanticRecommendations(items(values), { embed: embedWith({}) })
  assert.equal(result[0].matches[0].chosen, null)
  assert.ok(result[0].matches[0].candidates.every((candidate) => candidate.semanticScore === null))
})

// Імітуємо помилку моделі та перевіряємо, що вона не породжує рекомендацію.
test('недоступність моделі зберігає безпечний лексичний результат', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const result = await addSemanticRecommendations(items(), {
    embed: async () => {
      throw new Error('offline')
    }
  })
  assert.equal(result[0].matches[0].resolution, 'AMBIGUOUS')
  assert.equal(result[0].matches[0].chosen, null)
  assert.equal(warn.mock.calls.length, 1)
})

// Перевіряємо, що два входження слова в одному рядку отримують різний контекст.
test('повторні входження зберігають окремі контексти при додаванні визначень', async () => {
  const text = 'A bank approved the mortgage while flowers grew beside the bank near the river.'
  const input = items(entries, text)
  assert.equal(input[0].matches.length, 2)
  const result = await addSemanticRecommendations(input, {
    embed: async (texts) =>
      new Map(
        [...new Set(texts)].map((value) => {
          const financial = /mortgage|financial|account/u.test(value)
          return [value, financial ? [1, 0] : [0, 1]]
        })
      )
  })
  assert.deepEqual(
    result[0].matches.map((match) => match.chosen.id),
    [1, 2]
  )
  assert.deepEqual(
    result[0].matches.map((match) => match.occurrenceNumber),
    [1, 2]
  )
})

// Для одного слова без уточнень очікуємо відмову від вибору без виклику моделі.
test('сам термін без контексту не дозволяє обрати між поняттями за визначеннями', async () => {
  for (const text of ['Bank', 'BANK!', 'Ｂａｎｋ']) {
    for (const useDefinitions of [false, true]) {
      const result = await addSemanticRecommendations(items(entries, text), {
        useDefinitions,
        embed: async () => assert.fail('Сам термін не містить контексту для моделі')
      })
      assert.equal(result[0].matches[0].chosen, null)
      assert.equal(result[0].matches[0].resolution, 'AMBIGUOUS')
      assert.equal(result[0].matches[0].resolutionReason, 'INSUFFICIENT_CONTEXT')
    }
  }
})
