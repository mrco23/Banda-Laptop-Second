// Validates req.body / req.query with a zod schema.
// On failure responds 422 with a FastAPI-style { detail: [...] } list.
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {})
    if (!result.success) {
      return res.status(422).json({
        detail: result.error.issues.map((issue) => ({
          type: issue.code,
          loc: [source, ...issue.path],
          msg: issue.message,
        })),
      })
    }
    // req.query is a read-only getter in Express 5, so keep parsed data separately.
    req.validated = { ...(req.validated || {}), [source]: result.data }
    next()
  }
}
