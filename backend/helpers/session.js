'use strict';

// One place that decides whether a token still belongs to an active account (OWASP audit F-03).
// HTTP requests and Socket.IO connections both use it, so they cannot disagree.
// The token travels only in a cookie that page scripts cannot read (OWASP audit H-04).
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const cfg = require('../config/config');
const { objectIdOf } = require('./requestFields');
const { normalizePermissions, extractEnglishRoleTitle } = require('./rolePermissions');

const ALGORITHM = 'HS256';
const LIFETIME = 24 * 60 * 60; // seconds, for the token and its cookie
const sessionError = (status, message) => Object.assign(new Error(message), { status });
const invalid = () => sessionError(401, 'Session expired or invalid token. Please log in again.');
const unavailable = () => sessionError(503, 'The service is temporarily unavailable. Please try again.');

// Tokens issued before this field existed carry no version and count as version 0.
const versionOf = value => Number(value && value.tokenVersion) || 0;

const inProduction = () => process.env.NODE_ENV === 'production';
// "__Host-" makes the browser accept the cookie only over HTTPS and only from this exact host.
const cookieName = () => (inProduction() ? '__Host-bas_session' : 'bas_session');
const cookieOptions = () => ({ httpOnly: true, secure: inProduction(), sameSite: 'strict', path: '/' });

/**
 * Starts a session: the browser keeps the token in its cookie. The returned session number is not
 * a secret. Pages send it back so that a tab with an earlier sign-in cannot act for a newer one.
 */
function startSession(response, user, roleName, email) {
    const sessionId = crypto.randomUUID();
    const token = jwt.sign(
        { userId: user._id, role: roleName, email, tokenVersion: versionOf(user), sid: sessionId },
        process.env.JWT_SECRET,
        { algorithm: ALGORITHM, expiresIn: LIFETIME }
    );
    response.cookie(cookieName(), token, { ...cookieOptions(), maxAge: LIFETIME * 1000 });
    return sessionId;
}

const endSession = response => response.clearCookie(cookieName(), cookieOptions());

/** The token in the request's Cookie header, or undefined. */
function tokenFrom(headers) {
    const start = `${cookieName()}=`;
    const part = String((headers && headers.cookie) || '').split(';').map(item => item.trim()).find(item => item.startsWith(start));
    return (part && part.slice(start.length)) || undefined;
}

function readClaims(token) {
    try {
        return jwt.verify(token, cfg.jwtSecret, { algorithms: [ALGORITHM] });
    } catch (error) {
        throw invalid();
    }
}

/** Current identity of the token's owner. Role and permissions always come from the database. */
async function loadSession(claims) {
    const userId = objectIdOf(claims && claims.userId);
    if (!userId) throw invalid();
    if (mongoose.connection.readyState !== 1) throw unavailable();

    let user;
    try {
        const User = require('../server/Project/User/models/user.model');
        user = await User.findById(userId).select('role isActive tokenVersion').populate('role').lean();
    } catch (error) {
        throw unavailable();
    }
    if (!user || user.isActive === false || versionOf(user) !== versionOf(claims)) throw invalid();

    // An account without a role has always been treated as a customer.
    const role = extractEnglishRoleTitle(user.role) || 'Customer';
    return {
        ...claims,
        userId,
        role,
        roleId: user.role ? String(user.role._id) : null,
        permissions: normalizePermissions(user.role && user.role.permissions, role)
    };
}

module.exports = { startSession, endSession, tokenFrom, readClaims, loadSession };
