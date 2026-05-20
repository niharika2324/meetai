// Central error handler — must have 4 params so Express recognises it as error middleware
function errorHandler(err, _req, res, _next) {
  // Never forward upstream API status codes (e.g. Anthropic 404 / OpenAI 401)
  // as our own HTTP status — those are internal implementation details.
  const isAxiosError = Boolean(err.isAxiosError || err.config);
  const status = isAxiosError ? 502 : (err.statusCode || err.status || 500);
  const message = err.message || 'Internal Server Error';

  console.error(`[${status}] ${message}`);

  res.status(status).json({ success: false, message });
}

module.exports = errorHandler;
