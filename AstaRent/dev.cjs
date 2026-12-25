const fs = require('node:fs')
const path = require('node:path')
const net = require('node:net')
const { randomBytes } = require('node:crypto')
const { spawn } = require('node:child_process')
const { Writable } = require('node:stream')
const readline = require('node:readline/promises')

const backend = path.join(__dirname, 'astarent-backend')
const frontend = path.join(__dirname, 'astarent-frontend')
const config = path.join(backend, '.env')
const migrateOnly = process.argv[2] === 'migrate'
const withFrontend = !migrateOnly && process.argv[2] !== 'backend'
const children = new Set()

async function promptPassword(user) {
  if (!process.stdin.isTTY) throw Error('Для ввода пароля запустите команду в окне PowerShell.')
  const rl = readline.createInterface({
    input: process.stdin, terminal: true, historySize: 0,
    output: new Writable({ write(chunk, enc, done) { done() } })
  })
  rl.once('SIGINT', () => process.exit(130))
  process.stdout.write('Пароль PostgreSQL для ' + user + ' (ввод скрыт, затем Enter): ')
  try {
    const password = await rl.question('')
    if (!password) throw Error('Пароль не введён.')
    return password
  } finally {
    rl.close()
    console.log()
  }
}

function checkPort(port, host) {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', () => reject(Error('Порт ' + port + ' занят или недоступен. Проверьте, не запущен ли уже AstaRent.')))
    server.listen(port, host, () => server.close(resolve))
  })
}

function run(cwd, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'inherit', 'inherit'] })
    children.add(child)
    child.once('error', reject)
    child.once('exit', code => {
      children.delete(child)
      if (code === 0) resolve()
      else reject(Error('Процесс ' + path.basename(cwd) + ' остановлен.'))
    })
  })
}

function stop() {
  for (const child of children) child.kill()
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)

async function main() {
  if (!fs.existsSync(path.join(backend, 'node_modules/ts-node/register')) ||
      (withFrontend && !fs.existsSync(path.join(frontend, 'node_modules/vite/bin/vite.js'))))
    throw Error('Установите зависимости командой npm.cmd run setup')

  const { Client } = require('./astarent-backend/node_modules/pg')
  const dotenv = require('./astarent-backend/node_modules/dotenv')
  const firstRun = !fs.existsSync(config)
  const env = { ...(firstRun ? {} : dotenv.parse(fs.readFileSync(config))), ...process.env }
  if (env.DATABASE_URL || !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST || 'localhost') || env.NODE_ENV === 'production')
    throw Error('Эта команда предназначена только для локальной базы PostgreSQL.')

  if (!migrateOnly) {
    await checkPort(Number(env.PORT || 5000))
    if (withFrontend) await checkPort(5173, 'localhost')
  }

  const user = env.DB_USER || 'postgres'
  const database = env.DB_NAME || 'astarent'
  env.DB_PASSWORD ||= await promptPassword(user)
  const client = new Client({
    host: env.DB_HOST || 'localhost', port: Number(env.DB_PORT || 5432),
    database, user, password: env.DB_PASSWORD, connectionTimeoutMillis: 5000, ssl: false
  })
  try {
    await client.connect()
  } catch (err) {
    if (err.code === '28P01') throw Error('PostgreSQL отклонил пароль для ' + user + '. Проверьте пароль и повторите запуск.')
    if (err.code === '3D000') throw Error('В PostgreSQL нет базы ' + database + '. Проверьте имя базы.')
    throw Error('Проверьте, запущен ли PostgreSQL. Код ошибки ' + (err.code || 'подключения'))
  } finally {
    await client.end()
  }

  const nodeArgs = ['-r', 'ts-node/register/transpile-only']
  if (firstRun || migrateOnly) {
    await run(backend, [...nodeArgs, 'src/config/migrate.ts'], env)
    if (firstRun) {
      // Keep login sessions valid across restarts. Never store the database password here.
      const secret = () => randomBytes(48).toString('hex')
      fs.writeFileSync(config, 'JWT_SECRET=' + secret() + '\nJWT_REFRESH_SECRET=' + secret() + '\n',
        { flag: 'wx', mode: 0o600 })
    }
  }
  if (migrateOnly) return
  if (!withFrontend) return run(backend, [...nodeArgs, 'src/index.ts'], env)
  const publicEnv = { ...process.env }
  for (const key of Object.keys(publicEnv))
    if (/^(DB_|PGPASSWORD|JWT_|CLOUDINARY_)/i.test(key)) delete publicEnv[key]

  await Promise.race([
    run(backend, [...nodeArgs, 'src/index.ts'], env),
    run(frontend, ['node_modules/vite/bin/vite.js', '--port', '5173', '--strictPort'], publicEnv)
  ])
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
}).finally(stop)

