'use strict';

const logError = require('../../../../helpers/logError');
const axios = require('axios');
const sharp = require('sharp');
const mongoose = require('mongoose');
const Submission = require('../models/submission.model');
const { isConfiguredDrive } = require('../../../../helpers/imageSource');

const cache = new Map();
const pending = new Map();
const MAX_BYTES = 50 * 1024 * 1024;
const CACHE_BYTES = 256 * 1024 * 1024;
const TTL = 60 * 60 * 1000;
let cachedBytes = 0;

function allowedUrl(value) {
    const url = new URL(value);
    const allowed = ['drive.google.com', 'drive.usercontent.google.com', 'mfudrive.mfu.ac.th'].includes(url.hostname)
        || /^lh\d+\.googleusercontent\.com$/.test(url.hostname);
    if (!allowed || url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) {
        throw new Error('Unsupported image host');
    }
    return url;
}

async function download(value) {
    let url = allowedUrl(value);
    for (let i = 0; i < 5; i++) {
        const headers = { 'User-Agent': 'BuddhistArtMFU/1.0' };
        // The account of this system is sent only to its own folder, never to another share (F-07).
        if (process.env.MFU_DRIVE_USERNAME && isConfiguredDrive(url.href)) {
            headers['Authorization'] = 'Basic ' + Buffer.from(`${process.env.MFU_DRIVE_USERNAME}:${process.env.MFU_DRIVE_PASSWORD || ''}`).toString('base64');
        }
        const response = await axios.get(url.href, {
            responseType: 'arraybuffer', timeout: 45000, maxContentLength: MAX_BYTES,
            maxRedirects: 0, validateStatus: () => true, headers
        });
        if ([301, 302, 303, 307, 308].includes(response.status) && response.headers.location) {
            url = allowedUrl(new URL(response.headers.location, url).href);
            continue;
        }
        if (response.status !== 200 || !/^image\/(jpeg|pjpeg|jfif|png|webp|gif)\b/i.test(response.headers['content-type'] || '')) {
            throw new Error(`Image provider returned HTTP ${response.status} with content-type: ${response.headers['content-type']}`);
        }
        const input = Buffer.from(response.data);
        if (input.length > MAX_BYTES) throw new Error('Image exceeds size limit');
        return sharp(input, { limitInputPixels: 150000000 }).rotate()
            .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
            .jpeg({ quality: 85 }).toBuffer();
    }
    throw new Error('Too many image redirects');
}

async function loadImage(source) {
    const url = allowedUrl(source);
    let candidates = [url.href];
    if (url.hostname === 'drive.google.com') {
        const id = url.searchParams.get('id') || (url.pathname.match(/\/file\/d\/([^/]+)/) || [])[1];
        if (!id || !/^[\w-]+$/.test(id)) throw new Error('Invalid Drive file ID');
        candidates = [`https://lh3.googleusercontent.com/d/${id}`, `https://drive.google.com/uc?export=download&id=${id}`];
    }
    for (const candidate of candidates) {
        try { return await download(candidate); } catch (_) { /* Try the other public image endpoint. */ }
    }
    throw new Error('Image is unavailable or not publicly shared');
}

async function cachedImage(source) {
    const entry = cache.get(source);
    if (entry && entry.expires > Date.now()) return entry.buffer;
    if (entry) { cachedBytes -= entry.buffer.length; cache.delete(source); }
    if (pending.has(source)) return pending.get(source);
    const task = loadImage(source).then(buffer => {
        while (cachedBytes + buffer.length > CACHE_BYTES && cache.size) {
            const key = cache.keys().next().value;
            cachedBytes -= cache.get(key).buffer.length;
            cache.delete(key);
        }
        cache.set(source, { buffer, expires: Date.now() + TTL });
        cachedBytes += buffer.length;
        return buffer;
    }).finally(() => pending.delete(source));
    pending.set(source, task);
    return task;
}

// Reuse the same host, redirect, size and image decoding checks for certificates.
exports.getImageBuffer = cachedImage;

exports.onImage = async (req, res) => {
    const id = req.params.artworkId;
    if (!/^[a-f\d]{24}$/i.test(id || '') || !mongoose.Types.ObjectId.isValid(id)) return res.sendStatus(400);
    try {
        const access = require('../../../../middleware/submissionAccessMiddleware');
        const { STATUS_CODES, hasCode } = require('../../Settings/statusCodes');
        const document = await Submission.findOne({ 'assignments.artworks._id': id })
            .select('artist assignments.artworks._id assignments.artworks.owner assignments.artworks.image assignments.artworks.images assignments.artworks.status')
            .populate('assignments.artworks.status').lean();
        const artwork = document?.assignments?.flatMap(a => a.artworks || []).find(a => String(a._id) === id);
        const index = Math.max(0, Math.min(4, Number.parseInt(req.query.index, 10) || 0));
        const sources = Array.isArray(artwork?.images) && artwork.images.length
            ? artwork.images.filter(Boolean)
            : (artwork?.image ? [artwork.image] : []);
        const source = sources[index] || artwork?.image;
        if (!source) return res.sendStatus(404);
        const published = hasCode(artwork.status, STATUS_CODES.APPROVED);
        if (!published && !access.canReadSubmissions(req) && !access.isOwnWork(req, document, artwork)) return res.sendStatus(404);
        const buffer = await cachedImage(source);
        res.set('Cache-Control', published ? 'public, max-age=3600' : 'private, no-store');
        res.set('X-Content-Type-Options', 'nosniff');
        return res.type('jpeg').send(buffer);
    } catch (error) {
        logError(`Error loading image for artwork ${id}:`, error);
        return res.status(502).json({ message: 'Image is unavailable. Check the source link or upload an image file.' });
    }
};
