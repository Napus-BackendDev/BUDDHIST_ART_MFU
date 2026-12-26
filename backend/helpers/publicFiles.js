'use strict';

// One place that turns stored paths and URLs into files inside backend/public (OWASP audit F-06, F-08).
const logError = require('./logError');
const fs = require('fs');
const path = require('path');
const mfuDrive = require('./mfuDrive');

const PUBLIC_ROOT = path.resolve(__dirname, '../public');

/** Absolute path of a file inside the root, or '' when it is missing or would leave the root. */
function insideRoot(relativePath, root = PUBLIC_ROOT) {
    const base = path.resolve(root);
    const target = path.resolve(base, String(relativePath || '').replace(/^[/\\]+/, ''));
    if (!target.startsWith(base + path.sep)) return '';
    try {
        // realpath also stops links that point outside the folder.
        const real = fs.realpathSync(target);
        return real.startsWith(fs.realpathSync(base) + path.sep) && fs.statSync(real).isFile() ? target : '';
    } catch (error) {
        return '';
    }
}

/** True when an address reads as another path once its %-codes are decoded, for example %2e%2e or %2f. */
function hidesPath(value) {
    let text = String(value).trim();
    if (/^https?:/i.test(text)) text = text.replace(/[?#].*$/s, '');
    const slashes = text.split('/').length;
    for (let round = 0; round < 5; round += 1) {
        if (/\\|\0|(^|\/)\.{1,2}(\/|$)/.test(text) || text.split('/').length !== slashes) return true;
        let next;
        try { next = decodeURIComponent(text); } catch (error) { return false; }
        if (next === text) return false;
        text = next;
    }
    return true;
}

/** Local file behind a stored image or attachment value, or ''. */
function resolveStoredPublicFile(value, root = PUBLIC_ROOT) {
    if (typeof value !== 'string' || !value.trim() || hidesPath(value)) return '';
    let stored = null;
    try { stored = mfuDrive.relativePathFromStoredUrl(value); } catch (error) { return ''; }
    const direct = stored && insideRoot(stored, root);
    if (direct) return direct;

    let clean;
    try { clean = decodeURIComponent(value.trim().replace(/[?#].*$/s, '').replace(/^https?:\/\/[^/]+/i, '')); } catch (error) { return ''; }
    if (clean.includes('/data/uploads/')) return insideRoot(`data/uploads/${clean.split('/data/uploads/')[1]}`, root);
    if (clean.includes('/uploads/')) return insideRoot(clean.split('/uploads/')[1], root);
    return insideRoot(clean, root);
}

/** Same, but fetches the file from MFU Drive when the local copy is gone. Call cleanup() afterwards. */
async function resolveStoredPublicFileAsync(value, root = PUBLIC_ROOT) {
    const localPath = resolveStoredPublicFile(value, root);
    if (localPath) return { filePath: localPath, cleanup: async () => undefined };
    if (!mfuDrive.isEnabled() || hidesPath(value)) return null;
    try {
        const relativePath = mfuDrive.relativePathFromStoredUrl(value);
        if (!relativePath) return null;
        const { filePath, cleanup } = await mfuDrive.materializeToTemp(relativePath);
        return { filePath, cleanup };
    } catch (error) {
        logError("[MFU Drive]", error);
        return null;
    }
}

/** URL kept in the database for a file under backend/public. The request's Host header is never used (F-16). */
function storedUrl(relativePath) {
    if (mfuDrive.isEnabled()) return mfuDrive.publicFileUrl(relativePath);
    return `${String(process.env.BASE_SERVER_URL || '').trim().replace(/\/+$/, '')}/${relativePath.replace(/[%?#]/g, encodeURIComponent)}`;
}

module.exports = { PUBLIC_ROOT, insideRoot, hidesPath, resolveStoredPublicFile, resolveStoredPublicFileAsync, storedUrl };
