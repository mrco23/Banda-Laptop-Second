import multer from 'multer'
import { HttpError } from '../lib/httpError.js'

export function notFound(req, res) {
  res.status(404).json({ detail: 'Not Found' })
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    res.set(err.headers)
    return res.status(err.status).json({ detail: err.detail })
  }

  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    return res.status(422).json({
      detail: [{ type: 'json_invalid', loc: ['body'], msg: 'JSON decode error' }],
    })
  }

  if (err instanceof multer.MulterError) {
    const msg =
      err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran gambar maksimal 5 MB.' : `Upload gagal: ${err.message}`
    return res.status(400).json({ detail: msg })
  }

  console.error(err)
  res.status(500).json({ detail: 'Internal Server Error' })
}
