// Test the production upload path without contacting a Cloudinary account.
const assert = require('node:assert/strict')
const path = require('node:path')
const { Writable } = require('node:stream')
const be = path.resolve(__dirname, '../astarent-backend') + '/'
process.env.NODE_ENV = 'production'
for (const key of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET', 'CLOUDINARY_URL'])
  process.env[key] = ''
const { listingUpload } = require(be + 'dist/middleware/listingUpload')
const { default: cloud, hasCloudinary } = require(be + 'dist/config/cloudinary')
const app = require(be + 'node_modules/express')()
app.post('/upload', listingUpload, (req, res) => res.json(req.files.map((f) => f.path)))
app.use((err, req, res, next) => res.status(err.statusCode || 500).json({ error: err.message }))
async function run() {
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.on('listening', resolve))
  try {
    const form = new FormData()
    form.set('photos', new Blob([Buffer.from([255, 216, 255, 217])], { type: 'image/jpeg' }), 'photo.jpg')
    const send = () =>
      fetch('http://127.0.0.1:' + server.address().port + '/upload', { method: 'POST', body: form })
    assert.equal(hasCloudinary(), false)
    assert.equal((await send()).status, 503)
    cloud.config({ cloud_name: 'fake', api_key: 'test', api_secret: 'test' })
    assert.equal(hasCloudinary(), true)
    const url = 'https://res.cloudinary.com/fake/image/upload/astarent/room.jpg'
    let error = null
    cloud.uploader.upload_stream = (options, callback) => {
      assert.equal(options.folder, 'astarent')
      return new Writable({
        write(bytes, encoding, done) {
          done()
        },
        final(done) {
          callback(error, { secure_url: url, bytes: 4, public_id: 'room' })
          done()
        },
      })
    }
    const response = await send()
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), [url])
    error = new Error('mock SDK error')
    const failed = await send()
    assert.equal(failed.status, 502)
    assert(!JSON.stringify(await failed.json()).includes(error.message))
    console.log('Cloudinary mock: missing credentials, secure URL and upload failure OK')
  } finally {
    server.close()
  }
}
run().catch((error) => {
  console.error(error)
  process.exit(1)
})
