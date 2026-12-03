// Семантичний рівень використовується лише тоді, коли детермінованих балів недостатньо.
const path = require('node:path')

const MODEL_NAME = 'Xenova/all-MiniLM-L6-v2'
const MIN_SIMILARITY = 0.3
const MIN_MARGIN = 0.06
const MAX_CACHE_SIZE = 2000

let extractorPromise = null
const embeddingCache = new Map()

function exampleLines(entry) {
  return (entry.example ?? '')
    .split(/\r?\n/gu)
    .map((value) => value.trim())
    .filter(Boolean)
}

function conceptDefinition(entry, useDefinitions) {
  return useDefinitions ? (entry.concept?.definition ?? '').trim() : ''
}

function hasContextBeyondTerm(context, term) {
  const normalize = (text) =>
    (text ?? '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}_]+/gu, ' ')
      .trim()
  return normalize(context) !== normalize(term)
}

function occurrenceContext(source, match) {
  if ((match.occurrenceCount ?? 1) === 1 || !match.range) return source
  const normalized = (source ?? '').normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim()
  const tokens = [...normalized.matchAll(/\S+/gu)].map((token) => ({
    value: token[0],
    start: token.index,
    end: token.index + token[0].length
  }))
  const occurrenceIndex = tokens.findIndex(
    (token) => token.start < match.range.end && token.end > match.range.start
  )
  if (occurrenceIndex < 0) return source
  return tokens
    .slice(Math.max(0, occurrenceIndex - 4), occurrenceIndex + 5)
    .map(({ value }) => value)
    .join(' ')
}

async function getExtractor() {
  if (!extractorPromise) {
    extractorPromise = import('@huggingface/transformers')
      .then(async ({ env, pipeline }) => {
        env.cacheDir = path.resolve(__dirname, '../../.cache/transformers')
        return pipeline('feature-extraction', MODEL_NAME, { dtype: 'q8' })
      })
      .catch((error) => {
        extractorPromise = null
        throw error
      })
  }
  return extractorPromise
}

function rememberEmbedding(text, embedding) {
  if (embeddingCache.size >= MAX_CACHE_SIZE) {
    embeddingCache.delete(embeddingCache.keys().next().value)
  }
  embeddingCache.set(text, embedding)
}

async function embedTexts(texts) {
  const unique = [...new Set(texts.filter(Boolean))]
  const embeddings = new Map(
    unique
      .filter((text) => embeddingCache.has(text))
      .map((text) => [text, embeddingCache.get(text)])
  )
  const missing = unique.filter((text) => !embeddingCache.has(text))
  if (missing.length) {
    const extractor = await getExtractor()
    const output = await extractor(missing, { pooling: 'mean', normalize: true })
    const dimensions = output.dims.at(-1)
    missing.forEach((text, index) => {
      const start = index * dimensions
      const embedding = Float32Array.from(output.data.slice(start, start + dimensions))
      embeddings.set(text, embedding)
      rememberEmbedding(text, embedding)
    })
  }
  return embeddings
}

function cosine(left, right) {
  let value = 0
  for (let index = 0; index < left.length; index += 1) value += left[index] * right[index]
  return value
}

function decorateResolvedMatch(match) {
  return {
    ...match,
    resolution: match.chosen ? (match.candidates.length === 1 ? 'SINGLE' : 'LEXICAL') : 'AMBIGUOUS',
    resolutionReason: null,
    candidates: match.candidates.map((candidate) => ({
      ...candidate,
      semanticScore: null,
      exampleSemanticScore: null,
      definitionSemanticScore: null
    }))
  }
}

// useDefinitions=false вимикає нове джерело; requireContext=false відтворює стару
// поведінку для терміна без контексту. Обидва параметри потрібні для експерименту.
// embed дозволяє перевіряти правила вибору незалежно від доступності моделі.
async function addSemanticRecommendations(
  items,
  { useDefinitions = true, requireContext = true, embed = embedTexts } = {}
) {
  const prepared = items.map((item) => ({
    ...item,
    matches: item.matches.map(decorateResolvedMatch)
  }))
  const unresolved = prepared.flatMap((item) =>
    item.matches
      .filter((match) => !match.chosen && match.candidates.length > 1)
      .flatMap((match) => {
        const context = occurrenceContext(item.source, match)
        if (requireContext && !hasContextBeyondTerm(context, match.term)) {
          match.resolutionReason = 'INSUFFICIENT_CONTEXT'
          return []
        }
        return [{ match, context }]
      })
  )
  if (!unresolved.length) return prepared

  const texts = unresolved.flatMap(({ context, match }) => [
    context,
    ...match.candidates.flatMap(({ entry }) => [
      ...exampleLines(entry),
      conceptDefinition(entry, useDefinitions)
    ])
  ])
  if (!texts.length) return prepared

  try {
    const embeddings = await embed(texts.filter(Boolean))
    for (const { context, match } of unresolved) {
      const sourceEmbedding = embeddings.get(context)
      const candidates = match.candidates
        .map((candidate) => {
          const similarities = exampleLines(candidate.entry)
            .map((example) => embeddings.get(example))
            .filter(Boolean)
            .map((embedding) => cosine(sourceEmbedding, embedding))
          const exampleSemanticScore = similarities.length
            ? similarities.reduce((sum, value) => sum + value, 0) / similarities.length
            : null
          const definitionEmbedding = embeddings.get(
            conceptDefinition(candidate.entry, useDefinitions)
          )
          const definitionSemanticScore = definitionEmbedding
            ? cosine(sourceEmbedding, definitionEmbedding)
            : null
          const evidence = [exampleSemanticScore, definitionSemanticScore].filter(
            (score) => score !== null
          )
          return {
            ...candidate,
            exampleSemanticScore,
            definitionSemanticScore,
            // Джерела мають однакову вагу незалежно від кількості прикладів.
            // За відсутності визначення зберігається попередня оцінка прикладів.
            semanticScore: evidence.length
              ? evidence.reduce((sum, score) => sum + score, 0) / evidence.length
              : null
          }
        })
        .sort(
          (left, right) =>
            (right.semanticScore ?? -1) - (left.semanticScore ?? -1) ||
            right.score - left.score ||
            left.entry.id - right.entry.id
        )
      const best = candidates[0]
      const second = candidates[1]
      const margin = (best?.semanticScore ?? -1) - (second?.semanticScore ?? -1)
      const decisive =
        best?.semanticScore !== null && best.semanticScore >= MIN_SIMILARITY && margin >= MIN_MARGIN

      match.candidates = candidates
      match.chosen = decisive ? best.entry : null
      match.resolution = decisive ? 'SEMANTIC' : 'AMBIGUOUS'
    }
  } catch (error) {
    // Відсутність моделі не блокує переклад: залишається безпечний стан «неоднозначно».
    console.warn('Semantic terminology fallback is unavailable:', error.message)
  }

  return prepared
}

module.exports = {
  MODEL_NAME,
  MIN_MARGIN,
  MIN_SIMILARITY,
  addSemanticRecommendations
}
