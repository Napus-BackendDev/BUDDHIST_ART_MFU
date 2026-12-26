const { tokenFrom, readClaims, loadSession } = require('../helpers/session');

const CODES = { 401: '40102', 503: '50300' };

// A page sends the number of the sign-in it shows. Another number means that this browser has signed in
// again since, so the page must reload its account before it may act.
const isOtherSignIn = (req, claims) => {
    const shown = req.headers['x-session-id'];
    return Boolean(shown) && shown !== claims.sid;
};

const authMiddleware = async (req, res, next) => {
    const token = tokenFrom(req.headers);

    if (!token) {
        return res.status(401).json({
            message: "Authentication required. Please provide a valid token.",
            code: "40101"
        });
    }

    try {
        const claims = readClaims(token);
        if (isOtherSignIn(req, claims)) {
            return res.status(401).json({ message: 'This browser has signed in again. Please reload the page.', code: '40103' });
        }
        req.user = await loadSession(claims);
    } catch (error) {
        const status = error.status || 503;
        return res.status(status).json({ message: error.message, code: CODES[status] });
    }
    return next();
};

// Public profile reads may include a valid session to retrieve one's own details.
// Scripts cannot remove the cookie, so a page without a session number is a visitor's page:
// a cookie that no longer works must not keep that visitor away from public pages.
authMiddleware.optional = async (req, res, next) => {
    const token = tokenFrom(req.headers);
    if (!token) return next();
    if (req.headers['x-session-id']) return authMiddleware(req, res, next);
    try {
        req.user = await loadSession(readClaims(token));
    } catch (error) {
        if (error.status !== 401) return res.status(503).json({ message: error.message, code: CODES[503] });
    }
    return next();
};

module.exports = authMiddleware;
