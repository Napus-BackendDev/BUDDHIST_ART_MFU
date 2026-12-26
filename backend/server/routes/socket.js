const { Server } = require('socket.io');
const { isAllowedOrigin } = require('../../config/corsAndIP');
const { tokenFrom, readClaims, loadSession } = require('../../helpers/session');
const { hasAdminAccess } = require('../../helpers/rolePermissions');
const { audit } = require('../../helpers/auditLog');

const ADMIN_ROOM = 'admin';
const MAX_TIMER = 2 ** 31 - 1;
const userRoom = id => `user:${id}`;
const mayWatch = session => hasAdminAccess(session.permissions, session.role);

/** Real-time channel: signed-in accounts only, change events only for back-office staff (F-04). */
function createRealtime(server) {
    const io = new Server(server, {
        cors: { origin: (origin, callback) => callback(null, isAllowedOrigin(origin)), credentials: true },
        // CORS does not cover WebSocket upgrades, so the browser's Origin header is checked here too.
        allowRequest: (request, callback) => {
            const { origin } = request.headers;
            callback(null, !origin || isAllowedOrigin(origin));
        }
    });

    io.use(async (socket, next) => {
        try {
            const claims = readClaims(tokenFrom(socket.handshake.headers));
            socket.data.session = await loadSession(claims);
            socket.data.claims = claims;
            return next();
        } catch (error) {
            audit('socket_refused', { ip: socket.handshake.address }, { status: error.status || 503 });
            return next(new Error(error.status === 401 ? 'unauthorized' : 'unavailable'));
        }
    });

    io.on('connection', socket => {
        const { session, claims } = socket.data;
        socket.join(userRoom(session.userId));
        if (mayWatch(session)) socket.join(ADMIN_ROOM);
        if (claims.exp) {
            const expiry = setTimeout(() => socket.disconnect(true), Math.min(MAX_TIMER, Math.max(0, claims.exp * 1000 - Date.now())));
            expiry.unref();
            socket.on('disconnect', () => clearTimeout(expiry));
        }
    });

    return io;
}

/** Sends a change event to staff. Each receiver is checked again, so a revoked session gets nothing. */
async function emitAdminChange(io, change) {
    const sockets = await io.in(ADMIN_ROOM).fetchSockets();
    await Promise.all(sockets.map(async socket => {
        try {
            if (mayWatch(await loadSession(socket.data.claims))) socket.emit('admin:data-changed', change);
            else socket.leave(ADMIN_ROOM);
        } catch (error) {
            if (error.status === 401) socket.disconnect(true);
        }
    }));
}

/** Closes every live connection of an account whose sessions were just revoked. */
const disconnectAccount = (request, id) => {
    const io = request.app && request.app.get('io');
    if (io) io.in(userRoom(String(id).toLowerCase())).disconnectSockets(true);
};

module.exports = { createRealtime, emitAdminChange, disconnectAccount };
