'use strict';

// Signed links for files that are not served directly (OWASP audit F-08).
// The database keeps the original URL. Responses carry /api/v1/media/<scope><expiry>.<viewer>/<signature>/<path>
// and requests that send such a link back are turned into the original URL before anything is saved.
//   p = private: payment slips and work that is not approved. Lives up to 15 minutes, never cached.
//   d = daily: approved work, profile pictures and news. The same link all day, so browsers can cache it.
const crypto = require('crypto');
const mfuDrive = require('./mfuDrive');
const { storedUrl, hidesPath } = require('./publicFiles');
const { STATUS_CODES, hasCode } = require('../server/Project/Settings/statusCodes');

const PREFIX = '/api/v1/media/';
const STEP = 5 * 60;
const PRIVATE_LIFE = 15 * 60;
const DAY = 24 * 60 * 60;
const IMAGE = /\.(jpe?g|jfif|png|gif|webp)$/i;
const LINK = /(?:https?:\/\/[^/"'\s\\]+)?\/api\/v1\/media\/([pd])([0-9a-z]{1,10})\.([\w-]{1,20})\/([\w-]{43})\/([^"'\s\\?#]+)/g;

const digest = text => {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET is required to sign media links.');
    return crypto.createHmac('sha256', `media-links:${secret}`).update(text).digest('base64url');
};
const encodePath = value => value.split('/').map(encodeURIComponent).join('/')
    .replace(/['()]/g, mark => `%${mark.charCodeAt(0).toString(16)}`);
const signatureOf = (scope, expiry, viewer, relativePath) => digest([scope, expiry, viewer, relativePath].join('\n'));

/** Identifies who a link was issued to and with which rights, without revealing either. */
const viewerOf = user => (user && user.userId
    ? digest(['viewer', user.userId, user.tokenVersion || 0, user.role, JSON.stringify(user.permissions || {})].join('\n')).slice(0, 16)
    : 'guest');

/** Path of an image that may only be opened through a signed link, or null. */
function mediaPath(value) {
    if (typeof value !== 'string' || value.length > 2000 || !/\/(account|system)\//i.test(value) || hidesPath(value)) return null;
    let relativePath;
    try { relativePath = mfuDrive.relativePathFromStoredUrl(value); } catch (error) { return null; }
    if (!relativePath) return null;
    relativePath = relativePath.replace(/^(?:uploads\/)+/i, '');
    if (!/^(account|system)\//i.test(relativePath) || !IMAGE.test(relativePath)) return null;
    if (/^system\/signature\//i.test(relativePath)) return null;
    return relativePath;
}

/** False when an address with this path would lead to a different file. */
const isOwnPath = relativePath => mediaPath(`/${encodePath(relativePath)}`) === relativePath;

function link(relativePath, { isPublic = false, user = null, now = Date.now() } = {}) {
    const seconds = Math.floor(now / 1000);
    const scope = isPublic ? 'd' : 'p';
    const viewer = isPublic ? 'all' : viewerOf(user);
    const expiry = (isPublic
        ? Math.floor(seconds / DAY) * DAY + 2 * DAY
        : Math.floor(seconds / STEP) * STEP + PRIVATE_LIFE).toString(36);
    return `${PREFIX}${scope}${expiry}.${viewer}/${signatureOf(scope, expiry, viewer, relativePath)}/${encodePath(relativePath)}`;
}

/** Reads a link. Returns null when it was not signed here. */
function read(value) {
    const match = new RegExp(`^${LINK.source}(?:\\?.*)?$`).exec(String(value || ''));
    if (!match) return null;
    const [, scope, expiry, viewer, signature, encoded] = match;
    let relativePath;
    try { relativePath = decodeURIComponent(encoded); } catch (error) { return null; }
    const expected = Buffer.from(signatureOf(scope, expiry, viewer, relativePath));
    const given = Buffer.from(signature);
    if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
    return { relativePath, viewer, isPublic: scope === 'd', expiresAt: parseInt(expiry, 36) * 1000 };
}

// Work is public once it is approved (or reserved by a buyer); this mirrors artworkAccessMiddleware.readQuery.
const isPublished = item => {
    const status = item && item.status;
    const state = status && status.approval ? status.approval : status;
    return hasCode(state, STATUS_CODES.APPROVED) || hasCode(state, STATUS_CODES.RESERVED);
};
const isPublicPath = relativePath => /^system\//i.test(relativePath) || /^account\/[^/]+\/[^/]+\/Profile\//i.test(relativePath);
const isWorkPath = relativePath => /^account\/Artist\/[^/]+\/(Artwork|Submission)\//i.test(relativePath);

// A payment slip belongs to an order or to the answer of an upload. An artwork, news item or account (these have
// a title or a name) that points at one was filled in by hand before addresses were checked.
const isSlipPath = relativePath => /^account\/User\/[^/]+\/Order\//i.test(relativePath);
const holdsSlip = (holder, key) => key === 'url' || (key === 'image' && !('title' in holder) && !('name' in holder));

// The only fields that hold pictures (url and urls: the answer to an upload). What is saved in the first
// three is checked by imageSource.js. Any other text may come from a person and is never signed.
const PICTURE_FIELDS = new Set(['image', 'images', 'coverImage', 'url', 'urls']);

/** JSON.stringify replacer that swaps stored file URLs for signed links. */
function signer(user) {
    const published = new WeakSet();
    const pictures = new WeakSet();
    const uploads = new WeakSet();
    return function sign(key, value) {
        const isPicture = Array.isArray(this) ? pictures.has(this) : PICTURE_FIELDS.has(key);
        if (typeof value === 'string') {
            const relativePath = isPicture ? mediaPath(value) : null;
            if (!relativePath) return value;
            if (isSlipPath(relativePath) && !(Array.isArray(this) ? uploads.has(this) : holdsSlip(this, key))) return value;
            const isPublic = isPublicPath(relativePath)
                || (isWorkPath(relativePath) && (published.has(this) || (!Array.isArray(this) && isPublished(this))));
            return link(relativePath, { isPublic, user });
        }
        if (Array.isArray(value) && isPicture && !Array.isArray(this)) {
            pictures.add(value);
            if (key === 'urls') uploads.add(value);
            if (key === 'images' && isPublished(this)) published.add(value);
        }
        return value;
    };
}

/** Express: every JSON answer below this point carries signed links instead of stored file URLs. */
const signResponses = (request, response, next) => {
    const json = response.json.bind(response);
    response.json = body => {
        if (!body || typeof body !== 'object') return json(body);
        if (!response.get('Content-Type')) response.set('Content-Type', 'application/json');
        return response.send(JSON.stringify(body, signer(request.user)));
    };
    next();
};

/** Replaces signed links in received data with the stored URL. Expired links still count: the image was shown before. */
function restore(value, seen) {
    if (typeof value === 'string') {
        if (!value.includes(PREFIX)) return value;
        return value.replace(LINK, text => {
            const found = read(text);
            if (!found) return text;
            if (!seen.has(found.relativePath)) seen.set(found.relativePath, new Set());
            seen.get(found.relativePath).add(found.isPublic ? 'all' : found.viewer);
            return storedUrl(found.relativePath);
        });
    }
    if (!value || typeof value !== 'object') return value;
    for (const key of Object.keys(value)) {
        const next = restore(value[key], seen);
        if (next !== value[key]) value[key] = next;
    }
    return value;
}

/** Express: run after the body is parsed. request.restoredMedia lists the paths and who their links were issued to. */
const restoreBody = (request, response, next) => {
    request.restoredMedia = request.restoredMedia || new Map();
    if (request.body) request.body = restore(request.body, request.restoredMedia);
    if (next) next();
};

/** Paths in the request that came as a link issued to this very caller, or as a public link. */
const shownTo = request => new Set([...(request.restoredMedia || [])]
    .filter(([, viewers]) => viewers.has('all') || (request.user && viewers.has(viewerOf(request.user))))
    .map(([relativePath]) => relativePath));

module.exports = { PREFIX, IMAGE, viewerOf, mediaPath, link, read, signResponses, restoreBody, shownTo, isOwnPath };
