// Цей файл керує цілими сторінками локалізації та їхніми версіями.

const prisma = require('../prisma')
const { getProjectId, getText } = require('../utils/validation')

// Змінює лише назву логічного файла, не торкаючись його версій і перекладів.
async function updatePage(req, res, next) {
  try {
    const projectId = getProjectId(req.params.projectId)
    const pageId = getProjectId(req.params.pageId)
    const name = getText(req.body.name)
    if (!pageId) return res.status(400).json({ error: 'Некоректна сторінка' })
    if (!name || name.length > 100)
      return res.status(400).json({ error: 'Назва файла має містити від 1 до 100 символів' })

    const page = await prisma.$transaction(async (tx) => {
      const current = await tx.localizationPage.findFirst({
        where: { id: pageId, projectId },
        select: { id: true, name: true }
      })
      if (!current) return null
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(${pageId}::bigint)`
      const duplicate = await tx.localizationPage.findFirst({
        where: { projectId, name, id: { not: pageId } },
        select: { id: true }
      })
      if (duplicate) return { duplicate: true }
      return tx.localizationPage.update({
        where: { id: pageId },
        data: { name },
        select: { id: true, name: true }
      })
    })

    if (!page) return res.status(404).json({ error: 'Файл не знайдено' })
    if (page.duplicate)
      return res.status(409).json({ error: 'Файл із такою назвою вже існує в проєкті' })
    res.json(page)
  } catch (error) {
    if (error.code === 'P2002')
      return res.status(409).json({ error: 'Файл із такою назвою вже існує в проєкті' })
    next(error)
  }
}

// Видалення сторінки каскадно видаляє всі її версії, ключі та переклади.
async function deletePage(req, res, next) {
  try {
    const projectId = getProjectId(req.params.projectId)
    const pageId = getProjectId(req.params.pageId)
    if (!pageId) return res.status(400).json({ error: 'Некоректна сторінка' })

    const result = await prisma.$transaction(async (tx) => {
      const page = await tx.localizationPage.findFirst({
        where: { id: pageId, projectId },
        select: { id: true }
      })
      if (!page) return { code: 404, error: 'Сторінку не знайдено' }

      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(${pageId}::bigint)`
      const deleted = await tx.localizationPage.deleteMany({ where: { id: pageId, projectId } })
      if (!deleted.count) return { code: 404, error: 'Сторінку вже видалено' }

      const nextPage = await tx.localizationPage.findFirst({
        where: { projectId },
        orderBy: { id: 'asc' },
        select: {
          id: true,
          versions: {
            where: { deletedAt: null },
            orderBy: { number: 'desc' },
            take: 1,
            select: { id: true }
          }
        }
      })
      return {
        code: 200,
        deletedPageId: pageId,
        pageId: nextPage?.id ?? null,
        versionId: nextPage?.versions[0]?.id ?? null
      }
    })

    res.status(result.code).json(result)
  } catch (error) {
    next(error)
  }
}

module.exports = { updatePage, deletePage }
