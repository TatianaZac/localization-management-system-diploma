const { spawn } = require('node:child_process')

function runNpmScript(script) {
  return new Promise((resolve, reject) => {
    const npmExecPath = process.env.npm_execpath
    const command = npmExecPath ? process.execPath : process.platform === 'win32' ? 'npm.cmd' : 'npm'
    const args = npmExecPath
      ? [npmExecPath, 'run', script, '--silent']
      : ['run', script, '--silent']
    const child = spawn(command, args, {
      cwd: process.cwd(),
      env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let output = ''
    child.stdout.on('data', (chunk) => { output += chunk })
    child.stderr.on('data', (chunk) => { output += chunk })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      if (code === 0) resolve(output)
      else {
        process.stderr.write(output)
        reject(new Error(`${script} завершився з кодом ${code ?? signal}`))
      }
    })
  })
}

function readResult(output, label) {
  const value = (name) => {
    const match = output.match(new RegExp(`(?:ℹ|#)\\s+${name}\\s+(\\d+(?:\\.\\d+)?)`))
    if (!match) throw new Error(`Не вдалося прочитати ${name} для ${label}`)
    return Number(match[1])
  }
  return {
    tests: value('tests'),
    passed: value('pass'),
    failed: value('fail'),
    duration: value('duration_ms')
  }
}

function formatDuration(milliseconds) {
  return Number.isInteger(milliseconds) ? String(milliseconds) : milliseconds.toFixed(4)
}

async function main() {
  const unitOutput = await runNpmScript('test:unit')
  const unit = readResult(unitOutput, 'модульних тестів')

  const integrationOutput = await runNpmScript('test:integration')
  const integration = readResult(integrationOutput, 'інтеграційних тестів')
  const database = integrationOutput.match(/(?:Створено|Використано) ізольовану базу ([\w-]+)/)?.[1]
  const migrations = integrationOutput.match(/(\d+) migrations found/)?.[1]
  const pending = /No pending migrations to apply\./.test(integrationOutput)

  console.log('МОДУЛЬНІ ТЕСТИ')
  console.log(`# tests ${unit.tests}     # pass ${unit.passed}     # fail ${unit.failed}`)
  console.log(`# duration_ms ${formatDuration(unit.duration)}`)
  console.log()
  console.log('ІНТЕГРАЦІЙНІ ТЕСТИ')
  if (database) console.log(`Використано ізольовану базу ${database}`)
  if (migrations) {
    console.log(`${migrations} migrations found${pending ? '; No pending migrations to apply.' : ''}`)
  }
  console.log(`# tests ${integration.tests}      # pass ${integration.passed}      # fail ${integration.failed}`)
  console.log(`# duration_ms ${formatDuration(integration.duration)}`)
  console.log()

  const totalTests = unit.tests + integration.tests
  const totalPassed = unit.passed + integration.passed
  const totalFailed = unit.failed + integration.failed
  console.log(`РАЗОМ: ${totalTests} виконано; ${totalPassed} успішно; ${totalFailed} невдало`)

  if (totalFailed > 0 || totalPassed !== totalTests) process.exitCode = 1
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
