import { randomUUID } from 'node:crypto'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import path from 'node:path'
import multer from 'multer'
import { hasCloudinary } from '../config/cloudinary'
import type { RequestHandler } from 'express'
import { upload } from './upload'

export const uploadsDirectory = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(__dirname, '../../uploads')

const local = !hasCloudinary() && !process.env.RENDER && process.env.NODE_ENV !== 'production'
const formats = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
])
function invalidImage() {
  return Object.assign(new Error('Выберите фотографию в формате JPEG, PNG или WebP.'), { statusCode: 400 })
}

// Local development uses the directory already served at /uploads by Express.
const disk: multer.StorageEngine = {
  _handleFile(_req, file, done) {
    const parts: Buffer[] = []
    file.stream.on('data', (chunk: Buffer) => parts.push(chunk))
    file.stream.on('end', async () => {
      const data = Buffer.concat(parts)
      const ext = formats.get(file.mimetype)
      const valid =
        ext === 'jpg'
          ? data.length >= 4 && data[0] === 255 && data[1] === 216 && data[2] === 255
          : ext === 'png'
            ? data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
            : ext === 'webp' &&
              data.toString('ascii', 0, 4) === 'RIFF' &&
              data.toString('ascii', 8, 12) === 'WEBP'
      if (!valid) return done(invalidImage())
      const filename = randomUUID() + '.' + ext
      const dir = uploadsDirectory
      try {
        await mkdir(dir, { recursive: true })
        await writeFile(path.join(dir, filename), data, { flag: 'wx' })
        done(null, { filename, path: '/uploads/' + filename, size: data.length })
      } catch (e) {
        done(e as Error)
      }
    })
  },
  _removeFile(_req, file, done) {
    unlink(path.resolve(uploadsDirectory, path.basename(file.filename)))
      .then(() => done(null))
      .catch(done)
  },
}

const receivePhotos = (
  local
    ? multer({
        storage: disk,
        fileFilter: (_req, file, done) =>
          formats.has(file.mimetype) ? done(null, true) : done(invalidImage()),
        limits: { files: 10, fileSize: 5 * 1024 * 1024 },
      })
    : upload
).array('photos', 10)

export const listingUpload: RequestHandler = (req, res, next) => {
  receivePhotos(req, res, (err) => {
    if (!err) return next()
    if (err.code === 'LIMIT_FILE_SIZE' || err.statusCode === 400 || err.statusCode === 503) return next(err)
    if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE')
      return res.status(400).json({ success: false, error: 'Можно сохранить до 10 фотографий' })
    return res
      .status(502)
      .json({ success: false, error: 'Не удалось загрузить фотографии. Повторите попытку.' })
  })
}
