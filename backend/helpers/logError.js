'use strict';

// The only way server code writes an error to the log (OWASP audit F-18). Error objects can carry the
// request body, mail recipients or tokens, so only the name, a cleaned message and the code location are kept.
const { redact } = require('./auditLog');

function describe(error) {
    if (!(error instanceof Error) && !(error && error.message)) return redact(error);
    // A parser quotes the text it could not read, which may be a sign-in request.
    const message = error.type || (error instanceof SyntaxError || error.name === 'SyntaxError' ? 'unreadable text' : redact(error.message));
    const places = String(error.stack || '').split('\n').filter(line => /^\s+at /.test(line)).slice(0, 4);
    return [`${error.name || 'Error'}: ${message}`, ...places].join('\n');
}

module.exports = (label, error) => console.error(`${label} ${describe(error)}`);
