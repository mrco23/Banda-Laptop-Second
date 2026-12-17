const JOI_OPTIONS = {
  abortEarly: false, 
  stripUnknown: true, 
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
    req.validated = { ...(req.validated || {}), [source]: value }
    next()
  }
}
