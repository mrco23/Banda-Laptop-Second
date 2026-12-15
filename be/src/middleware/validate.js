// Validates req.body / req.query with a Joi schema.
// On failure responds 422 with a FastAPI-style { detail: [...] } list.
const JOI_OPTIONS = {
  abortEarly: false, // report every invalid field, not just the first
  stripUnknown: true, // drop fields the schema does not know about
  errors: { wrap: { label: false } },
}

export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source] ?? {}, JOI_OPTIONS)
    if (error) {
      return res.status(422).json({
        detail: error.details.map((d) => ({
          type: d.type,
          loc: [source, ...d.path],
          msg: d.message,
        })),
      })
    }
    // req.query is a read-only getter in Express 5, so keep parsed data separately.
    req.validated = { ...(req.validated || {}), [source]: value }
    next()
  }
}
