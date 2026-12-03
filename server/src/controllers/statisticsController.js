const prisma = require('../prisma')
const { buildProjectStatistics } = require('../services/projectStatistics')
const { getProjectId } = require('../utils/validation')
const { sendNotFound } = require('../utils/sendNotFound')

async function getProjectStatistics(req, res, next) {
  try {
    const projectId = getProjectId(req.params.projectId)
    if (!projectId) {
      return res.status(400).json({ error: 'Некоректний ідентифікатор проєкту' })
    }

    const assignedLocaleIds = Array.isArray(req.projectLocaleIds) ? req.projectLocaleIds : null
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        locales: {
          where: {
            isSource: false,
            ...(assignedLocaleIds ? { id: { in: assignedLocaleIds } } : {})
          },
          orderBy: { code: 'asc' },
          select: { id: true, code: true, name: true }
        },
        pages: {
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            name: true,
            versions: {
              where: { deletedAt: null },
              orderBy: { number: 'desc' },
              take: 1,
              select: {
                id: true,
                number: true,
                name: true,
                translationKeys: {
                  select: {
                    translations: {
                      where: assignedLocaleIds
                        ? { localeId: { in: assignedLocaleIds } }
                        : undefined,
                      select: {
                        localeId: true,
                        value: true,
                        status: true,
                        currentVersion: true,
                        versions: {
                          select: {
                            number: true,
                            authorId: true,
                            authorName: true
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    })

    if (!project) return sendNotFound(res, 'проєкт')
    res.json(buildProjectStatistics(project))
  } catch (error) {
    next(error)
  }
}

module.exports = { getProjectStatistics }
