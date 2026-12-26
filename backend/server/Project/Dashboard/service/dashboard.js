const logError = require('../../../../helpers/logError');
const Order = require('../../Order/models/order.model');
const Artwork = require('../../Artwork/models/artwork.model');
const Category = require('../../Artwork/models/category.model');
const User = require('../../User/models/user.model');
const Status = require('../../Settings/models/status.model');
const ResMessage = require("../../Settings/service/message");

const PENDING_NAMES = ['Pending', 'รอการตรวจสอบ', 'รออนุมัติ'];
// Only what the "Pending Approval" card shows; never contact data, remarks or storage details.
const PENDING_FIELDS = 'title image artist status artworkCode courseLevel submissionArtworkId createdAt updatedAt';

const englishTitle = doc => {
    const title = doc && doc.title;
    if (Array.isArray(title)) return title.find(item => item && item.key === 'en')?.value;
    return typeof title === 'string' ? title : undefined;
};

// Turn { _id: <reference id>, count } groups into { _id: <English name>, count }.
const nameGroups = (groups, docs, fallback) => {
    const names = new Map(docs.map(doc => [String(doc._id), englishTitle(doc)]));
    const totals = {};
    groups.forEach(({ _id, count }) => {
        const name = names.get(String(_id)) || fallback;
        totals[name] = (totals[name] || 0) + count;
    });
    return Object.entries(totals).map(([name, count]) => ({ _id: name, count }));
};

const countBy = field => Artwork.aggregate([{ $group: { _id: `$${field}`, count: { $sum: 1 } } }]);

const serverTimezone = date => {
    const minutes = -date.getTimezoneOffset();
    const pad = value => String(value).padStart(2, '0');
    return `${minutes < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(minutes) / 60))}:${pad(Math.abs(minutes) % 60)}`;
};

async function orderAnalytics(now) {
    const [year, month, day] = [now.getFullYear(), now.getMonth(), now.getDate()];
    const timezone = serverTimezone(now);
    const count = (from, to, operator) => Order.aggregate([
        { $match: { createdAt: { $gte: from, $lt: to } } },
        { $group: { _id: { [operator]: { date: '$createdAt', timezone } }, count: { $sum: 1 } } }
    ]);
    const fill = (length, groups, offset) => {
        const slots = new Array(length).fill(0);
        groups.forEach(group => { slots[group._id - offset] = group.count; });
        return slots;
    };
    const [months, days, hours] = await Promise.all([
        count(new Date(year, 0, 1), new Date(year + 1, 0, 1), '$month'),
        count(new Date(year, month, 1), new Date(year, month + 1, 1), '$dayOfMonth'),
        count(new Date(year, month, day), new Date(year, month, day + 1), '$hour')
    ]);
    return { year: fill(12, months, 1), month: fill(31, days, 1), day: fill(24, hours, 0) };
}

exports.onGetStats = async function (request, response) {
    try {
        const [artworks, users, orders, statuses, categories, statusGroups, categoryGroups, analytics] = await Promise.all([
            Artwork.countDocuments({}),
            User.countDocuments({}),
            Order.countDocuments({}),
            Status.find({}).select('code title').lean(),
            Category.find({}).select('title').lean(),
            countBy('status.approval'),
            countBy('category'),
            orderAnalytics(new Date())
        ]);

        const pendingStatusIds = statuses
            .filter(status => status.code === 'PENDING' || PENDING_NAMES.includes(englishTitle(status)))
            .map(status => status._id);
        const pendingArtworks = await Artwork.find({ 'status.approval': { $in: pendingStatusIds } })
            .select(PENDING_FIELDS)
            .sort({ createdAt: -1 })
            .populate([
                { path: 'artist', select: 'name image' },
                { path: 'status.approval' },
                { path: 'status.sale' }
            ])
            .lean();

        return ResMessage.sendResponse(response, 0, 20000, {
            summary: { artworks, users, orders },
            charts: {
                status: nameGroups(statusGroups, statuses, 'Pending'),
                category: nameGroups(categoryGroups, categories, 'Unknown'),
                orderAnalytics: analytics
            },
            pendingArtworks
        });
    } catch (err) {
        logError("Dashboard error:", err);
        return ResMessage.sendResponse(response, 0, 40400);
    }
};
