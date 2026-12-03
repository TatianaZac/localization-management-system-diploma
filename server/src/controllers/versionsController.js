// Цей файл керує версіями сторінок і залишає видалені версії в історії бази.

const prisma = require('../prisma')
const { getProjectId, getText } = require('../utils/validation')

// Власна назва допомагає відрізняти версії, не змінюючи їхню послідовну нумерацію.
async function updateVersion(req, res, next) {
  try {
    const projectId = getProjectId(req.params.projectId)
    const versionId = getProjectId(req.params.versionId)
    const name = getText(req.body.name)
    if (!versionId) return res.status(400).json({ error: 'Некоректна версія' })
    if (!name || name.length > 100)
      return res.status(400).json({ error: 'Назва версії має містити від 1 до 100 символів' })

    const current = await prisma.pageVersion.findFirst({
      where: { id: versionId, deletedAt: null, page: { projectId } },
      select: { id: true }
    })
    if (!current) return res.status(404).json({ error: 'Версію не знайдено' })
    const version = await prisma.pageVersion.update({
      where: { id: versionId },
      data: { name },
      select: { id: true, name: true, number: true, pageId: true }
    })
    res.json(version)
  } catch (error) {
    next(error)
  }
}

// Логічне видалення зберігає історію. Lock спільний з імпортом та перекладами.
async function deleteVersion(req, res, next) {
  try {
    const projectId = getProjectId(req.params.projectId)
    const versionId = getProjectId(req.params.versionId)
    if (!versionId) return res.status(400).json({ error: 'Некоректна версія' })
    const result = await prisma.$transaction(async (tx) => {
      const version = await tx.pageVersion.findFirst({
        where: { id: versionId, deletedAt: null, page: { projectId } }
      })
      if (!version) return { code: 404, error: 'Версію не знайдено' }
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(${version.pageId}::bigint)`
      const versions = await tx.pageVersion.findMany({
        where: { pageId: version.pageId, deletedAt: null },
        orderBy: { number: 'desc' }
      })
      if (!versions.some((v) => v.id === versionId))
        return { code: 404, error: 'Версію вже видалено' }
      if (versions.length <= 1)
        return { code: 409, error: 'Не можна видалити єдину версію сторінки' }
      await tx.pageVersion.update({
        where: { id: versionId },
        data: { deletedAt: new Date() }
      })
      return {
        code: 200,
        pageId: version.pageId,
        versionId: versions.find((v) => v.id !== versionId).id
      }
    })
    res.status(result.code).json(result)
  } catch (error) {
    next(error)
  }
}
module.exports = { updateVersion, deleteVersion }
