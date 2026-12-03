// Усі показники рахуються з останньої не видаленої версії кожної сторінки.

const { getText } = require('../utils/validation')

function percent(value, total) {
  return total ? Math.round((value / total) * 100) : 0
}

function buildProjectStatistics(project) {
  const locales = project.locales ?? []
  const pages = (project.pages ?? [])
    .map((page) => ({ ...page, latestVersion: page.versions?.[0] }))
    .filter((page) => page.latestVersion)

  const localeTotals = new Map(
    locales.map((locale) => [
      locale.id,
      {
        id: locale.id,
        code: locale.code,
        name: locale.name,
        keyCount: 0,
        translatedUnits: 0,
        reviewedUnits: 0,
        completedPages: 0
      }
    ])
  )
  const contributorTotals = new Map()

  const pageStatistics = pages.map((page) => {
    const keys = page.latestVersion.translationKeys ?? []
    const localeProgress = locales.map((locale) => {
      let translatedUnits = 0
      let reviewedUnits = 0

      for (const key of keys) {
        const translation = key.translations?.find((item) => item.localeId === locale.id)
        const hasValue = Boolean(getText(translation?.value))
        const hasTranslation = hasValue && ['TRANSLATED', 'REVIEWED'].includes(translation.status)
        if (hasTranslation) translatedUnits += 1
        if (hasValue && translation.status === 'REVIEWED') reviewedUnits += 1

        if (!hasTranslation || !translation.currentVersion) continue
        const currentVersion = translation.versions?.find(
          (version) => version.number === translation.currentVersion
        )
        if (!currentVersion) continue

        const contributorKey = currentVersion.authorId
          ? `user:${currentVersion.authorId}`
          : `name:${currentVersion.authorName}`
        const contributor = contributorTotals.get(contributorKey) ?? {
          userId: currentVersion.authorId,
          name: currentVersion.authorName,
          translatedUnits: 0,
          reviewedUnits: 0,
          localeCounts: new Map()
        }
        contributor.translatedUnits += 1
        if (translation.status === 'REVIEWED') contributor.reviewedUnits += 1
        contributor.localeCounts.set(
          locale.code,
          (contributor.localeCounts.get(locale.code) ?? 0) + 1
        )
        contributorTotals.set(contributorKey, contributor)
      }

      const localeTotal = localeTotals.get(locale.id)
      localeTotal.keyCount += keys.length
      localeTotal.translatedUnits += translatedUnits
      localeTotal.reviewedUnits += reviewedUnits
      if (keys.length > 0 && translatedUnits === keys.length) localeTotal.completedPages += 1

      return {
        id: locale.id,
        code: locale.code,
        name: locale.name,
        translatedUnits,
        reviewedUnits,
        totalUnits: keys.length,
        translationPercent: percent(translatedUnits, keys.length),
        reviewPercent: percent(reviewedUnits, keys.length),
        isComplete: keys.length > 0 && translatedUnits === keys.length
      }
    })

    const totalUnits = keys.length * locales.length
    const translatedUnits = localeProgress.reduce((sum, locale) => sum + locale.translatedUnits, 0)
    const reviewedUnits = localeProgress.reduce((sum, locale) => sum + locale.reviewedUnits, 0)

    return {
      id: page.id,
      name: page.name,
      versionId: page.latestVersion.id,
      versionNumber: page.latestVersion.number,
      versionName: page.latestVersion.name,
      keyCount: keys.length,
      localeCount: locales.length,
      completedLocales: localeProgress.filter((locale) => locale.isComplete).length,
      translatedUnits,
      reviewedUnits,
      totalUnits,
      translationPercent: percent(translatedUnits, totalUnits),
      reviewPercent: percent(reviewedUnits, totalUnits),
      isComplete: totalUnits > 0 && translatedUnits === totalUnits,
      locales: localeProgress
    }
  })

  const localeStatistics = [...localeTotals.values()].map((locale) => ({
    ...locale,
    totalUnits: locale.keyCount,
    translationPercent: percent(locale.translatedUnits, locale.keyCount),
    reviewPercent: percent(locale.reviewedUnits, locale.keyCount)
  }))
  const totalUnits = pageStatistics.reduce((sum, page) => sum + page.totalUnits, 0)
  const translatedUnits = pageStatistics.reduce((sum, page) => sum + page.translatedUnits, 0)
  const reviewedUnits = pageStatistics.reduce((sum, page) => sum + page.reviewedUnits, 0)
  const keyCount = pageStatistics.reduce((sum, page) => sum + page.keyCount, 0)
  const contributors = [...contributorTotals.values()]
    .map(({ localeCounts, ...contributor }) => ({
      ...contributor,
      locales: [...localeCounts.entries()]
        .map(([code, translatedUnits]) => ({ code, translatedUnits }))
        .sort((a, b) => a.code.localeCompare(b.code))
    }))
    .sort((a, b) => b.translatedUnits - a.translatedUnits || a.name.localeCompare(b.name))

  return {
    summary: {
      pageCount: pageStatistics.length,
      completedPages: pageStatistics.filter((page) => page.isComplete).length,
      keyCount,
      localeCount: locales.length,
      totalUnits,
      translatedUnits,
      reviewedUnits,
      translationPercent: percent(translatedUnits, totalUnits),
      reviewPercent: percent(reviewedUnits, totalUnits)
    },
    locales: localeStatistics,
    pages: pageStatistics,
    contributors
  }
}

module.exports = { buildProjectStatistics }
