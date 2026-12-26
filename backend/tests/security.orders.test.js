// OWASP audit 2026-12: orders, emails and validation (F-13, F-14, H-03, H-07, H-08).
jest.mock('node-cron', () => ({ schedule: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })) }));
jest.mock('../helpers/google/Mail', () => ({ sendMail: jest.fn().mockResolvedValue({ success: true }) }));
jest.mock('../helpers/pdf.service', () => ({
  generateInvoice: jest.fn().mockResolvedValue(Buffer.from('%PDF-invoice')),
  generateCertificateOfAuthenticity: jest.fn().mockResolvedValue(Buffer.from('%PDF-cert')),
}));

const express = require('express');
const request = require('supertest');
const { signedIn } = require('./jestSupport/session');
const { getApp, closeDatabase, signInAs } = require('./appHelper');
const { sendMail } = require('../helpers/google/Mail');
const Status = require('../server/Project/Settings/models/status.model');
const Role = require('../server/Project/Settings/models/role.model');
const Artwork = require('../server/Project/Artwork/models/artwork.model');
const Order = require('../server/Project/Order/models/order.model');
const Submission = require('../server/Project/Submission/models/submission.model');
const New = require('../server/Project/New/models/new.model');
const User = require('../server/Project/User/models/user.model');
const orders = require('../server/Project/Order/controller/order');
const users = require('../server/Project/User/controller/user');
const orderService = require('../server/Project/Order/service/order');
const postTerm = require('../server/Project/Artwork/service/postTermSale');
const mails = require('../server/Project/Mail');

const HTML = '"><img src=x onerror=alert(1)>';
const both = value => [{ key: 'th', value }, { key: 'en', value }];
let app; let admin; let artistToken; let artist; let statuses;

const call = (method, path, token = admin) => {
  const pending = request(app)[method](`/api/v1${path}`);
  return token ? pending.set(signedIn(token)) : pending;
};
const makeArtwork = (extra = {}) => Artwork.create({
  artist: artist._id, title: both('Lotus'), price: 1000, artworkCode: `QA-${Math.random().toString(36).slice(2)}`,
  status: { approval: statuses.APPROVED._id, sale: statuses.AVAILABLE._id }, ...extra
});
const makeOrder = async (code = 'PENDING') => {
  const art = await makeArtwork({ status: { approval: statuses.RESERVED._id, sale: statuses.AVAILABLE._id } });
  const order = await Order.create({ orderNumber: `ORD-${art.artworkCode}`, artwork: [art._id], status: statuses[code]._id, contact: { name: 'Buyer' } });
  return { art, order };
};
const approvalOf = async art => String((await Artwork.findById(art._id).lean()).status.approval);

beforeAll(async () => {
  app = await getApp();
  statuses = {};
  for (const [code, en] of Object.entries({
    RESERVED: 'Reserved', PENDING: 'Pending', AVAILABLE: 'Available', SOLD_OUT: 'Sold Out', APPROVED: 'Approved',
    REJECTED: 'Rejected', CANCELLED: 'Cancelled', EXHIBITION: 'Exhibition', NEW_STUDENT: 'NewStudent', OLD_STUDENT: 'OldStudent'
  })) statuses[code] = await Status.create({ code, title: [{ key: 'en', value: en }] });
  admin = await signInAs('Admin');
  artist = await User.create({ studentId: '6500000099', name: [{ key: 'en', value: 'Mali  Wan-Dee' }, { key: 'th', value: 'มะลิ วันดี' }],
    contact: { studentEmail: '6500000099@lamduan.mfu.ac.th' } });
  artistToken = await signInAs('Artist', artist._id);
});
afterAll(closeDatabase);
beforeEach(() => sendMail.mockClear());
afterEach(async () => { await orderService.waitForPostCreateTasks(); jest.restoreAllMocks(); sendMail.mockResolvedValue({ success: true }); });

describe('F-13 orders cannot be changed from a state that is already gone', () => {
  it('refuses an approval when the buyer cancelled after the administrator opened the order', async () => {
    const { art, order } = await makeOrder();
    const read = orders.onQuery;
    jest.spyOn(orders, 'onQuery').mockImplementationOnce(async (...args) => {
      const seen = await read(...args);
      await Order.updateOne({ _id: order._id }, { status: statuses.CANCELLED._id });
      return seen;
    });
    const result = await call('put', '/order').send({ _id: order._id, status: statuses.APPROVED._id });
    expect(result.status).toBe(409);
    expect(String((await Order.findById(order._id)).status)).toBe(String(statuses.CANCELLED._id));
    expect(String((await Artwork.findById(art._id)).status.sale)).toBe(String(statuses.AVAILABLE._id));
  });
  it('lets only one of two simultaneous decisions through', async () => {
    const { order } = await makeOrder();
    const results = await Promise.all(['APPROVED', 'REJECTED'].map(code => call('put', '/order').send({ _id: order._id, status: statuses[code]._id })));
    expect(results.map(result => result.status).sort()).toEqual([200, 409]);
  });
  it('does not reserve work that is flagged for review', async () => {
    const art = await makeArtwork({ postTermSale: { applicable: true, needsReview: true, mode: 'standard_sale', decision: 'continue_sale' } });
    const result = await call('post', '/order').send({ artwork: [art._id], contact: { name: 'Buyer' } });
    expect(result.body.code).not.toBe(20000);
    expect(await Order.countDocuments({ artwork: art._id })).toBe(0);
    expect(await approvalOf(art)).toBe(String(statuses.APPROVED._id));
  });
  it('does not reserve work that is flagged while the order is being placed', async () => {
    const art = await makeArtwork({ postTermSale: { applicable: true, initialSaleEndsAt: new Date(Date.now() + 86400000), mode: 'initial_term' } });
    const controller = require('../server/Project/Artwork/controller/artwork');
    const write = controller.onUpdate;
    jest.spyOn(controller, 'onUpdate').mockImplementationOnce(async (...args) => {
      await Artwork.updateOne({ _id: art._id }, { 'postTermSale.needsReview': true });
      return write(...args);
    });
    const result = await call('post', '/order').send({ artwork: [art._id], contact: { name: 'Buyer' } });
    expect(result.body.code).not.toBe(20000);
    expect(await approvalOf(art)).toBe(String(statuses.APPROVED._id));
  });
});

describe('F-14 emails show user text as text', () => {
  const fields = { buyerName: HTML, orderId: HTML, artworkTitle: HTML, orderDate: HTML, artistName: HTML, submissionTitle: HTML,
    approvalDate: HTML, reason: HTML, price: 1, items: [{ title: HTML, artist: HTML, size: HTML, technique: HTML, price: 1 }],
    artwork: { title: both(HTML), artist: { name: both(HTML) }, size: both(HTML), technique: both(HTML), artworkCode: HTML } };
  it.each(Object.keys(mails).filter(name => typeof mails[name] === 'function'))('%s', name => {
    const html = mails[name](fields);
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x');
  });
  it('the administrator email opens the configured site', () => {
    const before = process.env.CLIENT_URL;
    process.env.CLIENT_URL = 'https://art.example.test/,https://other.example.test';
    try {
      const html = mails.adminNewOrderMail(fields);
      expect(html).toContain('href="https://art.example.test/admin/orders"');
      expect(html).not.toContain('localhost');
    } finally { if (before === undefined) delete process.env.CLIENT_URL; else process.env.CLIENT_URL = before; }
  });
  it('post-term decision and reminder emails', async () => {
    await Artwork.deleteMany({ 'postTermSale.applicable': true });
    const soon = await makeArtwork({ title: both(HTML), postTermSale: { applicable: true, initialSaleEndsAt: new Date(Date.now() + 5 * 86400000), mode: 'initial_term' } });
    const over = await makeArtwork({ title: both(HTML), postTermSale: { applicable: true, initialSaleEndsAt: new Date(Date.now() - 86400000), mode: 'initial_term' } });
    await postTerm.runJob(new Date());
    await call('post', '/artwork/post-term/decision').send({ artworkId: over._id, _id: over._id, decision: 'continue_sale', contactMethod: 'email', note: 'QA' });
    const sent = sendMail.mock.calls.filter(args => args[0] === artist.contact.studentEmail).map(args => args[3]);
    expect(sent.length).toBeGreaterThanOrEqual(3);
    for (const html of sent) { expect(html).not.toContain('<img src=x'); expect(html).toContain('&lt;img src=x'); }
    await Artwork.deleteMany({ _id: { $in: [soon._id, over._id] } });
  });
});

describe('H-03 prices cannot be negative', () => {
  it('artwork', async () => {
    const art = await makeArtwork();
    const body = { artist: artist._id, title: both('Negative'), price: -5 };
    for (const token of [admin, artistToken]) {
      expect((await call('post', '/artwork', token).send(body)).status).toBe(400);
    }
    expect((await call('put', '/artwork').send({ _id: art._id, price: -5 })).status).toBe(400);
    expect(await Artwork.countDocuments({ price: { $lt: 0 } })).toBe(0);
  });
  it('submission', async () => {
    const round = price => [{ title: both('Round'), artist: [artist._id], create: { startAt: new Date(Date.now() - 1000), endAt: new Date(Date.now() + 86400000) },
      artworks: price === undefined ? [] : [{ title: both('Work'), owner: artist._id, price, status: statuses.PENDING._id }] }];
    const base = { title: both('QA'), artist: [artist._id], create: { startAt: new Date(Date.now() - 1000), endAt: new Date(Date.now() + 86400000) } };
    expect((await call('post', '/submission').send({ ...base, assignments: round(-1) })).status).toBe(400);
    const saved = (await call('post', '/submission').send({ ...base, assignments: round() }).expect(200)).body.data;
    expect((await call('put', '/submission').send({ _id: saved._id, assignments: round(-1) })).status).toBe(400);
    const work = { _id: saved._id, assignmentId: saved.assignments[0]._id, artwork: { title: both('Work'), price: -1 } };
    expect((await call('put', '/submission', artistToken).send(work)).status).toBe(400);
    expect(await Submission.countDocuments({ 'assignments.artworks.price': { $lt: 0 } })).toBe(0);
  });
});

describe('H-03 Excel import', () => {
  it('names the rows with a negative price already in the dry run', async () => {
    const { resolveRows } = require('../server/Project/Submission/service/excelImport');
    const row = price => ({ submissionTitleTh: 'QA', submissionTitleEn: 'QA', studentId: '', category: '', price });
    await expect(resolveRows({ rows: [{ ...row(-500), rowNumber: 2 }, { ...row(10), rowNumber: 3 }] }))
      .rejects.toMatchObject({ details: [{ code: 'NEGATIVE_PRICE', row: 2 }] });
  });
});

describe('H-07 requests stay cheap and reserved items stay put', () => {
  it('finds a profile by its name without loading every account', async () => {
    const list = jest.spyOn(users, 'onQuerys');
    for (const slug of ['mali-wan-dee', 'MALI-Wan-Dee', 'มะลิ-วันดี']) {
      const result = await call('post', '/user/explore', null).send({ _id: slug });
      expect(result.status).toBe(200);
      expect(result.body.data._id).toBe(String(artist._id));
    }
    for (const slug of ['.*', 'mali', '(', 'x'.repeat(5000)]) {
      expect((await call('post', '/user/explore', null).send({ _id: slug })).status).toBe(404);
    }
    for (const [query] of list.mock.calls) expect(Object.keys(query)).not.toHaveLength(0);
  });
  it.each([['put', '/order/replace-slip', 'UPLOAD'], ['put', '/user/upload-cover', 'UPLOAD'], ['get', '/order/invoice/1', 'PDF'], ['get', '/order/certificate/1', 'PDF']])(
    '%s %s counts as %s', async (method, path, policy) => {
      const { createApiLimiter } = require('../config/rateLimit');
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      const server = express();
      server.use('/api/v1', createApiLimiter({ [`RATE_LIMIT_${policy}_MAX`]: '1' }), (req, res) => res.sendStatus(200));
      await request(server)[method](`/api/v1${path}`).expect(200);
      await request(server)[method](`/api/v1${path}`).expect(429);
    });
  it.each([['get', '/order/invoice/1', '/order//invoice/1', 'PDF'], ['get', '/order/certificate/1', '/order//certificate//1', 'PDF'],
    ['post', '/google/auth', '/google//auth', 'AUTH'], ['get', '/submission/image/1', '//submission//image/1', 'IMAGE']])(
    '%s %s shares its limit with %s', async (method, path, spelled, policy) => {
      const { createApiLimiter } = require('../config/rateLimit');
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      const server = express();
      server.use('/api/v1', createApiLimiter({ [`RATE_LIMIT_${policy}_MAX`]: '1' }), (req, res) => res.sendStatus(401));
      await request(server)[method](`/api/v1${path}`).expect(401);
      await request(server)[method](`/api/v1${spelled}`).expect(429);
    });
  it('reading submissions does not change accounts', async () => {
    const role = await Role.findOne({ 'title.value': 'Artist' });
    const learner = await User.create({ studentId: 'QA-LEARNER', role: role._id, status: statuses.NEW_STUDENT._id, contact: { studentEmail: 'qa-learner@example.test' } });
    await Submission.create({ title: both('Past'), artist: [learner._id], create: { startAt: new Date(1), endAt: new Date(Date.now() - 1000) } });
    await call('get', '/submission').expect(200);
    expect(String((await User.findById(learner._id)).status)).toBe(String(statuses.NEW_STUDENT._id));
  });
  it.each(['RESERVED', 'PENDING'])('an order in %s cannot be deleted', async code => {
    const { order } = await makeOrder(code);
    expect((await call('delete', '/order').send({ _id: order._id })).status).toBe(409);
    expect(await Order.exists({ _id: order._id })).toBeTruthy();
  });
  it('a reserved artwork cannot be deleted, and other items still can', async () => {
    const { art } = await makeOrder();
    expect((await call('delete', '/artwork').send({ _id: art._id })).status).toBe(409);
    expect(await Artwork.exists({ _id: art._id })).toBeTruthy();
    const free = await makeArtwork();
    const closed = (await makeOrder('CANCELLED')).order;
    await call('delete', '/artwork').send({ _id: free._id }).expect(200);
    await call('delete', '/order').send({ _id: closed._id }).expect(200);
    expect(await Artwork.exists({ _id: free._id })).toBeFalsy();
    expect(await Order.exists({ _id: closed._id })).toBeFalsy();
  });
});

describe('H-08 only known fields are written', () => {
  it('news', async () => {
    const created = (await call('post', '/news').send({ title: both('News'), views: 999 })).body.data;
    expect(created.views).toBe(0);
    await call('put', '/news').send({ _id: created._id, title: both('Changed'), views: 999, $inc: { views: 5 }, 'title.0.value': 'x' }).expect(200);
    const saved = await New.findById(created._id).lean();
    expect(saved.views).toBe(0);
    expect(saved.title[0].value).toBe('Changed');
  });
  it('artwork and submission ignore operators, dotted keys and server-owned fields', async () => {
    const art = await makeArtwork({ postTermSale: { applicable: true, mode: 'display_only' } });
    await call('put', '/artwork').send({ _id: art._id, price: 7, views: 999, 'postTermSale.mode': 'standard_sale', $unset: { artworkCode: 1 } }).expect(200);
    const saved = await Artwork.findById(art._id).lean();
    expect(saved).toMatchObject({ price: 7, views: 0, artworkCode: art.artworkCode });
    expect(saved.postTermSale.mode).toBe('display_only');
    const doc = await Submission.create({ title: both('QA'), submissionCode: 'QA-CODE', artist: [artist._id], create: { startAt: new Date(), endAt: new Date(Date.now() + 86400000) } });
    await call('put', '/submission').send({ _id: doc._id, courseLevel: '4', submissionCode: 'FORGED', 'title.0.value': 'x', $set: { academicYear: '1' } }).expect(200);
    expect(await Submission.findById(doc._id).lean()).toMatchObject({ courseLevel: '4', submissionCode: 'QA-CODE', academicYear: doc.academicYear });
  });
  it('every settings service checks the schema when it updates', () => {
    const fs = require('fs');
    const folder = require('path').join(__dirname, '../server/Project/Settings/service');
    let found = 0;
    for (const file of fs.readdirSync(folder)) {
      const calls = fs.readFileSync(`${folder}/${file}`, 'utf8').match(/findByIdAndUpdate\([\s\S]*?\{ new: true[^}]*\}/g) || [];
      for (const call of calls) expect([file, call]).toEqual([file, expect.stringContaining('runValidators: true')]);
      found += calls.length;
    }
    expect(found).toBe(5);
  });
  it('updates run the schema rules', async () => {
    const art = await makeArtwork();
    const base = require('../helpers/base.service')(Artwork);
    await expect(base.onUpdate({ _id: art._id }, { price: -1 })).rejects.toThrow();
  });
});
