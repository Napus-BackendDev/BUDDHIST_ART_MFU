const logError = require('../../../../helpers/logError');
const mongo = require('mongodb');
const User = require('../controller/user');
const UserModel = require('../models/user.model');
const RoleModel = require('../../Settings/models/role.model');
const StatusModel = require('../../Settings/models/status.model');
const { isAdmin, isSelf, forbidden, canReadTab } = require('../../../../middleware/userAccessMiddleware');
const canReadUsersList = req => canReadTab(req, 'users')
    || canReadTab(req, 'submissions')
    || canReadTab(req, 'orders')
    || canReadTab(req, 'overview')
    || canReadTab(req, 'analytics')
    || canReadTab(req, 'artworks');
const ResMessage = require("../../Settings/service/message");
const { pickFields, objectIdOf } = require('../../../../helpers/requestFields');
const guard = require('./adminGuard');
const { assertImages } = require('../../../../helpers/imageSource');
const { shownTo } = require('../../../../helpers/mediaLinks');
const PICTURES = ['image', 'coverImage'];
const { audit } = require('../../../../helpers/auditLog');
const { extractEnglishRoleTitle } = require('../../../../helpers/rolePermissions');
const { disconnectAccount } = require('../../../routes/socket');
const { endSession } = require('../../../../helpers/session');
const {
    normalizeStudentId,
    normalizeCourse,
    isArtistRole,
    normalizeArtistContact
} = require('./officialEmail');

// Fields an account form or import may write. Anything else, including $ operators, is dropped.
const ACCOUNT_FIELDS = ['studentId', 'name', 'image', 'coverImage', 'role', 'bio', 'course', 'contact', 'address', 'status', 'isActive'];

const defaultPopulate = [
    { path: 'role' },
    { path: 'status' }
];

const STUDENT_STATUS_FILTER = {
    $or: [
        { code: { $in: ['NEW_STUDENT', 'OLD_STUDENT'] } },
        { 'title.value': { $in: ['NewStudent', 'OldStudent', 'New Student', 'Old Student', 'ผู้เรียนใหม่', 'ผู้เรียนเก่า'] } }
    ]
};

const isStudentGroupStatusId = async (statusId) => {
    if (!statusId || !mongo.ObjectId.isValid(statusId)) return false;
    return Boolean(await StatusModel.exists({ _id: statusId, ...STUDENT_STATUS_FILTER }));
};

const withoutPassword = (doc) => {
    if (!doc) return doc;
    const value = doc.toObject ? doc.toObject() : JSON.parse(JSON.stringify(doc));
    delete value.password;
    delete value.tokenVersion;
    return value;
};

const visibleProfile = (request, doc) => {
    if (!doc || canReadTab(request, 'users') || isSelf(request, doc._id)) return withoutPassword(doc);
    const value = withoutPassword(doc);
    return Object.fromEntries(['_id', 'name', 'image', 'coverImage', 'bio', 'course', 'createdAt']
        .filter(key => value[key] !== undefined).map(key => [key, value[key]]));
};

// "mali-wan-dee" stands for "Mali Wan-Dee": each dash may be spaces or a real dash.
const nameQuery = slug => {
    const pattern = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/-+/g, dashes => (dashes.length > 1 ? `[\\s-]{${dashes.length},}` : '(?:\\s+|-)'));
    return { $or: [
        { name: { $elemMatch: { key: 'en', value: { $regex: `^${pattern}$`, $options: 'i' } } } },
        { name: { $elemMatch: { key: 'th', value: { $regex: `^${pattern}$` } } } }
    ] };
};

exports.onQuery = async function (request, response) {
    try {
        let query = {};
        const idOrSlug = request.body._id || request.body.id || request.query.id;
        
        if (mongo.ObjectId.isValid(idOrSlug)) {
            query._id = new mongo.ObjectId(idOrSlug);
            const doc = await User.onQuery(query);
            return ResMessage.sendResponse(response, 0, 20000, visibleProfile(request, doc));
        } else {
            const normalizedKey = String(idOrSlug || '').trim();
            if (normalizedKey) {
                const matchedByStudentId = await User.onQuery({ studentId: normalizedKey });
                if (matchedByStudentId) {
                    return ResMessage.sendResponse(response, 0, 20000, visibleProfile(request, matchedByStudentId));
                }
            }
            // Fallback: name-based slug lookup, done by the database (H-07)
            const [matchedUser] = normalizedKey && normalizedKey.length <= 200 ? await User.onQuerys(nameQuery(normalizedKey)) : [];
            if (matchedUser) {
                return ResMessage.sendResponse(response, 0, 20000, visibleProfile(request, matchedUser));
            }
            return ResMessage.sendResponse(response, 0, 40400);
        }
    } catch (err) {
        return ResMessage.sendResponse(response, 0, 40400);
    }
};

exports.onQuerys = async function (request, response) {
    try {
        if (!canReadUsersList(request) && !mongo.ObjectId.isValid(request.user && request.user.userId)) {
            return response.status(403).json({ code: '40300', message: 'Account identity required.' });
        }
        let query = canReadUsersList(request) ? {} : { _id: new mongo.ObjectId(request.user.userId) };
        const doc = await User.onQuerys(query);
        return ResMessage.sendResponse(response, 0, 20000, doc);
    } catch (err) {
        return ResMessage.sendResponse(response, 0, 40400);
    }
};

const invalidRole = response => response.status(400).json({ code: '40000', message: 'A valid role ID is required.' });
const badRole = value => Boolean(value) && !guard.refId(value);

const adminOnly = response => response.status(403).json({
    code: '40300', message: 'Only administrators can create, change or remove administrator accounts.'
});

// True when a create or import row would create an Admin or change an existing one.
const touchesAdmin = async (rows) => {
    const adminIds = await guard.adminRoleIds();
    if (rows.some(row => row.role && adminIds.has(String(row.role)))) return true;
    const studentIds = rows.map(row => normalizeStudentId(row.studentId)).filter(Boolean);
    const emails = rows.map(row => String(row.contact && row.contact.studentEmail || '').trim()).filter(Boolean);
    return Boolean(await UserModel.exists({
        role: { $in: [...adminIds] },
        $or: [{ studentId: { $in: studentIds } }, { 'contact.studentEmail': { $in: emails } }]
    }));
};

exports.onCreate = async function (request, response) {
    try {
        const isBulkImport = Array.isArray(request.body);
        const rows = isBulkImport ? request.body : [request.body];
        if (rows.some(row => badRole(row && row.role))) return invalidRole(response);
        try {
            rows.forEach(row => assertImages(row, { shown: shownTo(request), owner: { studentId: row && row.studentId }, anyDrive: true }, PICTURES));
        } catch (error) {
            return response.status(400).json({ code: '40000', message: error.message });
        }
        const input = (isBulkImport ? request.body : [request.body]).map(item => {
            const value = pickFields(item, ACCOUNT_FIELDS);
            if (value.role !== undefined) value.role = guard.refId(value.role);
            return value;
        });
        if (!guard.isAdminCaller(request) && await touchesAdmin(input)) {
            return adminOnly(response);
        }
        const roleIds = input
            .map(item => item && item.role)
            .filter(role => role && mongo.ObjectId.isValid(role))
            .map(role => String(role));
        const roles = roleIds.length
            ? await RoleModel.find({ _id: { $in: [...new Set(roleIds)] } }).lean()
            : [];
        const roleNameById = new Map(roles.map(role => {
            const title = role.title && Array.isArray(role.title)
                ? (role.title.find(item => item.key === 'en') || role.title[0])
                : null;
            return [String(role._id), title && title.value ? String(title.value).trim().toLowerCase() : ''];
        }));
        const data = input.map(item => {
            const value = { ...item, studentId: normalizeStudentId(item && item.studentId) };
            if (value.course !== undefined) value.course = normalizeCourse(value.course);
            delete value.password;
            return value;
        });

        // Bulk user imports are intentionally idempotent. A repeated import should
        // not fail on unique studentId/email indexes or create duplicate accounts.
        // Existing accounts keep their password; their learner status is refreshed
        // to NewStudent for the imported cohort.
        let doc;
        if (!isBulkImport) {
            const item = data[0];
            if (item.status && typeof item.status === 'object' && item.status._id) item.status = item.status._id;
            if (item.status === '') item.status = null;
            if (isArtistRole(item.role, roleNameById)) {
                item.contact = normalizeArtistContact(item.studentId, item.contact);
            } else if (await isStudentGroupStatusId(item.status)) {
                item.status = null;
            }
            doc = await User.onCreate(item);
        } else {
            const newStudentStatus = await StatusModel.findOne({
                $or: [
                    { code: 'NEW_STUDENT' },
                    { 'title.value': { $in: ['NewStudent', 'ผู้เรียนใหม่'] } }
                ]
            }).select('_id').lean();
            const imported = [];

            for (const item of data) {
                const studentId = normalizeStudentId(item.studentId);
                const studentEmail = String(item.contact && item.contact.studentEmail || '').trim();
                const matchers = [];
                if (studentId) matchers.push({ studentId });
                if (studentEmail) matchers.push({ 'contact.studentEmail': studentEmail });

                const existing = matchers.length
                    ? await UserModel.findOne({ $or: matchers }).populate('role')
                    : null;

                if (existing) {
                    // Existing accounts keep their role on repeat import. Apply
                    // Artist contact rules only when that stored role is Artist;
                    // this prevents a default Artist row from changing Admin or
                    // Customer contact data by accident.
                    const artistImport = existing.role
                        ? isArtistRole(existing.role, roleNameById)
                        : isArtistRole(item.role, roleNameById);
                    const update = {
                        name: item.name,
                        contact: {
                            ...(existing.contact && typeof existing.contact.toObject === 'function'
                                ? existing.contact.toObject()
                                : (existing.contact || {})),
                            ...(item.contact || {})
                        },
                        status: item.status || (newStudentStatus && newStudentStatus._id)
                    };
                    if (artistImport) {
                        update.contact = normalizeArtistContact(studentId, item.contact, existing.contact);
                    }
                    if (item.image) update.image = item.image;
                    if (item.course) update.course = item.course;
                    // Do not overwrite a user's existing password or role on repeat import.
                    const givesRole = !existing.role && Boolean(item.role);
                    if (givesRole) update.role = item.role;
                    const updated = await UserModel.findByIdAndUpdate(
                        existing._id,
                        { $set: update, ...(givesRole ? { $inc: { tokenVersion: 1 } } : {}) },
                        { new: true }
                    );
                    imported.push(updated);
                } else {
                    const createData = { ...item };
                    if (isArtistRole(item.role, roleNameById)) {
                        createData.contact = normalizeArtistContact(studentId, item.contact);
                    }
                    if (!createData.status && newStudentStatus) createData.status = newStudentStatus._id;
                    imported.push(await UserModel.create(createData));
                }
            }
            doc = await UserModel.populate(imported, defaultPopulate);
        }
        audit('user_created', request, isBulkImport ? { count: doc.length } : { targetId: doc && doc._id });
        const safeDoc = Array.isArray(doc) ? doc.map(withoutPassword) : withoutPassword(doc);
        return ResMessage.sendResponse(response, 0, 20000, safeDoc);
    } catch (err) {
        logError('[User]', err);
        return ResMessage.sendResponse(response, 0, 40400);
    }
};

exports.onUpload = async function (request, response) {
    try {
        const targetId = request.body && request.body._id;
        if (!isAdmin(request) && !isSelf(request, targetId)) {
            return forbidden(response);
        }
        if (!objectIdOf(targetId)) {
            return response.status(400).json({ code: '40000', message: 'A valid user ID is required.' });
        }
        if (!guard.isAdminCaller(request) && !isSelf(request, targetId) && await guard.isAdminAccount(targetId)) {
            return adminOnly(response);
        }
        if (!request.file) return ResMessage.sendResponse(response, 0, 40400);
        let query = {};
        query._id = new mongo.ObjectId(targetId);
        const imagePath = User.getImageUrl(request, request.file.destination, request.file.filename);

        const doc = await User.onUpdate(query, { image: imagePath }, [], "image");
        return ResMessage.sendResponse(response, 0, 20000, doc);
    } catch (err) {
        logError('[User]', err);
        return ResMessage.sendResponse(response, 0, 40400);
    }
};

exports.onUploadCover = async function (request, response) {
    try {
        const targetId = request.body && request.body._id;
        if (!isAdmin(request) && !isSelf(request, targetId)) {
            return forbidden(response);
        }
        if (!objectIdOf(targetId)) {
            return response.status(400).json({ code: '40000', message: 'A valid user ID is required.' });
        }
        if (!guard.isAdminCaller(request) && !isSelf(request, targetId) && await guard.isAdminAccount(targetId)) {
            return adminOnly(response);
        }
        if (!request.file) return ResMessage.sendResponse(response, 0, 40400);
        const query = { _id: new mongo.ObjectId(targetId) };
        const imagePath = User.getImageUrl(request, request.file.destination, request.file.filename);

        const doc = await User.onUpdate(query, { coverImage: imagePath }, [], "coverImage");
        return ResMessage.sendResponse(response, 0, 20000, withoutPassword(doc));
    } catch (err) {
        logError('[User]', err);
        return ResMessage.sendResponse(response, 0, 40400);
    }
};

exports.onUpdate = async function (request, response) {
    try {
        const id = objectIdOf(request.body && request.body._id);
        if (!id) return response.status(400).json({ code: '40000', message: 'A valid user ID is required.' });
        const query = { _id: new mongo.ObjectId(id) };

        const data = pickFields(request.body, ACCOUNT_FIELDS);
        if (data.contact && Object.prototype.hasOwnProperty.call(data.contact, 'personalEmail')) {
            const email = data.contact.personalEmail === null ? '' : data.contact.personalEmail;
            if (typeof email !== 'string' || email.trim().length > 254 || (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
                return response.status(400).json({ code: '40000', message: 'Invalid personal email address.' });
            }
            data.contact = { ...data.contact, personalEmail: email.trim() };
        }
        if (data.contact && Object.prototype.hasOwnProperty.call(data.contact, 'telephone')) {
            const phone = data.contact.telephone === null ? '' : data.contact.telephone;
            if (typeof phone !== 'string' || (phone.trim() && (!/^\+?[\d\s()-]+$/.test(phone.trim()) || !/^\d{9,15}$/.test(phone.replace(/\D/g, ''))))) {
                return response.status(400).json({ code: '40000', message: 'Invalid telephone number.' });
            }
            data.contact = { ...data.contact, telephone: phone.trim() };
        }
        if (!isAdmin(request)) delete data.course;
        else if (data.course !== undefined) data.course = normalizeCourse(data.course);
        if (badRole(data.role)) return invalidRole(response);
        if (data.role !== undefined) data.role = guard.refId(data.role);
        if (data.status && typeof data.status === 'object' && data.status._id) data.status = data.status._id;
        if (data.status === '') data.status = null;
        if (data.isActive !== undefined && typeof data.isActive !== 'boolean') {
            return response.status(400).json({ code: '40000', message: 'isActive must be true or false.' });
        }
        if (data.studentId !== undefined) data.studentId = normalizeStudentId(data.studentId);
        const existing = await UserModel.findById(query._id).populate('role').lean();
        try {
            assertImages(data, {
                known: PICTURES.map(field => existing && existing[field]).filter(Boolean),
                shown: shownTo(request),
                owner: { _id: id, studentId: existing && existing.studentId },
                anyDrive: true
            }, PICTURES);
        } catch (error) {
            return response.status(400).json({ code: '40000', message: error.message });
        }
        const targetIsAdmin = guard.isAdminRoleDoc(existing && existing.role);
        const currentRoleId = String(guard.refId(existing && existing.role) || '');
        const roleChanges = data.role !== undefined && String(data.role || '') !== currentRoleId;
        if (!guard.isAdminCaller(request)) {
            const promotes = roleChanges && data.role && await guard.isAdminAccountRole(data.role);
            if (targetIsAdmin || promotes) return adminOnly(response);
            if (roleChanges && isSelf(request, id)) return forbidden(response);
        }
        const wasActive = !existing || existing.isActive !== false;
        const suspends = data.isActive === false && wasActive;
        const losesAdmin = targetIsAdmin && roleChanges && !(data.role && await guard.isAdminAccountRole(data.role));
        if (data.contact && existing) data.contact = { ...existing.contact, ...data.contact };
        const roles = data.role && mongo.ObjectId.isValid(data.role)
            ? await RoleModel.find({ _id: data.role }).lean()
            : [];
        const roleNameById = new Map(roles.map(role => {
            const title = role.title && Array.isArray(role.title)
                ? (role.title.find(item => item.key === 'en') || role.title[0])
                : null;
            return [String(role._id), title && title.value ? String(title.value).trim().toLowerCase() : ''];
        }));
        // If a role is supplied, use the effective (new) role. When omitted,
        // preserve the stored role. This keeps the automatic email policy scoped
        // to Artist accounts even when an Artist is changed to another role.
        const hasIncomingRole = data.role !== undefined && data.role !== null && data.role !== '';
        const effectiveRole = hasIncomingRole ? data.role : (existing && existing.role);
        if (isArtistRole(effectiveRole, roleNameById)) {
            data.contact = normalizeArtistContact(data.studentId || (existing && existing.studentId), data.contact, existing && existing.contact);
        } else {
            // Non-Artist accounts (Admin, Customer, Reviewer, Curator, custom roles) must not retain Student Group statuses or learner cohorts.
            const candidateStatusId = data.status !== undefined ? data.status : (existing && existing.status);
            if (await isStudentGroupStatusId(candidateStatusId)) {
                data.status = null;
            }
            if (hasIncomingRole && existing && existing.role && isArtistRole(existing.role) && data.course === undefined) {
                data.course = '';
            }
        }
        // A new role or a suspension ends every session the account already has (F-03).
        const revokes = roleChanges || suspends;
        if (revokes) data.$inc = { tokenVersion: 1 };
        let doc;
        if (losesAdmin || (targetIsAdmin && suspends)) {
            const result = await guard.keepOneAdmin(id, () => User.onUpdate(query, data));
            if (result.lastAdmin) return guard.lastAdminError(response);
            doc = result.doc;
        } else {
            doc = await User.onUpdate(query, data);
        }
        if (revokes) disconnectAccount(request, id);
        if (roleChanges) {
            audit('user_role_changed', request, {
                targetId: id, fromRole: extractEnglishRoleTitle(existing && existing.role), toRole: extractEnglishRoleTitle(doc && doc.role)
            });
        }
        if (suspends) audit('user_suspended', request, { targetId: id });
        if (data.isActive === true && !wasActive) audit('user_reactivated', request, { targetId: id });
        return ResMessage.sendResponse(response, 0, 20000, withoutPassword(doc));
    } catch (err) {
        logError('[User]', err);
        return ResMessage.sendResponse(response, 0, 40400);
    }
};

exports.onDelete = async function (request, response) {
    try {
        const id = objectIdOf(request.body && request.body._id);
        if (!id) return response.status(400).json({ code: '40000', message: 'A valid user ID is required.' });
        if (!guard.isAdminCaller(request) && await guard.isAdminAccount(id)) return adminOnly(response);
        const { lastAdmin, doc } = await guard.keepOneAdmin(id, () => User.onDelete({ _id: id }));
        if (lastAdmin) return guard.lastAdminError(response);
        disconnectAccount(request, id);
        audit('user_deleted', request, { targetId: id });
        return ResMessage.sendResponse(response, 0, 20000, doc);
    } catch (err) {
        return ResMessage.sendResponse(response, 0, 40400);
    }
};

/** Signs the account out everywhere: tokens issued before this moment stop working. */
exports.onLogout = async function (request, response) {
    endSession(response); // This browser is signed out even when the database does not answer.
    try {
        const { userId } = request.user;
        await UserModel.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
        disconnectAccount(request, userId);
        audit('logout', request);
        return response.status(204).end();
    } catch (err) {
        logError('[User]', err);
        return response.status(503).json({ code: '50300', message: 'Sign-out could not be completed. Please try again.' });
    }
};
