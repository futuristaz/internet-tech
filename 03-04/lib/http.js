// Request/response handling shared by all API routes.
// The API exchanges JSON only, so the Content-Type and Accept headers are checked
// explicitly instead of silently ignoring other formats.

const METHODS_WITH_BODY = new Set(['POST', 'PUT', 'PATCH']);

// 406 when the client won't accept JSON (e.g. Accept: application/xml).
// A missing Accept header or */* counts as accepting JSON.
export function requireJsonAccept(req, res, next) {
  if (!req.accepts('application/json')) {
    return res.status(406).json({
      error: 'Not Acceptable: this API only responds with application/json'
    });
  }

  return next();
}

// 415 when a request that carries a body isn't sent as JSON.
export function requireJsonBody(req, res, next) {
  if (METHODS_WITH_BODY.has(req.method) && !req.is('application/json')) {
    return res.status(415).json({
      error: 'Unsupported Media Type: send the request body as application/json'
    });
  }

  return next();
}

// JSON 404 for paths and methods no route handles (Express's default is an HTML page).
export function notFound(req, res) {
  return res.status(404).json({
    error: `Route not found: ${req.method} ${req.path}`
  });
}

// Last-resort error handler, so errors are JSON and never leak stack traces.
// Express recognizes error handlers by their four parameters, so `next` must stay.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  // Body that isn't valid JSON, including a top-level null or number
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Malformed JSON in request body'
    });
  }

  // Other client errors from the body parser (e.g. 413 body too large)
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({
      error: error.expose ? error.message : 'Bad request'
    });
  }

  console.error('Unhandled error:', error);
  return res.status(500).json({
    error: 'Internal server error'
  });
}
