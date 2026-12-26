// The MongoDB driver loads "os" with import(), which Jest 29 refuses without an experimental flag.
module.exports = {
    process: source => ({ code: source.replace(/\bimport\('os'\)/g, "Promise.resolve(require('os'))") })
};
