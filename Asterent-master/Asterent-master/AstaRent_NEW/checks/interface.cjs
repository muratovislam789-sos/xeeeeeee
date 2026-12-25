const { PGlite } = require('@electric-sql/pglite'),
  assert = require('node:assert/strict'),
  fs = require('fs')
const root = require('path').resolve(__dirname, '../astarent-backend') + '/'
const db = new PGlite()
const pool = require(root + 'dist/config/database').default
pool.query = (q, p) => db.query(q, p)
pool.connect = async () => ({ query: (sql) => db.exec(sql), release() {} })
async function run() {
  const { migrate } = require(root + 'dist/config/migrate')
  await migrate()
  await migrate()
  pool.connect = async () => ({ query: pool.query, release() {} })
  console.log('migration x2 OK')
  const { listingService: l } = require(root + 'dist/services/listingService'),
    { bookingService: b } = require(root + 'dist/services/bookingService'),
    { reviewService: r } = require(root + 'dist/services/reviewService')
  let [{ id: h }, { id: t }] = (
    await db.query(
      "insert into users (name,email,password,role) values ('H','h@example.com','x','landlord'),('T','t@example.com','x','tenant') returning id",
    )
  ).rows
  const data = {
    title: 'Test',
    description: 'Test',
    district: 'Есиль',
    address: 'Достык 5',
    latitude: '51.1',
    longitude: '71.4',
    price: 20000,
    rooms: '2',
    floor: 2,
    totalFloors: 5,
    area: 50,
    amenities: {},
    depositAmount: 15000,
  }
  const { id } = await l.create(h, data, [])
  assert.equal((await l.getAll({ search: 'есиль', limit: 6 })).districtCounts['Есиль'], 1)
  assert.equal((await l.getAll({ search: 'Достык' })).total, 1)
  assert.equal((await l.getAll({ bbox: '71,51,72,52' })).total, 1)
  assert.equal((await l.getAll({ bbox: '10,10,20,20' })).total, 0)
  await assert.rejects(l.create(h, { ...data, latitude: 97 }, []))
  await l.update(id, h, { ...data, latitude: '51.12' })
  assert.equal((await l.getById(id, t)).latitude, 51.12)
  console.log('search, counts, history, coordinates OK')
  const { latitude, longitude, ...other } = data
  await l.create(h, { ...other, title: 'Gallery', complexName: 'Green Park', address: 'Проверка фото' }, [
    '/1.webp',
    '/2.webp',
  ])
  const express = require(root + 'node_modules/express'),
    app = express()
  app.use(require(root + 'node_modules/cors')())
  app.use('/api/listings/:id/calendar', require(root + 'dist/routes/calendar').default)
  app.use('/api/listings', require(root + 'dist/routes/listings').default)
  app.use('/api/reviews', require(root + 'dist/routes/reviews').default)
  const dist = root + '../astarent-frontend/dist'
  app.use(express.static(dist))
  app.get('*', (_, res) => res.sendFile(require('path').resolve(dist, 'index.html')))
  const server = app.listen(0, '127.0.0.1')
  await new Promise((ok) => server.on('listening', ok))
  const { JSDOM } = require('jsdom'),
    path = require('path')
  const origin = 'http://127.0.0.1:' + server.address().port
  const dom = new JSDOM('<div id="root"></div>', {
    url: origin + '/listings',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  })
  const w = dom.window,
    d = w.document
  const media = new w.EventTarget()
  media.matches = false
  media.addListener = (fn) => media.addEventListener('change', fn)
  media.removeListener = (fn) => media.removeEventListener('change', fn)
  w.matchMedia = (query) =>
    query.includes('prefers-color-scheme') ? media : { matches: false, addListener() {}, removeListener() {} }
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new w.Event('close'))
  }
  const headScript = fs.readFileSync(dist + '/index.html', 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]
  w.localStorage.setItem('astarent.theme', 'dark')
  w.eval(headScript)
  assert.equal(d.documentElement.dataset.theme, 'dark')
  w.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  w.fetch = fetch
  w.scrollTo = () => {}
  const js = fs.readFileSync(dist + '/index.html', 'utf8').match(/assets\/([^"]+\.js)/)[1]
  w.eval(fs.readFileSync(dist + '/assets/' + js, 'utf8').replaceAll('http://localhost:5000', origin))
  const wait = async (fn) => {
    for (let i = 0; i < 120; i++) {
      if (fn()) return
      await new Promise((ok) => setTimeout(ok, 40))
    }
    throw Error(d.body.textContent.slice(-550))
  }
  const by = (s) => [...d.querySelectorAll('button,a')].find((e) => e.textContent.trim() === s)
  await wait(() => d.body.textContent.includes('Достык'))
  const language = d.querySelector('select[aria-label="Язык"]')
  const chooseLanguage = async (lang, filter, search) => {
    language.value = lang
    language.dispatchEvent(new w.Event('change', { bubbles: true }))
    await wait(
      () =>
        d.documentElement.lang === lang &&
        by(filter) &&
        d.querySelector('input[role=combobox]')?.placeholder.includes(search),
    )
    assert.equal(w.localStorage.getItem('astarent.language'), lang)
    assert(d.body.textContent.includes('Gallery'))
  }
  await chooseLanguage('kk', 'Тұрақ', 'ТК')
  await chooseLanguage('en', 'Parking', 'complex')
  const field = d.querySelector('input[role=combobox]')
  field.focus()
  Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(field, 'green')
  field.dispatchEvent(new w.Event('input', { bubbles: true }))
  await wait(() => d.querySelector('[role=option]')?.textContent.includes('Green Park'))
  d.querySelector('[role=option]').click()
  await wait(
    () =>
      d.body.textContent.includes('1 listing') &&
      d.body.textContent.includes('Gallery') &&
      !d.body.textContent.includes('Достык'),
  )
  d.querySelector('button[aria-label="Clear search"]').click()
  await wait(() => d.body.textContent.includes('Достык'))
  await chooseLanguage('ru', 'Парковка', 'ЖК')
  console.log('language switching, suggestions and filtering OK')
  const themed = () => d.documentElement.dataset.theme
  const themeButton = () => d.querySelector('button[aria-label^="Тема оформления"]')
  const choose = async (label, mode) => {
    themeButton().click()
    await wait(() => by(label))
    by(label).click()
    await wait(() => w.localStorage.getItem('astarent.theme') === mode && !d.querySelector('#theme-options'))
  }
  assert.equal(themed(), 'dark')
  await choose('Светлая', 'light')
  assert.equal(themed(), 'light')
  media.matches = true
  media.dispatchEvent(new w.Event('change'))
  assert.equal(themed(), 'light')
  await choose('Как в системе', 'system')
  assert.equal(themed(), 'dark')
  media.matches = false
  media.dispatchEvent(new w.Event('change'))
  assert.equal(themed(), 'light')
  await choose('Тёмная', 'dark')
  d.documentElement.removeAttribute('data-theme')
  w.eval(headScript)
  assert.equal(themed(), 'dark')
  console.log('themes: saved, system, manual, first paint OK')
  assert(d.body.textContent.includes('Нет фото'))
  const broken = d.querySelector('img[alt="Gallery"]')
  assert(broken.src.endsWith('/1.webp'))
  broken.dispatchEvent(new w.Event('error'))
  await wait(() => d.querySelector('img[alt="Gallery"]')?.src.endsWith('/2.webp'))
  console.log('broken cover falls back to next photo OK')
  by('Карта').click()
  await wait(() => d.querySelector('.map-price'))
  console.log('map:', d.querySelector('.map-price').textContent)
  by('На весь экран').click()
  await wait(() => by('Свернуть'))
  assert(d.querySelector('input[placeholder="Улица и дом"]'))
  by('Свернуть').click()
  await wait(() => by('На весь экран'))
  assert.equal(d.querySelectorAll('.map-price').length, 1)
  assert.equal(themed(), 'dark')
  for (const name of [
    'Wi-Fi',
    'Мебель',
    'Стиральная машина',
    'Холодильник',
    'Кондиционер',
    'Балкон',
    'Парковка',
  ])
    assert(by(name), name)
  by('Есиль район, Достык 5').click()
  await wait(() => d.querySelector('.leaflet-tooltip')?.textContent.includes('Достык'))
  const input = d.querySelector('input[role="combobox"]')
  input.focus()
  Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(input, 'си синхая 18')
  input.dispatchEvent(new w.Event('input', { bubbles: true }))
  await wait(() => d.querySelector('[role="option"]')?.textContent.includes('Алматы'))
  d.querySelector('[role="option"]').click()
  await wait(() => d.querySelector('.leaflet-tooltip')?.textContent.includes('Си Синхай, 18'))
  assert(d.body.textContent.includes('По этому адресу нет объявлений'))
  d.querySelector('button[aria-label="Очистить поиск"]').click()
  await wait(() => by('Gallery ↗'))
  console.log('7 amenities, address suggestions and exact map location without rentals OK')
  by('Gallery ↗').click()
  await wait(() => d.querySelector('button[aria-label="Открыть фото на весь экран"]'))
  d.querySelector('button[aria-label="Открыть фото на весь экран"]').click()
  await wait(() => d.querySelector('dialog[open] img'))
  d.querySelector('dialog button[aria-label="Следующее фото"]').click()
  await wait(() => d.querySelector('dialog img')?.src.endsWith('/2.webp'))
  d.querySelector('dialog button[aria-label="Закрыть фото"]').click()
  await wait(() => !d.querySelector('dialog[open]'))
  console.log('gallery, missing photos, map without coordinates OK')
  by('Главная').click()
  await wait(() => by('Смотреть на карте'))
  by('Смотреть на карте').click()
  await wait(() => by('Test ↗'))
  assert.equal(themed(), 'dark')
  by('Test ↗').click()
  await wait(() => d.querySelector('button[aria-label*="свободно"]:not(:disabled)'))
  const buttonDate = (s) => d.querySelector('button[aria-label^="' + s + '"]:not(:disabled)')
  const date = new Date()
  date.setMonth(date.getMonth() + 1, 1)
  const go = async () => {
    d.querySelector('[aria-label="Следующий месяц"]').click()
    await new Promise((ok) => setTimeout(ok, 400))
  }
  await go()
  const day = (m, dd) => new Date(date.getFullYear(), date.getMonth() + m, dd).toLocaleDateString('ru-RU')
  await wait(() => buttonDate(day(0, 28)))
  buttonDate(day(0, 28)).click()
  await wait(() => d.body.textContent.includes('Теперь выберите'))
  await go()
  await wait(() => buttonDate(day(1, 2)))
  buttonDate(day(1, 2)).click()
  await wait(() => d.body.textContent.includes('Итого с залогом'))
  const n =
    (Date.UTC(date.getFullYear(), date.getMonth() + 1, 2) -
      Date.UTC(date.getFullYear(), date.getMonth(), 28)) /
    86400000
  assert(d.body.textContent.replace(/\s/g, '').includes('Итогосзалогом·' + (n * 20000 + 15000)))
  console.log('calendar across months OK', n, 'nights, price + deposit OK')
  server.close()
  w.close()
  await db.close()
  process.exit(0)
}
run().catch((e) => {
  console.error(e.stack.slice(0, 700))
  process.exit(1)
})
