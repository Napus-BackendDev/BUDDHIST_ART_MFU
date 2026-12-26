const logError = require('../helpers/logError');
const express = require('express');
const nocache = require("nocache");
const nosniff = require("dont-sniff-mimetype");
const xssFilter = require("x-xss-protection");
const ienoopen = require("ienoopen");
const compression = require("compression");
const morgan = require("morgan");
const path = require("path");

const { ipCheckMiddleware, requireOwnSite } = require('../config/corsAndIP');
const { createApiLimiter } = require('../config/rateLimit');

const { auditDenied, withoutLinks } = require('../helpers/auditLog');

module.exports = function (app) {

    app.use(express.json({ limit: '10mb' }));
    app.use(express.urlencoded({ limit: '10mb', extended: true }));

    // Nothing the API sends may run as a page or be framed by another site (OWASP audit H-09).
    app.use((req, res, next) => {
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        next();
    });

    app.use('/api/v1', auditDenied);
    app.use('/api', requireOwnSite);
    app.use(compression());
    // DISABLE_IP_BLOCKING turns off only the address allowlist. The rate limiter is always on (OWASP audit F-17).
    const allowlistEnabled = process.env.DISABLE_IP_BLOCKING === 'false' ||
        (process.env.NODE_ENV === 'production' && process.env.DISABLE_IP_BLOCKING !== 'true');
    if (allowlistEnabled) app.use('/api/v1', ipCheckMiddleware);
    app.use('/api/v1', createApiLimiter());
    // A signed link works for whoever holds it, so it must not be written to the log.
    // Query strings can hold names or email addresses. They are left out of both address fields.
    // Misspelled links are logged too, because they answer 404, but without their signature.
    const withoutQuery = value => withoutLinks(String(value || '').split('?')[0]) || undefined;
    morgan.token('url', req => withoutQuery(req.originalUrl || req.url));
    morgan.token('referrer', req => withoutQuery(req.headers.referer || req.headers.referrer));
    const isMedia = req => /^(?:https?:\/\/[^/]*)?\/+api\/+v1\/+media\//i.test(req.originalUrl);
    if (process.env.NODE_ENV === 'production') {
        app.use(morgan('combined', { skip: isMedia })); // ใช้ log format ที่เหมาะสม
    } else {
        app.use(morgan('dev', { skip: isMedia })); // ใช้ log format สำหรับ development
    }

    app.disable("x-powered-by");
    app.use(ienoopen());
    app.use(nocache());
    app.use(nosniff());
    app.use(xssFilter());

    // Everything under /account (slips, order PDFs, artwork, profile pictures) and the official signature
    // is private. It leaves only through the order endpoints and the signed links of /api/v1/media.
    app.use((req, res, next) => {
        let pathname;
        try {
            pathname = path.posix.normalize(decodeURIComponent(req.path).replace(/\\/g, '/'));
        } catch (error) {
            return res.sendStatus(400);
        }
        if (/^\/(?:uploads\/+)*(?:account|system[. ]*\/+signature)[. ]*(?:\/|$)/i.test(pathname)) {
            return res.sendStatus(404);
        }
        return next();
    });

    const staticOptions = {
        dotfiles: 'deny',
        setHeaders: (res, filePath) => {
            if (/\.jfif$/i.test(filePath)) {
                res.setHeader('Content-Type', 'image/jpeg');
            }
        }
    };

    app.use(express.static(path.join(__dirname, "../public"), staticOptions));

    // Serve uploads folder by aliasing it to the root public folder
    app.use('/uploads', express.static(path.join(__dirname, "../public"), staticOptions));

    // Handle errors
    app.use((err, req, res, next) => {
        if (err.type === 'origin.blocked') return res.status(403).send({ message: "This address may not use the API." });
        logError('[Request]', err);
        // Unreadable or oversized bodies are the caller's mistake and keep their own status.
        if (err.type && err.status >= 400 && err.status < 500) {
            return res.status(err.status).send({ message: "The request could not be read." });
        }
        return res.status(500).send({ message: "Internal Server Error" });
    });
};
