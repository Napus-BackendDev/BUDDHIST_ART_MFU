'use strict';

// Security audit trail (OWASP audit F-18): one JSON line per event on standard output.
// Only the fields below are written. Headers, bodies, tokens and contact data never are.
const { objectIdOf } = require('./requestFields');

const EMAIL = /[^\s"'<>@/:,;(){}[\]]+(?:@|%40)[^\s"'<>@/:,;(){}[\]]+/gi;
const TOKEN = /\b[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g;
// The signature of a file link (43 characters), also when parts of it are percent-encoded.
const LINK = /[\w%-]{40,}/g;
const withoutLinks = value => String(value).replace(LINK, '[link]');
const redact = value => withoutLinks(value === undefined || value === null ? '' : value)
    .replace(TOKEN, '[token]')
    .replace(EMAIL, '[email]')
    .slice(0, 300);

// Route segments are kept only when they look like route names or record ids.
const safePath = url => String(url || '').split('?')[0].split('/')
    .map(part => (/^[a-z0-9-]{0,40}$/i.test(part) ? part : '[value]')).join('/').slice(0, 200);

const DETAILS = ['reason', 'targetId', 'fromRole', 'toRole', 'count', 'resource', 'action'];

function audit(event, request, details = {}) {
    const user = (request && request.user) || {};
    const entry = {
        type: 'security',
        time: new Date().toISOString(),
        event,
        actorId: objectIdOf(details.actorId || user.userId),
        actorRole: user.role ? redact(user.role) : null,
        ip: (request && request.ip) || null
    };
    if (request && request.method) {
        entry.method = request.method;
        entry.path = safePath(request.originalUrl || request.url);
    }
    if (details.status) entry.status = Number(details.status);
    for (const key of DETAILS) {
        if (details[key] !== undefined && details[key] !== null) {
            entry[key] = typeof details[key] === 'number' ? details[key] : redact(details[key]);
        }
    }
    console.info(JSON.stringify(entry));
}

const DENIED = { 401: 'unauthenticated', 403: 'forbidden', 429: 'rate_limited' };

/** Records refused API requests. A flood from one address is recorded once per rate-limit window. */
const auditDenied = (request, response, next) => {
    response.on('finish', () => {
        const event = DENIED[response.statusCode];
        if (!event || response.locals.audited) return;
        const limit = request.rateLimit;
        if (response.statusCode === 429 && limit && limit.used > limit.limit + 1) return;
        audit(event, request, { status: response.statusCode });
    });
    next();
};

/** Records successful changes made through the routes it is mounted on. */
const auditChanges = event => (request, response, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method) && !/\/explore\/?$/.test(request.path)) {
        response.on('finish', () => {
            if (response.statusCode < 200 || response.statusCode >= 300) return;
            const body = request.body || {};
            audit(event, request, {
                action: { POST: 'create', DELETE: 'delete' }[request.method] || 'update',
                resource: safePath(request.originalUrl).split('/')[4],
                targetId: objectIdOf(body._id || body.id)
            });
        });
    }
    next();
};

module.exports = { audit, auditDenied, auditChanges, redact, withoutLinks };
