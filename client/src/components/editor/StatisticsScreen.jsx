import { BarChart3, CheckCircle2, FileText, Languages, UsersRound } from 'lucide-react'

function Progress({ label, value, total, percent, tone = 'blue' }) {
  return (
    <div className="statistics-progress">
      <div>
        <span>{label}</span>
        <strong>{percent}%</strong>
      </div>
      <progress className={tone} max="100" value={percent} aria-label={`${label}: ${percent}%`} />
      <small>
        {value} із {total}
      </small>
    </div>
  )
}

export default function StatisticsScreen({ data, error, isLoading }) {
  if (isLoading) {
    return <div className="statistics-state">Збираємо статистику останніх версій…</div>
  }

  if (error) {
    return (
      <div className="statistics-state error" role="alert">
        {error}
      </div>
    )
  }

  if (!data) return null

  const { summary } = data
  return (
    <section className="statistics-screen">
      <header className="statistics-heading">
        <div>
          <span className="statistics-heading-icon" aria-hidden="true">
            <BarChart3 size={22} />
          </span>
          <div>
            <h1>Статистика проєкту</h1>
            <p>У розрахунках враховано лише останню версію кожної сторінки.</p>
          </div>
        </div>
      </header>

      {!summary.localeCount ? (
        <div className="statistics-state">Немає доступних цільових мов для статистики.</div>
      ) : (
        <>
          <div className="statistics-summary" aria-label="Загальні показники">
            <article>
              <span className="blue" aria-hidden="true">
                <FileText size={20} />
              </span>
              <div>
                <small>Сторінки завершено</small>
                <strong>
                  {summary.completedPages} <em>із {summary.pageCount}</em>
                </strong>
              </div>
            </article>
            <article>
              <span className="violet" aria-hidden="true">
                <Languages size={20} />
              </span>
              <div>
                <small>Перекладено</small>
                <strong>{summary.translationPercent}%</strong>
                <em>
                  {summary.translatedUnits} із {summary.totalUnits} рядків
                </em>
              </div>
            </article>
            <article>
              <span className="green" aria-hidden="true">
                <CheckCircle2 size={20} />
              </span>
              <div>
                <small>Перевірено</small>
                <strong>{summary.reviewPercent}%</strong>
                <em>{summary.reviewedUnits} рядків</em>
              </div>
            </article>
            <article>
              <span className="amber" aria-hidden="true">
                <UsersRound size={20} />
              </span>
              <div>
                <small>Автори перекладів</small>
                <strong>{data.contributors.length}</strong>
                <em>{summary.localeCount} цільових мов</em>
              </div>
            </article>
          </div>

          <section className="statistics-section">
            <div className="statistics-section-heading">
              <div>
                <h2>Прогрес за мовами</h2>
                <p>Сума актуальних рядків усіх сторінок.</p>
              </div>
            </div>
            <div className="statistics-locale-grid">
              {data.locales.map((locale) => (
                <article className="statistics-locale-card" key={locale.id}>
                  <div className="statistics-locale-title">
                    <span>{locale.code.toUpperCase()}</span>
                    <div>
                      <strong>{locale.name}</strong>
                      <small>
                        {locale.completedPages} із {summary.pageCount} сторінок завершено
                      </small>
                    </div>
                  </div>
                  <Progress
                    label="Перекладено"
                    value={locale.translatedUnits}
                    total={locale.totalUnits}
                    percent={locale.translationPercent}
                  />
                  <Progress
                    label="Перевірено"
                    value={locale.reviewedUnits}
                    total={locale.totalUnits}
                    percent={locale.reviewPercent}
                    tone="green"
                  />
                </article>
              ))}
            </div>
          </section>

          <section className="statistics-section">
            <div className="statistics-section-heading">
              <div>
                <h2>Сторінки</h2>
                <p>Прогрес усіх цільових мов в останній версії сторінки.</p>
              </div>
              <span>{summary.keyCount} ключів</span>
            </div>
            {data.pages.length ? (
              <div className="statistics-pages-table">
                <div className="statistics-pages-head" aria-hidden="true">
                  <span>Сторінка</span>
                  <span>Версія</span>
                  <span>Перекладено</span>
                  <span>Перевірено</span>
                  <span>Мови</span>
                </div>
                {data.pages.map((page) => (
                  <article className="statistics-page-row" key={page.id}>
                    <div className="statistics-page-name">
                      <span className={page.isComplete ? 'complete' : ''} aria-hidden="true">
                        {page.isComplete ? <CheckCircle2 size={17} /> : <FileText size={17} />}
                      </span>
                      <div>
                        <strong>{page.name}</strong>
                        <small>{page.keyCount} ключів</small>
                      </div>
                    </div>
                    <span>{page.versionName || `Версія ${page.versionNumber}`}</span>
                    <Progress
                      label="Перекладено"
                      value={page.translatedUnits}
                      total={page.totalUnits}
                      percent={page.translationPercent}
                    />
                    <Progress
                      label="Перевірено"
                      value={page.reviewedUnits}
                      total={page.totalUnits}
                      percent={page.reviewPercent}
                      tone="green"
                    />
                    <strong>
                      {page.completedLocales}/{page.localeCount}
                    </strong>
                  </article>
                ))}
              </div>
            ) : (
              <div className="statistics-state compact">У проєкті ще немає сторінок.</div>
            )}
          </section>

          <section className="statistics-section">
            <div className="statistics-section-heading">
              <div>
                <h2>Внесок перекладачів</h2>
                <p>Авторство поточних перекладів в останніх версіях сторінок.</p>
              </div>
            </div>
            {data.contributors.length ? (
              <div className="statistics-contributors">
                {data.contributors.map((contributor, index) => (
                  <article key={`${contributor.userId ?? 'name'}-${contributor.name}`}>
                    <span className="statistics-rank">{index + 1}</span>
                    <span className="statistics-avatar">
                      {contributor.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <strong>{contributor.name}</strong>
                      <small>
                        {contributor.locales
                          .map(
                            (locale) => `${locale.code.toUpperCase()} · ${locale.translatedUnits}`
                          )
                          .join('  •  ')}
                      </small>
                    </div>
                    <div className="statistics-contributor-total">
                      <strong>{contributor.translatedUnits}</strong>
                      <small>чинних перекладів</small>
                    </div>
                    <div className="statistics-contributor-reviewed">
                      <strong>{contributor.reviewedUnits}</strong>
                      <small>перевірено</small>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="statistics-state compact">Ще немає перекладених рядків.</div>
            )}
          </section>
        </>
      )}
    </section>
  )
}
