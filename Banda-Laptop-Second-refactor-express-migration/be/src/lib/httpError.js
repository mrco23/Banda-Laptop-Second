// Error with an HTTP status; the error handler renders it as { detail }
// (same shape as FastAPI's HTTPException, which the frontend reads).
export class HttpError extends Error {
  constructor(status, detail, headers = {}) {
    super(typeof detail === 'string' ? detail : 'HTTP error')
    this.status = status
    this.detail = detail
    this.headers = headers
  }
}

// Throws if a Supabase query returned an error, otherwise returns its data.
export function unwrap({ data, error }) {
  if (error) throw error
  return data
}
