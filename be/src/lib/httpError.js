export class HttpError extends Error {
  constructor(status, detail, headers = {}) {
    super(typeof detail === 'string' ? detail : 'HTTP error')
    this.status = status
    this.detail = detail
    this.headers = headers
  }
}

export function unwrap({ data, error }) {
  if (error) throw error
  return data
}
