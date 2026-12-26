'use strict';

/** Copy only the listed fields, so request bodies never reach the database as they are. */
const pickFields = (body, fields) => {
    const source = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
    return Object.fromEntries(fields
        .filter(key => Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined)
        .map(key => [key, source[key]]));
};

const TEXT_ID = /^[a-f\d]{24}$/i;
/** A 24-character hex id as a string, or null for anything else (operators and objects included). */
const objectIdOf = value => {
    const id = value && value._bsontype ? String(value) : value;
    return typeof id === 'string' && TEXT_ID.test(id) ? id : null;
};

module.exports = { pickFields, objectIdOf };
