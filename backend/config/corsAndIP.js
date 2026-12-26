// middlewares/corsAndIP.js
const cors = require('cors');
const { withoutLinks } = require('../helpers/auditLog');

// CLIENT_URL holds one or more comma-separated origins, e.g. "https://bas.beta.mfu.ac.th".
// Browsers on any other site are refused, for API calls and real-time connections alike (OWASP audit F-15).
// Local addresses work outside production.
const isAllowedOrigin = (origin, env = process.env) => {
    const listed = String(env.CLIENT_URL || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);
    return listed.includes(origin) || (env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(String(origin || '')));
};

// การตั้งค่า CORS
const corsOptions = {
    origin: function (origin, callback) {
        // Requests without an origin do not come from another website (server-to-server, curl).
        if (!origin || isAllowedOrigin(origin)) return callback(null, true);
        console.warn('CORS blocked origin:', JSON.stringify(withoutLinks(origin).slice(0, 200)));
        return callback(Object.assign(new Error('Not allowed by CORS'), { status: 403, type: 'origin.blocked' }));
    },
    methods: ["POST", "GET", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: "X-Requested-With, Content-Type, Accept, X-Session-Id, lang, Origin",
    exposedHeaders: ['Retry-After', 'RateLimit', 'RateLimit-Policy'],
    credentials: true,
    optionsSuccessStatus: 200 // Some legacy browsers (IE11, various SmartTVs) choke on 204
};

// The browser adds the session cookie by itself, so a change must also prove that it comes from this website
// and not from a page elsewhere (cross-site request forgery). Tools without cookies need no such proof.
const requireOwnSite = (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const { origin, cookie, 'sec-fetch-site': site } = req.headers;
    if (site === 'same-origin' || (origin && isAllowedOrigin(origin))) return next();
    if (!site && !origin && !cookie) return next();
    return res.status(403).json({ message: 'This request must come from the website itself.', code: '40301' });
};

// ฟังก์ชัน middleware สำหรับการตรวจสอบ IP ที่อนุญาต
const ipCheckMiddleware = (req, res, next) => {

    // Public APIs are accessible by default; private deployments can opt in.
    const allowedIPs = (process.env.API_ALLOWED_IPS || '').split(',').map(s => s.trim()).filter(Boolean);
    const normalize = ip => String(ip || '').replace(/^::ffff:/, '');
    const userIP = normalize(req.ip || req.socket.remoteAddress);
    if (!allowedIPs.length || allowedIPs.map(normalize).includes(userIP)) {
        next();
    } else {
        res.status(403).send('Access Denied');
    }
};

module.exports = { corsOptions, ipCheckMiddleware, isAllowedOrigin, requireOwnSite };
