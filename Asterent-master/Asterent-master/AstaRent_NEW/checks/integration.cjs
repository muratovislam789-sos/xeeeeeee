const { PGlite } = require('@electric-sql/pglite'),
  assert = require('node:assert/strict'),
  fs = require('fs')
const root = require('path').resolve(__dirname, '../astarent-backend') + '/'
// Never send fixtures to a real account, even if the caller configured Cloudinary.
for (const name of [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
  'CLOUDINARY_URL',
  'RENDER',
])
  process.env[name] = ''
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
  assert.equal((await l.getAll({ search: 'Есиль' })).total, 1)
  assert.equal((await l.getAll({ search: 'Достык' })).total, 1)
  assert.equal((await l.getAll({ bbox: '71,51,72,52' })).total, 1)
  assert.equal((await l.getAll({ bbox: '10,10,20,20' })).total, 0)
  await assert.rejects(l.create(h, { ...data, latitude: 97 }, []))
  await l.update(id, h, { ...data, latitude: '51.12' })
  assert.equal((await l.getById(id, t)).latitude, 51.12)
  await l.update(id, h, { ...data, complexName: 'ЖК Green Park' })
  for (const q of ['green park', 'ЖК Green', 'ТК green', 'Complex Green Park'])
    assert.equal((await l.getAll({ search: q })).total, 1, q)
  assert.equal((await l.getAll({ search: 'Green', district: 'Нура' })).total, 0)
  assert.equal((await l.getById(id, h)).complexName, 'Green Park')
  await l.update(id, h, { ...data, complexName: 'ЖК Ақ Орда' })
  assert.equal((await l.getAll({ search: 'ақ орда' })).total, 1)
  await l.update(id, h, { ...data, complexName: '' })
  assert.equal((await l.getAll({ search: 'Ақ Орда' })).total, 0)
  console.log('complex name editing, prefix, Cyrillic and filters OK')
  console.log('search, counts, history, coordinates OK')
  const x = await b.create(t, id, '2031-12-30', '2032-01-02')
  assert.equal(+x.total_price, 60000)
  assert.equal(+x.deposit_amount, 15000)
  assert.equal((await l.getAll({ startDate: '2031-12-31', endDate: '2032-01-02' })).total, 0)
  assert.equal((await l.getAll({ startDate: '2032-01-02', endDate: '2032-01-03' })).total, 1)
  await assert.rejects(b.create(t, id, '2031-12-31', '2032-01-03'))
  console.log('price, cross-year, overlap, adjacent OK')
  await assert.rejects(b.addReview(x.id, t, 5, 'x'))
  await db.query("update bookings set status='completed' where id=$1", [x.id])
  await b.addReview(x.id, t, 5, 'ok')
  assert.equal((await r.getByLandlord(h)).reviews.length, 0)
  await b.addReview(x.id, h, 4, 'ok')
  assert.equal((await r.getByLandlord(h)).averageRating, 5)
  assert.equal((await l.getAll({})).listings[0].landlord.reviewCount, 1)
  console.log('verified stays, blind reviews, ratings OK')
  const express = require(root + 'node_modules/express'),
    app = express()
  const { signToken } = require(root + 'dist/utils/jwt')
  const [{ id: m }] = (
    await db.query(
      "insert into users(name,email,password,role) values ('M','m@example.com','x','moderator') returning id",
    )
  ).rows
  app.use(express.json())
  app.use('/api/portal', require(root + 'dist/routes/portal').default)
  const server = app.listen(0, '127.0.0.1')
  await new Promise((ok) => server.on('listening', ok))
  async function request(user, path = '', body, status = 200) {
    const role = user === h ? 'landlord' : user === m ? 'moderator' : 'tenant'
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/portal' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + signToken({ userId: user, role }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    assert.equal(res.status, status)
    return (await res.json()).data
  }
  assert.equal(+(await request(h)).stats[0].revenue, 60000)
  assert.equal((await request(t)).events.length, 1)
  await request(t, '/admin', undefined, 403)
  await request(h, '/verification', {})
  await request(m, '/admin', { action: 'verify', id: h })
  assert.equal((await l.getById(id)).landlord.verified, true)
  assert.equal((await l.getAll({}, t)).total, 1)
  await require(root + 'dist/repositories/userRepository').userRepository.update(h, {
    name: 'New owner',
    phone: '+70000000000',
  })
  assert.equal((await l.getById(id)).landlord.verified, false)
  await request(t, '/reports', { reason: 'test report', id })
  const report = (await request(m, '/admin')).reports[0]
  await l.update(id, h, { ...data, complexName: 'Sun House' })
  const repository = require(root + 'dist/repositories/listingRepository').listingRepository
  assert.equal((await repository.suggestComplexes('Sun')).length, 1)
  await request(m, '/admin', { action: 'hide', id })
  assert.equal((await repository.suggestComplexes('Sun')).length, 0)
  assert.equal((await l.getAll({})).total, 0)
  await request(m, '/admin', { action: 'restore', id })
  await request(m, '/admin', { action: 'close', id: report.id })
  assert.equal((await request(m, '/admin')).log.length, 4)
  console.log('roles, stats, events, verification, reports, hide/restore, log OK')
  const addr = require(root + 'dist/services/addresses')
  const legacy = {
    ...data,
    title: 'Old',
    address: 'улица си синхая 18',
    latitude: undefined,
    longitude: undefined,
  }
  const keys = ['wifi', 'furniture', 'washer', 'fridge', 'ac', 'balcony', 'parking']
  legacy.amenities = Object.fromEntries(keys.map((k) => [k, true]))
  const house = addr.resolvePlace(legacy.address, true)
  assert.equal(house.city, 'Алматы')
  assert.equal(house.kind, 'house')
  assert.equal(addr.resolvePlace('улица Си Синхая 999999', true), undefined)
  assert.equal(addr.resolvePlace('улица Сыганак 18', true), undefined)
  assert.equal(addr.resolvePlace('Астана, Сығанақ 10/3', true).city, 'Астана')
  const old = await l.create(h, legacy, [])
  const found = await l.getAll({ search: house.address + ', ' + house.city })
  assert.equal(found.total, 1)
  assert.equal(found.listings[0].latitude, house.latitude)
  assert.equal((await l.getAll({ bbox: '76.87,43.2,76.94,43.3' })).total, 1)
  assert.equal((await l.getAll({ bbox: '71,51,72,52' })).total, 1)
  for (const k of keys) assert.equal((await l.getAll({ [k]: 'true' })).total, 1)
  assert.equal(
    (await l.getAll({ ...legacy.amenities, search: 'си синхая 18', bbox: '76.87,43.2,76.94,43.3' })).total,
    1,
  )
  console.log('exact house, ambiguity, alternatives, legacy map bounds and 7 amenities OK')
  const previous = process.cwd(),
    tmp = fs.mkdtempSync(require('path').join(require('os').tmpdir(), 'astarent-check-'))
  process.chdir(tmp)
  process.env.NODE_ENV = 'development'
  process.env.CLOUDINARY_API_KEY = ''
  process.env.UPLOAD_DIR = tmp + '/uploads'
  app.use('/api/listings', require(root + 'dist/routes/listings').default)
  app.use('/uploads', express.static(tmp + '/uploads'))
  const url = 'http://127.0.0.1:' + server.address().port
  const form = new FormData()
  for (const [k, val] of Object.entries(legacy))
    if (val != null) form.set(k, typeof val === 'object' ? JSON.stringify(val) : String(val))
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  )
  form.set('photos', new Blob([png], { type: 'image/png' }), 'picture.png')
  form.set('photoOrder', '[0]')
  form.set('photoCount', '1')
  const response = await fetch(url + '/api/listings/' + old.id, {
    method: 'PUT',
    body: form,
    headers: { Authorization: 'Bearer ' + signToken({ userId: h, role: 'landlord' }) },
  })
  assert.equal(response.status, 200)
  const image = (await l.getById(old.id, h)).photos[0]
  assert.match(image, /^\/uploads\/[a-f0-9-]+\.png$/)
  assert.deepEqual(Buffer.from(await (await fetch(url + image)).arrayBuffer()), png)
  await l.update(old.id, h, { ...legacy, photoOrder: JSON.stringify([0, image]) }, ['/uploads/new.png'])
  assert.deepEqual((await l.getById(old.id, h)).photos, ['/uploads/new.png', image])
  await assert.rejects(l.update(old.id, h, { ...legacy, photoOrder: '["/uploads/unrelated.jpg"]' }))
  await l.update(old.id, h, { ...legacy, photoOrder: '[]' })
  assert.deepEqual((await l.getById(old.id, h)).photos, [])
  const auth = { Authorization: 'Bearer ' + signToken({ userId: h, role: 'landlord' }) }
  const uploadFiles = async (count, existing = []) => {
    form.delete('photos')
    form.set('photoCount', String(count))
    for (let i = 0; i < count; i++)
      form.append('photos', new Blob([png], { type: 'image/png' }), 'room' + i + '.png')
    form.set(
      'photoOrder',
      JSON.stringify([...existing, ...Array.from({ length: count }, (_, index) => index)]),
    )
    const result = await fetch(url + '/api/listings/' + old.id, { method: 'PUT', body: form, headers: auth })
    assert.equal(result.status, 200)
    const saved = (await l.getById(old.id, h)).photos
    assert.equal(saved.length, count + existing.length)
    assert.equal(new Set(saved).size, saved.length)
    assert.deepEqual(saved.slice(0, existing.length), existing)
    for (const file of saved)
      assert.deepEqual(Buffer.from(await (await fetch(url + file)).arrayBuffer()), png)
    return saved
  }
  const three = await uploadFiles(3)
  const five = await uploadFiles(2, three)
  const ten = await uploadFiles(5, five)
  form.delete('photos')
  form.set('photoOrder', '[]')
  assert.equal(
    (await fetch(url + '/api/listings/' + old.id, { method: 'PUT', body: form, headers: auth })).status,
    400,
  )
  assert.deepEqual((await l.getById(old.id, h)).photos, ten)
  for (const file of ten) fs.unlinkSync(tmp + file)
  console.log('3, 5 and 10 photos, missing multipart files OK')
  process.chdir(previous)
  fs.unlinkSync(tmp + image)
  fs.rmdirSync(tmp + '/uploads')
  fs.rmdirSync(tmp)
  console.log('local upload, serving, cover order, preservation and deletion OK')
  server.close()
  await db.close()
}
run().catch((e) => {
  console.error(e.message, e.detail, e.stack.slice(0, 420))
  process.exit(1)
})
