// OWASP audit 2026-12-23, group 1: F-01, F-02, F-05, F-10, F-11.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { signedIn } = require('./jestSupport/session');
const { getApp, closeDatabase } = require('./appHelper');
const Role = require('../server/Project/Settings/models/role.model');
const Status = require('../server/Project/Settings/models/status.model');
const Message = require('../server/Project/Settings/models/message.model');
const Storage = require('../server/Project/Settings/models/storage.model');
const Verification = require('../server/Project/Settings/models/verification.model');
const User = require('../server/Project/User/models/user.model');
const Artwork = require('../server/Project/Artwork/models/artwork.model');
const Order = require('../server/Project/Order/models/order.model');
const Submission = require('../server/Project/Submission/models/submission.model');

const text = value => [{ key: 'en', value }];
const SECRETS = {
  email: 'artist-private@example.test',
  personal: 'artist-home@example.test',
  phone: '0891112222',
  bill: '99 Private Bill Road',
  shipping: '99 Private Shipping Road'
};
const expectNoContact = body => {
  const raw = JSON.stringify(body);
  Object.values(SECRETS).forEach(secret => expect(raw).not.toContain(secret));
};

describe('OWASP group 1: who can read and change what', () => {
  jest.setTimeout(60000);
  let app, cfg, roles, users, tokens, statuses, artwork, order;

  const call = (method, who, path) => {
    const agent = request(app)[method](path);
    return who ? agent.set(signedIn(tokens[who])) : agent;
  };

  beforeAll(async () => {
    app = await getApp();
    cfg = require('../config/config');
  });
  afterAll(closeDatabase);

  beforeEach(async () => {
    await Promise.all([Role, Status, User, Artwork, Order, Submission, Storage, Verification].map(model => model.deleteMany({})));
    const definitions = {
      Admin: {}, Customer: {}, Artist: {},
      Reviewer: { submissions: 'view' },
      UserEditor: { users: 'edit' },
      RoleEditor: { roles: 'edit' },
      OrderViewer: { orders: 'view' },
      OverviewViewer: { overview: 'view' }
    };
    roles = {}; users = {}; tokens = {};
    for (const [name, permissions] of Object.entries(definitions)) {
      roles[name] = await Role.create({ title: text(name), isSystem: ['Admin', 'Customer', 'Artist'].includes(name), permissions });
      users[name] = await User.create({
        studentId: `SEC-${name}`,
        name: text(`${name} person`),
        role: roles[name]._id,
        course: 'course-a',
        bio: 'public bio',
        contact: name === 'Artist'
          ? { studentEmail: SECRETS.email, personalEmail: SECRETS.personal, telephone: SECRETS.phone }
          : { studentEmail: `${name.toLowerCase()}@example.test` },
        address: name === 'Artist' ? { bill: SECRETS.bill, shipping: SECRETS.shipping } : {}
      });
      tokens[name] = jwt.sign({ userId: users[name]._id, role: name }, cfg.jwtSecret, { expiresIn: '5m' });
    }
    statuses = {};
    for (const [code, title] of [['PENDING', 'Pending'], ['APPROVED', 'Approved'], ['RESERVED', 'Reserved'], ['AVAILABLE', 'Available']]) {
      statuses[code] = await Status.create({ code, title: text(title) });
    }
    artwork = await Artwork.create({
      title: text('Pending piece'), artist: users.Artist._id, price: 100, artworkCode: 'BA-69-00-001-01',
      status: { approval: statuses.PENDING._id, sale: statuses.AVAILABLE._id },
      remark: text('internal remark'), rejectionReason: 'internal reason', storageDetail: 'internal shelf'
    });
    order = await Order.create({
      user: users.Customer._id, artwork: [artwork._id], status: statuses.RESERVED._id,
      contact: { name: 'Buyer', email: 'buyer@example.test' }, orderNumber: 'SEC-1'
    });
  });

  it('F-10 recognises the Admin role however its id is written', async () => {
    const id = String(roles.Admin._id);
    for (const role of [id.toUpperCase(), { _id: id.toUpperCase() }, [id], Buffer.from(id, 'hex').toString('latin1')]) {
      const account = { studentId: 'SEC-NEW', role };
      for (const body of [account, [account]]) {
        expect([400, 403]).toContain((await call('post', 'UserEditor', '/api/v1/user').send(body)).status);
      }
      expect([400, 403]).toContain((await call('put', 'UserEditor', '/api/v1/user').send({ _id: users.Customer._id, role })).status);
    }
    expect(await User.countDocuments({ role: roles.Admin._id })).toBe(1);
  });

  describe('F-01 dashboard statistics', () => {
    const path = '/api/v1/dashboard/stats';
    it('needs overview:view', async () => {
      expect((await call('get', null, path)).status).toBe(401);
      for (const who of ['Customer', 'Artist', 'Reviewer', 'UserEditor']) expect((await call('get', who, path)).status).toBe(403);
      for (const who of ['OverviewViewer', 'Admin']) expect((await call('get', who, path)).status).toBe(200);
    });
    it('returns the same totals without artist contact data', async () => {
      await Artwork.create({ title: text('No status'), artist: users.Artist._id, status: { approval: null, sale: null }, category: null });
      const res = await call('get', 'Admin', path);
      const { summary, charts, pendingArtworks } = res.body.data;
      expect(summary).toEqual({ artworks: 2, users: 8, orders: 1 });
      expect(charts.status).toEqual([{ _id: 'Pending', count: 2 }]);
      expect(charts.category).toEqual([{ _id: 'Unknown', count: 2 }]);
      const now = new Date();
      expect(charts.orderAnalytics.year[now.getMonth()]).toBe(1);
      expect(charts.orderAnalytics.month[now.getDate() - 1]).toBe(1);
      expect(charts.orderAnalytics.day.reduce((a, b) => a + b, 0)).toBe(1);
      expect(charts.orderAnalytics.year).toHaveLength(12);
      expect(charts.orderAnalytics.month).toHaveLength(31);
      expect(charts.orderAnalytics.day).toHaveLength(24);
      expect(pendingArtworks).toHaveLength(1);
      expect(pendingArtworks[0].artworkCode).toBe('BA-69-00-001-01');
      expect(pendingArtworks[0].artist.name[0].value).toBe('Artist person');
      expect(pendingArtworks[0].status.approval.code).toBe('PENDING');
      for (const key of ['contact', 'address', 'studentId']) expect(pendingArtworks[0].artist[key]).toBeUndefined();
      for (const key of ['remark', 'rejectionReason', 'storageDetail']) expect(pendingArtworks[0][key]).toBeUndefined();
      expectNoContact(res.body);
    });
  });

  describe('F-02 system settings writes', () => {
    it.each(['message', 'verification', 'storage'])('%s can be written only with settings:edit', async name => {
      const path = `/api/v1/settings/${name}`;
      const body = { title: text('x'), number: 9, code: 9, message: text('x'), _id: String(artwork._id) };
      for (const method of ['post', 'put', 'delete']) {
        expect((await call(method, null, path).send(body)).status).toBe(401);
        for (const who of ['Customer', 'Artist', 'Reviewer', 'UserEditor']) {
          expect((await call(method, who, path).send(body)).status).toBe(403);
        }
      }
    });
    it('closes /verification/explorers', async () => {
      const before = await Verification.countDocuments();
      expect((await call('post', 'Admin', '/api/v1/settings/verification/explorers').send({ title: text('x') })).status).toBe(404);
      expect(await Verification.countDocuments()).toBe(before);
    });
    it('lets an administrator write only the listed fields', async () => {
      const created = await call('post', 'Admin', '/api/v1/settings/storage').send({ title: text('Shelf'), createdAt: '2000-01-01', extra: 1 });
      expect(created.status).toBe(200);
      expect(new Date(created.body.data.createdAt).getFullYear()).toBeGreaterThan(2020);
      const id = created.body.data._id;
      const updated = await call('put', 'Admin', '/api/v1/settings/storage').send({ _id: id, title: text('Room'), $set: { title: text('bad') } });
      expect(updated.status).toBe(200);
      expect(updated.body.data.title[0].value).toBe('Room');
      expect((await call('delete', 'Admin', '/api/v1/settings/storage').send({ _id: id })).status).toBe(200);
      expect(await Storage.countDocuments()).toBe(0);
    });
    it('updates and deletes messages by body._id and reports bad verification ids', async () => {
      const created = await call('post', 'Admin', '/api/v1/settings/message').send({ number: 7, code: 70000, message: text('seven') });
      expect(created.status).toBe(200);
      const id = created.body.data._id;
      const updated = await call('put', 'Admin', '/api/v1/settings/message').send({ _id: id, message: text('changed') });
      expect(updated.status).toBe(200);
      expect((await Message.findById(id).lean()).message[0].value).toBe('changed');
      expect((await call('delete', 'Admin', '/api/v1/settings/message').send({ _id: id })).status).toBe(200);
      expect(await Message.exists({ _id: id })).toBeFalsy();
      const bad = await call('put', 'Admin', '/api/v1/settings/verification').send({ _id: 'not-an-id', title: text('x') });
      expect(bad.status).toBe(400);
    });
  });

  describe('F-05 personal data in orders and user lists', () => {
    it.each([['get', '/api/v1/order'], ['post', '/api/v1/order/order']])('buyers get four artist fields from %s %s', async (method, path) => {
      const res = await call(method, 'Customer', path);
      expect(res.status).toBe(200);
      expect(Object.keys(res.body.data[0].artwork[0].artist).sort()).toEqual(['_id', 'bio', 'image', 'name']);
      expectNoContact(res.body);
      expect(JSON.stringify(res.body)).not.toContain('internal remark');
    });
    it('buyers get four artist fields back when they change an order', async () => {
      const res = await call('put', 'Customer', '/api/v1/order').send({ _id: order._id, address: { shipping: 'Buyer road' } });
      expect(res.status).toBe(200);
      expect(Object.keys(res.body.data.artwork[0].artist).sort()).toEqual(['_id', 'bio', 'image', 'name']);
      expectNoContact(res.body);
    });
    it('gives the full user list only to users:view', async () => {
      const full = await call('get', 'UserEditor', '/api/v1/user');
      expect(JSON.stringify(full.body)).toContain(SECRETS.email);
      expect(JSON.stringify((await call('get', 'Admin', '/api/v1/user')).body)).toContain(SECRETS.phone);
    });
    it('hides contact data of an old account that has no student ID or email keys', async () => {
      const { insertedId } = await User.collection.insertOne({
        name: [{ key: 'en', value: 'Old account' }], role: roles.Customer._id,
        contact: { telephone: '0800000001' }, address: { bill: 'Old account road' }
      });
      try {
        for (const who of ['Reviewer', 'OverviewViewer']) {
          const text = JSON.stringify((await call('get', who, '/api/v1/user')).body);
          expect(text).toContain('Old account');
          expect(text).not.toContain('0800000001');
          expect(text).not.toContain('Old account road');
        }
      } finally { await User.collection.deleteOne({ _id: insertedId }); }
    });
    it.each(['Reviewer', 'OrderViewer', 'OverviewViewer'])('%s sees names but no contact data anywhere', async who => {
      const list = await call('get', who, '/api/v1/user');
      expect(list.status).toBe(200);
      const artist = list.body.data.find(user => user._id === String(users.Artist._id));
      const allowed = ['_id', 'name', 'studentId', 'image', 'role', 'course', 'status'];
      expect(Object.keys(artist).every(key => allowed.includes(key))).toBe(true);
      expect(artist.studentId).toBe('SEC-Artist');
      expectNoContact(list.body);
      // The signed-in person still gets their own complete record.
      const self = list.body.data.find(user => user._id === String(users[who]._id));
      expect(self.contact.studentEmail).toBe(`${who.toLowerCase()}@example.test`);
      expectNoContact((await call('post', who, '/api/v1/user/explore').send({ _id: users.Artist._id })).body);
      expectNoContact((await call('get', who, '/api/v1/artwork')).body);
      expectNoContact((await call('get', who, '/api/v1/order')).body);
      expectNoContact((await call('get', who, '/api/v1/artwork/post-term')).body);
    });
    it('hides contact data from reviewers in submissions', async () => {
      await Submission.create({
        title: text('Round'), submissionCode: 'SEC-SUB', artist: [users.Artist._id],
        assignments: [{ title: text('Task'), artworks: [{ title: text('Work'), owner: users.Artist._id, status: statuses.PENDING._id }] }]
      });
      const res = await call('get', 'Reviewer', '/api/v1/submission');
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].artist[0].studentId).toBe('SEC-Artist');
      expectNoContact(res.body);
      expect(JSON.stringify((await call('get', 'Admin', '/api/v1/submission')).body)).toContain(SECRETS.email);
    });
  });

  describe('F-10 only administrators manage administrators', () => {
    const path = '/api/v1/user';
    it('rejects creating an Admin, one by one or in bulk', async () => {
      for (const body of [
        { studentId: 'NEW-1', role: roles.Admin._id, contact: { studentEmail: 'n1@example.test' } },
        { studentId: 'NEW-1', role: { _id: roles.Admin._id }, contact: { studentEmail: 'n1@example.test' } },
        [{ studentId: 'NEW-2', role: roles.Customer._id, contact: { studentEmail: 'n2@example.test' } },
          { studentId: 'NEW-1', role: roles.Admin._id, contact: { studentEmail: 'n1@example.test' } }]
      ]) expect((await call('post', 'UserEditor', path).send(body)).status).toBe(403);
      expect(await User.countDocuments({ studentId: /^NEW-/ })).toBe(0);
    });
    it('rejects touching an Admin account through bulk import', async () => {
      const res = await call('post', 'UserEditor', path).send([{ studentId: 'SEC-Admin', name: text('Hijacked'), contact: { studentEmail: 'evil@example.test' } }]);
      expect(res.status).toBe(403);
      expect((await User.findById(users.Admin._id)).contact.studentEmail).toBe('admin@example.test');
    });
    it('rejects promoting, editing or deleting an Admin and changing one\'s own role', async () => {
      const put = body => call('put', 'UserEditor', path).send(body);
      expect((await put({ _id: users.UserEditor._id, role: roles.Admin._id })).status).toBe(403);
      expect((await put({ _id: users.Customer._id, role: roles.Admin._id })).status).toBe(403);
      expect((await put({ _id: users.Customer._id, role: { _id: roles.Admin._id } })).status).toBe(403);
      expect((await put({ _id: users.UserEditor._id, role: roles.RoleEditor._id })).status).toBe(403);
      expect((await put({ _id: users.Admin._id, contact: { personalEmail: 'evil@example.test' } })).status).toBe(403);
      expect((await call('delete', 'UserEditor', path).send({ _id: users.Admin._id })).status).toBe(403);
      expect(await User.countDocuments({ role: roles.Admin._id })).toBe(1);
      expect((await put({ _id: users.Customer._id, bio: 'ok' })).status).toBe(200);
      expect((await put({ _id: users.UserEditor._id, role: roles.UserEditor._id, bio: 'same role' })).status).toBe(200);
    });
    it('keeps at least one Admin even when two are removed at the same time', async () => {
      expect((await call('delete', 'Admin', path).send({ _id: users.Admin._id })).status).toBe(409);
      expect((await call('put', 'Admin', path).send({ _id: users.Admin._id, role: roles.Customer._id })).status).toBe(409);
      expect((await call('put', 'Admin', path).send({ _id: users.Admin._id, role: null })).status).toBe(409);
      const second = await User.create({ studentId: 'SEC-Admin2', role: roles.Admin._id, contact: { studentEmail: 'admin2@example.test' } });
      const results = await Promise.all([users.Admin._id, second._id].map(_id => call('put', 'Admin', path).send({ _id, role: roles.Customer._id })));
      expect(results.map(res => res.status).filter(status => status === 200)).toHaveLength(1);
      expect(await User.countDocuments({ role: roles.Admin._id })).toBe(1);
    });
    it('stops a role editor from raising their own role or touching Admin', async () => {
      const put = body => call('put', 'RoleEditor', '/api/v1/settings/role').send(body);
      expect((await put({ _id: roles.RoleEditor._id, permissions: { roles: 'edit', users: 'edit' } })).status).toBe(403);
      expect((await put({ _id: roles.Admin._id, title: [{ key: 'en', value: 'Admin' }, { key: 'th', value: 'x' }] })).status).toBe(403);
      expect((await Role.findById(roles.RoleEditor._id).lean()).permissions.users).toBe('none');
      expect((await put({ _id: roles.Reviewer._id, permissions: { submissions: 'view', news: 'view' } })).status).toBe(200);
      expect((await put({ _id: roles.Reviewer._id, title: [{ key: 'th', value: 'admin' }] })).status).toBe(409);
    });
  });

  describe('F-11 query operators', () => {
    it('ignores operators sent to the role and storage lookups', async () => {
      await Storage.create({ title: text('Shelf') });
      const filter = { 'title.value': { $regex: '^Adm' }, $where: 'sleep(1)' };
      const role = await request(app).post('/api/v1/settings/role/explore').send(filter);
      expect(role.status).toBe(200);
      expect(role.body.data).toHaveLength(8);
      const storage = await request(app).get('/api/v1/settings/storage').send({ 'title.value': { $ne: 'Shelf' } });
      expect(storage.status).toBe(200);
      expect(storage.body.data).toHaveLength(1);
    });
    it.each(['/settings/group', '/settings/status', '/artwork/category'])('PUT %s changes a record only by its own id', async path => {
      for (const _id of [{ $ne: null }, { $exists: true }, ['x'], 'x', undefined]) {
        const answer = await request(app).put(`/api/v1${path}`).set(signedIn(tokens.Admin)).send({ _id, title: text('Overwritten') });
        expect([_id, answer.status]).toEqual([_id, 400]);
      }
      for (const resource of ['/settings/group', '/settings/status', '/artwork/category']) {
        expect(JSON.stringify((await request(app).get(`/api/v1${resource}`)).body)).not.toContain('Overwritten');
      }
    });
  });
});
