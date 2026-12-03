// Цей файл є точкою запуску HTTP-сервера та відкриває порт застосунку.

require('dotenv').config()

const app = require('./app')

const PORT = process.env.PORT || 5000

app.listen(PORT, (error) => {
  if (error) {
    console.error(`Server failed to start: ${error.code || 'UNKNOWN'}; port ${PORT}`)
    if (error.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use by another process. This server did not start.`)
    }
    process.exitCode = 1
    return
  }
  console.log(`Server is running on http://localhost:${PORT}`)
  if (process.env.NODE_ENV !== 'production') {
    console.log(`Server process: ${process.pid}; working directory: ${process.cwd()}`)
    try {
      const database = new URL(process.env.DATABASE_URL)
      console.log(
        'Database target:',
        JSON.stringify({
          host: database.hostname,
          port: database.port || '5432',
          database: database.pathname.slice(1)
        })
      )
    } catch {
      console.log('Database target: unavailable')
    }
  }
})
