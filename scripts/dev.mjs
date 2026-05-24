import { spawn } from 'node:child_process'

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const nodeCommand = process.execPath
const childProcesses = []
let isShuttingDown = false

function startProcess(command, args, label) {
  const child = spawn(command, args, {
    stdio: 'inherit',
    env: process.env,
  })

  childProcesses.push(child)

  child.on('exit', (code, signal) => {
    if (isShuttingDown) {
      return
    }

    isShuttingDown = true
    for (const currentChild of childProcesses) {
      if (!currentChild.killed) {
        currentChild.kill('SIGTERM')
      }
    }

    if (signal) {
      console.log(`[${label}] finalizado com sinal ${signal}`)
      process.exit(1)
    }

    process.exit(code ?? 1)
  })
}

function shutdown() {
  if (isShuttingDown) {
    return
  }

  isShuttingDown = true
  for (const child of childProcesses) {
    if (!child.killed) {
      child.kill('SIGTERM')
    }
  }
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

startProcess(nodeCommand, ['server/index.mjs'], 'api')
startProcess(npmCommand, ['run', 'dev:ui'], 'ui')
