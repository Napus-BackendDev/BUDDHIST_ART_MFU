'use strict';

// Uploaded pictures are decoded and written again before they are stored (OWASP audit F-16),
// so a file that is not a picture, or carries anything besides the picture, never reaches storage.
const sharp = require('sharp');

const READABLE = new Set(['jpeg', 'png', 'webp', 'gif']);
const FORMATS = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.jfif': 'jpeg', '.png': 'png', '.webp': 'webp', '.gif': 'gif' };
const MIME = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
const MAX_PIXELS = 150000000;

const invalid = () => Object.assign(new Error('The file is not a valid image (jpeg, png, gif or webp).'), { status: 400 });

/** Returns { buffer, mimetype } in the format that the file extension promises. */
async function reencode(buffer, extension) {
    const target = FORMATS[String(extension || '').toLowerCase()];
    if (!target) throw invalid();
    try {
        // Slightly damaged pictures that browsers show are accepted; what is stored is the newly written picture.
        const animated = target === 'gif' || target === 'webp';
        const image = sharp(buffer, { animated, limitInputPixels: MAX_PIXELS, failOn: 'none' });
        const { format } = await image.metadata();
        if (!READABLE.has(format)) throw invalid();
        const picture = image.rotate().keepIccProfile();
        const output = target === 'jpeg' ? picture.flatten({ background: '#ffffff' }).jpeg({ quality: 92 })
            : target === 'webp' ? picture.webp({ quality: 92 })
                : picture[target]();
        return { buffer: await output.toBuffer(), mimetype: MIME[target] };
    } catch (error) {
        throw invalid();
    }
}

module.exports = { reencode, MAX_PIXELS };
