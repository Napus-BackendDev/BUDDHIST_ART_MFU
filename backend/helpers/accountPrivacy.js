'use strict';

const { hasTabPermission, hasAdminAccess } = require('./rolePermissions');

// Personal data in account records (OWASP audit 2026-12-23, F-05).
// Every API response passes through redactAccounts (Settings/service/message.js), so a
// populated `artist` or `owner` cannot leak contact details from any endpoint.
const PUBLIC_FIELDS = ['_id', 'name', 'image', 'bio'];
const STAFF_FIELDS = ['_id', 'name', 'studentId', 'image', 'role', 'course', 'status'];

const pick = (value, fields) => Object.fromEntries(
    fields.filter(key => value[key] !== undefined).map(key => [key, value[key]])
);

const isPlainObject = value => {
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
};

// Old records can lack the ID and email keys, so profile fields next to contact data count too.
// Orders also carry contact and address, but none of these profile fields.
const isAccount = value => 'studentId' in value
    || Boolean(value.contact && typeof value.contact === 'object'
        && ('studentEmail' in value.contact || 'personalEmail' in value.contact))
    || (('contact' in value || 'address' in value)
        && ['role', 'bio', 'course', 'coverImage', 'isActive', 'tokenVersion', 'password'].some(key => key in value));

/** The part of one account that the signed-in user (or an anonymous visitor) may read. */
function visibleAccount(req, account) {
    const viewer = req && req.user;
    const { password, ...value } = account;
    if (hasTabPermission(req, 'users', 'view')) return value;
    if (viewer && viewer.userId && String(viewer.userId) === String(value._id)) return value;
    return pick(value, viewer && hasAdminAccess(viewer.permissions, viewer.role) ? STAFF_FIELDS : PUBLIC_FIELDS);
}

function redactAccounts(req, data) {
    if (!data || typeof data !== 'object' || hasTabPermission(req, 'users', 'view')) return data;
    if (Array.isArray(data)) return Array.from(data, item => redactAccounts(req, item));
    const value = typeof data.toObject === 'function' && data.$__ ? data.toObject() : data;
    if (!isPlainObject(value)) return data; // ObjectId, Date, Buffer
    const source = isAccount(value) ? visibleAccount(req, value) : value;
    return Object.fromEntries(Object.entries(source).map(([key, item]) => [key, redactAccounts(req, item)]));
}

module.exports = { PUBLIC_FIELDS, STAFF_FIELDS, visibleAccount, redactAccounts };
