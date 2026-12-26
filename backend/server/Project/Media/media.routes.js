'use strict';

const logError = require('../../../helpers/logError');
const path = require('path');
const router = require('express').Router();
const auth = require('../../../middleware/authMiddleware');
const mfuDrive = require('../../../helpers/mfuDrive');
const mediaLinks = require('../../../helpers/mediaLinks');
const { insideRoot, PUBLIC_ROOT } = require('../../../helpers/publicFiles');

const TYPES = { '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp' };

// A page that stays open longer than its links asks for a new one. The caller must be the person the
// link was issued to, with the same role and rights as then.
router.post('/renew', auth, (request, response) => {
    const found = mediaLinks.read(request.body && request.body.url);
    if (!found || found.isPublic || found.viewer !== mediaLinks.viewerOf(request.user)) {
        return response.status(403).json({ code: '40300', message: 'This link cannot be renewed. Reload the page.' });
    }
    return response.json({ code: 20000, data: { url: mediaLinks.link(found.relativePath, { user: request.user }) } });
});

router.get(/.*/, async (request, response) => {
    const found = mediaLinks.read(request.originalUrl);
    if (!found || found.expiresAt <= Date.now() || !mediaLinks.isOwnPath(found.relativePath)) {
        return response.status(403).json({ code: '40300', message: 'This link is invalid or has expired.' });
    }
    const type = TYPES[path.extname(found.relativePath).toLowerCase()] || 'image/jpeg';
    const headers = () => {
        response.removeHeader('Expires');
        response.removeHeader('Pragma');
        response.removeHeader('Surrogate-Control');
        response.set({
            'Content-Type': type,
            'Cache-Control': found.isPublic ? 'public, max-age=86400' : 'private, no-store',
            'Content-Security-Policy': "default-src 'none'; sandbox",
            'X-Content-Type-Options': 'nosniff'
        });
    };
    try {
        if (insideRoot(found.relativePath)) {
            headers();
            return response.sendFile(found.relativePath, { root: PUBLIC_ROOT, cacheControl: false, dotfiles: 'deny' }, error => {
                if (error && !response.headersSent) response.sendStatus(404);
            });
        }
        if (!mfuDrive.isEnabled()) return response.sendStatus(404);
        const stream = await mfuDrive.downloadStream(found.relativePath);
        headers();
        stream.on('error', () => response.destroy());
        response.on('close', () => stream.destroy());
        return stream.pipe(response);
    } catch (error) {
        logError('[Media] Could not read a stored file:', error);
        return response.sendStatus(error.status === 404 ? 404 : 502);
    }
});

module.exports = router;
