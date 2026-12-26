const logError = require('../logError');
const { OAuth2Client } = require('google-auth-library');
const User = require('../../server/Project/User/models/user.model');
const Role = require('../../server/Project/Settings/models/role.model');
const Status = require('../../server/Project/Settings/models/status.model');
const ResMessage = require('../../server/Project/Settings/service/message');
const { startSession } = require('../session');
const { audit } = require('../auditLog');

const client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_SECRET,
    process.env.REDIRECT_URL || undefined
);

if (!process.env.GOOGLE_CLIENT_ID) {
    console.error("FATAL ERROR: GOOGLE_CLIENT_ID is not defined in environment variables!");
}

const STUDENT_DOMAIN = 'lamduan.mfu.ac.th';

/**
 * Handles Google Authentication & Automatic Registration (Production Ready)
 * 1. Verifies ID Token with Google's library; the email must be verified by Google
 * 2. Finds user in local database by email (Student or Personal)
 * 3. If not found, creates a new user with 'Customer' role
 * 4. Starts a session: the JWT goes into a cookie that page scripts cannot read
 * Administrators are appointed in User Management or with scripts/ensureAdminUser.js, never here.
 */
exports.onQuery = async function (request, response, next) {
    try {
        const { token } = request.body; // This is now the ID Token
        
        if (!token) {
            return response.status(400).json({ message: "ID Token is required" });
        }

        // Without a client ID the token's audience cannot be checked, so nobody may sign in.
        if (!process.env.GOOGLE_CLIENT_ID) {
            audit('login_failed', request, { status: 503, reason: 'google_client_id_missing' });
            response.locals.audited = true;
            return response.status(503).json({ message: "Google sign-in is not configured" });
        }

        const refuse = (reason, status = 401) => {
            audit('login_failed', request, { status, reason });
            response.locals.audited = true;
            return response.status(status).json({ message: "Google Authentication failed" });
        };

        // 1. Verify ID Token
        let payload;
        try {
            const ticket = await client.verifyIdToken({
                idToken: token,
                audience: process.env.GOOGLE_CLIENT_ID,
            });
            payload = ticket.getPayload();
        } catch (error) {
            return refuse('invalid_google_token');
        }
        const { email, name, picture, given_name } = payload;

        if (!email) {
            return response.status(400).json({ message: "Google account does not have an email" });
        }
        if (payload.email_verified !== true) return refuse('email_not_verified');

        const trimmedEmail = email.trim();
        const escapedEmail = trimmedEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const emailRegex = new RegExp(`^${escapedEmail}$`, 'i');
        // Google sets hd only for accounts that the university domain itself manages.
        const isMfuEmail = payload.hd === STUDENT_DOMAIN && trimmedEmail.toLowerCase().endsWith(`@${STUDENT_DOMAIN}`);
        const mfuStudentId = isMfuEmail ? trimmedEmail.split('@')[0] : null;

        // 2. Find user in database by studentEmail, personalEmail, or studentId
        const queryConditions = [
            { "contact.studentEmail": { $regex: emailRegex } },
            { "contact.personalEmail": { $regex: emailRegex } }
        ];
        if (mfuStudentId) {
            queryConditions.push({ studentId: mfuStudentId });
        }

        let user = await User.findOne({ $or: queryConditions }).populate('role');

        if (user) {
            let needsSave = false;
            if (isMfuEmail && !user.contact?.studentEmail) {
                user.contact = user.contact || {};
                user.contact.studentEmail = trimmedEmail;
                needsSave = true;
            }
            if (picture && !user.image) {
                user.image = picture;
                needsSave = true;
            }
            if (needsSave) {
                await user.save();
                user = await User.findById(user._id).populate('role');
            }
        }

        // 3. If user NOT found, Register them as a new Customer
        if (!user) {
            const targetRole = await Role.findOne({ "title.value": "Customer" });
            if (!targetRole) {
                throw new Error("Default role not found in database. Please run seed:role.");
            }

            // Find "NewStudent" Status (Optional default)
            const newStatus = await Status.findOne({ "title.value": "NewStudent" });

            const studentId = mfuStudentId || `G-${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 1000)}`;

            // Create new user
            user = await User.create({
                studentId: studentId,
                image: picture || null,
                name: [
                    { key: 'en', value: name || given_name || 'User' },
                    { key: 'th', value: name || given_name || 'User' }
                ],
                role: targetRole._id,
                status: newStatus ? newStatus._id : null,
                contact: {
                    ...(isMfuEmail ? { studentEmail: trimmedEmail } : { personalEmail: trimmedEmail })
                }
            });
            audit('user_registered', request, { targetId: user._id });

            // Populate role for the response
            user = await User.findById(user._id).populate('role');
        }

        return await exports.issueSession(user, trimmedEmail, response);

    } catch (err) {
        logError("Google Auth Error:", err);
        audit('login_failed', request, { status: 500, reason: 'server_error' });
        return response.status(500).json({ message: "Google Authentication failed" });
    }
};

// Shared by Google sign-in and the guarded local QA login (server/qa/qaLogin.routes.js).
exports.issueSession = async function (user, email, response) {
        const trimmedEmail = String(email || '').trim();
        // Read the account state now, not when the caller loaded the profile.
        const account = await User.findById(user._id).select('isActive tokenVersion').lean();
        if (!account || account.isActive === false) {
            audit('login_failed', response.req, { status: 403, reason: 'account_suspended', actorId: user._id });
            response.locals.audited = true;
            return response.status(403).json({ message: 'This account is suspended. Please contact the administrator.' });
        }
        const { normalizePermissions, extractEnglishRoleTitle } = require('../rolePermissions');

        // 4. Prepare Role Name & Permissions for JWT and Frontend
        let roleName = 'Customer';
        let roleDoc = null;
        if (user.role && Array.isArray(user.role.title)) {
            roleDoc = user.role;
            roleName = extractEnglishRoleTitle(roleDoc) || 'Customer';
        } else if (user.role) {
            roleDoc = await Role.findById(user.role).lean();
            roleName = extractEnglishRoleTitle(roleDoc) || 'Customer';
        }

        const permissions = normalizePermissions(roleDoc && roleDoc.permissions, roleName);

        const userData = JSON.parse(JSON.stringify(user));
        userData.role = roleName;
        userData.permissions = permissions;
        delete userData.password;
        delete userData.tokenVersion;

        // 5. The token leaves only in the cookie. The page gets the number of this sign-in.
        userData.sessionId = startSession(response, account, roleName, trimmedEmail);

        // From here on the response belongs to this account, so it may contain its own details.
        if (response.req) response.req.user = { userId: user._id, role: roleName, permissions };
        audit('login_succeeded', response.req, { actorId: user._id });
        return ResMessage.sendResponse(response, 0, 20000, userData);
};
