'use strict';

// Rules that keep administrator accounts under administrator control (OWASP audit F-10).
const RoleModel = require('../../Settings/models/role.model');
const UserModel = require('../models/user.model');
const { objectIdOf } = require('../../../../helpers/requestFields');
const { extractEnglishRoleTitle, isAdminRoleName } = require('../../../../helpers/rolePermissions');

const isAdminCaller = req => isAdminRoleName(req && req.user && req.user.role);
const isAdminRoleDoc = role => Boolean(role) && isAdminRoleName(extractEnglishRoleTitle(role));
// Always lower case: MongoDB reads an upper-case id as the same role, so the comparison must too.
const refId = value => {
    const raw = value && typeof value === 'object' && value._id ? value._id : value;
    const id = objectIdOf(raw);
    return id && (typeof raw === 'string' ? id.toLowerCase() : raw);
};

async function adminRoleIds() {
    const roles = await RoleModel.find({}).lean();
    return new Set((roles || []).filter(isAdminRoleDoc).map(role => String(role._id)));
}

const isAdminAccountRole = async roleId => (await adminRoleIds()).has(String(refId(roleId)));

async function isAdminAccount(id) {
    const ids = await adminRoleIds();
    const user = await UserModel.findById(id).select('role').lean();
    return Boolean(user && user.role && ids.has(String(user.role)));
}

async function hasOtherAdmin(id) {
    const ids = [...await adminRoleIds()];
    return await UserModel.countDocuments({ _id: { $ne: id }, role: { $in: ids }, isActive: { $ne: false } }) > 0;
}

// The API runs as one process, so a queue is enough to stop two requests from each
// removing "the other" administrator at the same moment.
let queue = Promise.resolve();
const oneAtATime = task => {
    const run = queue.then(task, task);
    queue = run.catch(() => undefined);
    return run;
};

/** Runs `change` only while another active administrator remains; otherwise returns { lastAdmin: true }. */
const keepOneAdmin = (id, change) => oneAtATime(async () => {
    // Re-check inside the queue: an earlier request may already have demoted this account.
    if (await isAdminAccount(id) && !await hasOtherAdmin(id)) return { lastAdmin: true };
    return { doc: await change() };
});

const lastAdminError = res => res.status(409).json({ code: '40900', message: 'At least one administrator account must remain.' });

module.exports = { isAdminCaller, isAdminRoleDoc, isAdminAccountRole, refId, adminRoleIds, isAdminAccount, keepOneAdmin, lastAdminError };
