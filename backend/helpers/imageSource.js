'use strict';

// Which image addresses may be saved (OWASP audit F-07): files of this system, Google Drive,
// and the MFU Drive folder this system is configured to use.
const mfuDrive = require('./mfuDrive');
const { mediaPath } = require('./mediaLinks');
const { hidesPath } = require('./publicFiles');

const GOOGLE = /^(drive\.google\.com|drive\.usercontent\.google\.com|lh\d+\.googleusercontent\.com)$/;
const fail = () => Object.assign(
    new Error('Image links must be files uploaded to this system, Google Drive links, or files in the configured MFU Drive folder.'),
    { status: 400 }
);
const origin = value => { try { return new URL(value).origin; } catch (error) { return null; } };
const ownOrigins = () => [process.env.BASE_SERVER_URL, ...String(process.env.CLIENT_URL || '').split(',')]
    .map(value => origin(String(value || '').trim())).filter(Boolean);

const driveFolders = () => {
    const { webDavUrl, publicUrl, shareUrl } = mfuDrive.config();
    return [webDavUrl, publicUrl, shareUrl].filter(Boolean);
};
/** True only for addresses inside the configured folder. MFU Drive credentials go nowhere else. */
const isConfiguredDrive = value => {
    if (hidesPath(value)) return false;
    let href;
    try { href = new URL(value).href; } catch (error) { return false; }
    return driveFolders().some(folder => href.startsWith(`${folder}/`));
};

const foldersOf = owner => [owner && owner.studentId, owner && owner._id].filter(Boolean)
    .map(id => new RegExp(`^account/(Artist|User)/${String(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}_[^/]*/(Profile|Artwork|Submission)/`, 'i'));

/**
 * @param {object} rules
 *   known    values already saved on the record; keeping one is always allowed
 *   shown    paths the caller received as a signed link (mediaLinks.shownTo)
 *   owner    when set, other files under /account must be in this account's own folders ({} = no folders)
 *   anyDrive accept every https link on the MFU Drive host (profile pictures; the server never fetches them)
 */
function isAllowed(value, { known = [], shown = new Set(), owner = null, anyDrive = false } = {}) {
    if (value === null || value === undefined || value === '') return true;
    if (typeof value !== 'string' || value.length > 2000) return false;
    const text = value.trim();
    if (known.includes(value) || known.includes(text)) return true;

    const url = (() => { try { return new URL(text); } catch (error) { return null; } })();
    if (url && (url.username || url.password)) return false;
    if (url && url.protocol === 'https:' && !url.port && GOOGLE.test(url.hostname)) return true;

    const isSystemAddress = /^\/(?!\/)/.test(text) || (url && ownOrigins().includes(url.origin)) || isConfiguredDrive(text);
    if (isSystemAddress) {
        if (hidesPath(text)) return false;
        const file = mediaPath(text);
        if (file) {
            if (/^account\/User\/[^/]+\/(?!Profile\/)/i.test(file)) return false;
            return !owner || /^system\//i.test(file) || shown.has(file) || foldersOf(owner).some(folder => folder.test(file));
        }
        return !owner && isConfiguredDrive(text) && !/\/(account|system)\//i.test(decodeURI(text));
    }
    return Boolean(anyDrive && url && url.protocol === 'https:' && !url.port && url.hostname === 'mfudrive.mfu.ac.th');
}

/** Checks `image` and `images` of one record and throws a 400 error when a value is not allowed. */
function assertImages(record, rules, fields = ['image', 'images']) {
    for (const field of fields) {
        const values = record && record[field];
        for (const value of Array.isArray(values) ? values : [values]) {
            if (!isAllowed(value, rules)) throw fail();
        }
    }
}

const imagesOf = record => (record ? [record.image, ...(Array.isArray(record.images) ? record.images : [])].filter(Boolean) : []);

module.exports = { isAllowed, isConfiguredDrive, assertImages, imagesOf };
