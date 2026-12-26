// OWASP audit 2026-12-23, group 2: F-03, F-04, F-12, F-18.
const http = require('http');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { signedIn, sessionToken } = require('./jestSupport/session');

const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn(() => ({ verifyIdToken: mockVerifyIdToken })) }));
jest.mock('node-cron', () => ({ schedule: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })) }));

process.env.CLIENT_URL = 'https://shop.example.test';
process.env.GOOGLE_CLIENT_ID = 'qa-google-client';
process.env.ADMIN_EMAILS = 'listed-admin@example.test';

const { getApp, closeDatabase } = require('./appHelper');
const Role = require('../server/Project/Settings/models/role.model');
const User = require('../server/Project/User/models/user.model');

const text = value => [{ key: 'en', value }];
const SELF = '/api/v1/user';
const STAFF = '/api/v1/submission';

describe('OWASP group 2: identity and sessions', () => {
  jest.setTimeout(60000);
  let app, cfg, roles, users, output;

  const tokenFor = (name, extra = {}, options = { expiresIn: '5m' }) =>
    jwt.sign({ userId: users[name]._id, role: name, ...extra }, cfg.jwtSecret, options);
  const call = (method, token, path) => request(app)[method](path).set(signedIn(token));
  const auditEvents = () => output.flatMap(line => {
    try { const entry = JSON.parse(line); return entry && entry.type === 'security' ? [entry] : []; } catch (error) { return []; }
  });
  const settle = (ms = 50) => new Promise(resolve => setTimeout(resolve, ms));

  beforeAll(async () => {
    app = await getApp();
    cfg = require('../config/config');
  });
  afterAll(closeDatabase);

  beforeEach(async () => {
    await Promise.all([Role.deleteMany({}), User.deleteMany({})]);
    roles = {}; users = {};
    for (const [name, permissions] of Object.entries({
      Admin: {}, Customer: {}, Artist: {}, Reviewer: { submissions: 'view' }, UserEditor: { users: 'edit' }
    })) {
      roles[name] = await Role.create({ title: text(name), permissions });
      users[name] = await User.create({
        studentId: `SES-${name}`, name: text(name), role: roles[name]._id,
        contact: { studentEmail: `${name.toLowerCase()}@example.test` }
      });
    }
    users.SecondAdmin = await User.create({ studentId: 'SES-ADMIN-2', role: roles.Admin._id, contact: { studentEmail: 'second@example.test' } });
    output = [];
    for (const level of ['log', 'info', 'warn', 'error']) {
      jest.spyOn(console, level).mockImplementation((...args) => {
        output.push(args.map(arg => (typeof arg === 'string' ? arg : require('util').inspect(arg))).join(' '));
      });
    }
  });
  afterEach(() => jest.restoreAllMocks());

  describe('F-03 every request checks the account', () => {
    it('refuses a deleted account, Admin included', async () => {
      for (const name of ['Admin', 'Customer']) {
        const token = tokenFor(name);
        expect((await call('get', token, SELF)).status).toBe(200);
        await User.deleteOne({ _id: users[name]._id });
        expect((await call('get', token, SELF)).status).toBe(401);
      }
    });
    it('uses the role in the database, not the one in the token', async () => {
      const forged = tokenFor('Customer', { role: 'Admin' });
      expect((await call('get', forged, '/api/v1/dashboard/stats')).status).toBe(403);
    });
    it('refuses the old token after an administrator changes the role', async () => {
      const old = tokenFor('Reviewer');
      const change = await call('put', tokenFor('Admin'), SELF).send({ _id: users.Reviewer._id, role: roles.Customer._id });
      expect(change.status).toBe(200);
      expect((await call('get', old, SELF)).status).toBe(401);
      expect((await call('get', tokenFor('Reviewer', { tokenVersion: 1 }), SELF)).status).toBe(200);
    });
    it('keeps sessions when an edit does not touch the role', async () => {
      await call('put', tokenFor('Admin'), SELF).send({ _id: users.Reviewer._id, bio: 'New', role: roles.Reviewer._id });
      expect((await call('get', tokenFor('Reviewer'), SELF)).status).toBe(200);
    });
    it('refuses a suspended account until it is active again', async () => {
      const old = tokenFor('Artist');
      expect((await call('put', tokenFor('UserEditor'), SELF).send({ _id: users.Artist._id, isActive: false })).status).toBe(200);
      expect((await call('get', old, SELF)).status).toBe(401);
      expect((await call('put', tokenFor('UserEditor'), SELF).send({ _id: users.Artist._id, isActive: true })).status).toBe(200);
      expect((await call('get', old, SELF)).status).toBe(401);
      expect((await call('get', tokenFor('Artist', { tokenVersion: 1 }), SELF)).status).toBe(200);
    });
    it('does not let people change their own account state, nor suspend the last Admin', async () => {
      await call('put', tokenFor('Artist'), SELF).send({ _id: users.Artist._id, bio: 'x', isActive: false, tokenVersion: 9 });
      expect((await User.findById(users.Artist._id).select('+tokenVersion').lean())).toMatchObject({ isActive: true, tokenVersion: 0 });
      expect((await call('put', tokenFor('UserEditor'), SELF).send({ _id: users.Admin._id, isActive: false })).status).toBe(403);
      expect((await call('put', tokenFor('Admin'), SELF).send({ _id: users.SecondAdmin._id, isActive: false })).status).toBe(200);
      expect((await call('put', tokenFor('Admin'), SELF).send({ _id: users.Admin._id, isActive: false })).status).toBe(409);
    });
    it('logout revokes the token', async () => {
      const token = tokenFor('Customer');
      expect((await request(app).post('/api/v1/user/logout')).status).toBe(401);
      expect((await call('post', token, '/api/v1/user/logout')).status).toBe(204);
      expect((await call('get', token, SELF)).status).toBe(401);
      // The browser sends JSON.
      const next = tokenFor('Reviewer');
      expect((await call('post', next, '/api/v1/user/logout').send({})).status).toBe(204);
      expect((await call('get', next, SELF)).status).toBe(401);
    });
    it('accepts accounts and tokens created before the new fields existed', async () => {
      await User.collection.updateOne({ _id: users.Customer._id }, { $unset: { isActive: '', tokenVersion: '' } });
      expect((await call('get', tokenFor('Customer'), SELF)).status).toBe(200);
      await User.collection.updateOne({ _id: users.Customer._id }, { $unset: { role: '' } });
      expect((await call('get', tokenFor('Customer'), SELF)).status).toBe(200);
    });
    it('accepts HS256 only', async () => {
      expect((await call('get', tokenFor('Admin', {}, { algorithm: 'HS512' }), SELF)).status).toBe(401);
      expect((await call('get', jwt.sign({ userId: users.Admin._id }, '', { algorithm: 'none' }), SELF)).status).toBe(401);
    });
    it('answers 503 when the database cannot be read', async () => {
      const find = jest.spyOn(User, 'findById').mockImplementation(() => { throw new Error('connection lost'); });
      expect((await call('get', tokenFor('Admin'), SELF)).status).toBe(503);
      find.mockRestore();
      const { connection } = require('mongoose');
      const state = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(connection), 'readyState')
        || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Object.getPrototypeOf(connection)), 'readyState');
      Object.defineProperty(connection, 'readyState', { configurable: true, get: () => 0 });
      try {
        expect((await call('get', tokenFor('Admin'), SELF)).status).toBe(503);
      } finally {
        delete connection.readyState;
        expect(state).toBeDefined();
      }
      expect((await call('get', tokenFor('Admin'), SELF)).status).toBe(200);
    });
    it('never returns the token version', async () => {
      const res = await call('get', tokenFor('Admin'), SELF);
      expect(JSON.stringify(res.body)).not.toContain('tokenVersion');
    });
  });

  describe('F-04 Socket.IO', () => {
    let server, io, base;
    // Socket.IO's polling protocol, spoken directly so the test needs no client library.
    const poll = async (sid, method = 'get', body) => {
      const req = request(base)[method](`/socket.io/?EIO=4&transport=polling&sid=${sid}`).buffer(true)
        .parse((res, done) => { let data = ''; res.on('data', chunk => { data += chunk; }); res.on('end', () => done(null, data)); });
      const res = body === undefined ? await req : await req.set('Content-Type', 'text/plain').send(body);
      return { status: res.status, packets: String(res.body || '').split('\x1e') };
    };
    const connect = async token => {
      const open = await request(base).get('/socket.io/?EIO=4&transport=polling').set(token ? signedIn(token) : {}).buffer(true)
        .parse((res, done) => { let data = ''; res.on('data', chunk => { data += chunk; }); res.on('end', () => done(null, data)); });
      const { sid } = JSON.parse(open.body.slice(1));
      await poll(sid, 'post', '40');
      return { sid, reply: (await poll(sid)).packets[0] };
    };
    const next = async (sid, ms = 700) => Promise.race([poll(sid).then(res => res.packets), settle(ms).then(() => ['(nothing)'])]);

    beforeEach(async () => {
      server = http.createServer(app);
      const { createRealtime } = require('../server/routes/socket');
      io = createRealtime(server);
      app.set('io', io);
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
      base = `http://127.0.0.1:${server.address().port}`;
    });
    afterEach(async () => {
      app.set('io', undefined);
      await new Promise(resolve => io.close(resolve));
    });

    it('refuses a connection without a valid token', async () => {
      for (const token of [undefined, 'not-a-token', tokenFor('Admin', { tokenVersion: 7 })]) {
        expect((await connect(token)).reply).toBe('44{"message":"unauthorized"}');
      }
    });
    it('refuses other origins', async () => {
      const open = origin => request(base).get('/socket.io/?EIO=4&transport=polling').set('Origin', origin);
      expect((await open('https://evil.example')).status).toBe(403);
      const allowed = await open('https://shop.example.test');
      expect(allowed.status).toBe(200);
      expect(allowed.headers['access-control-allow-origin']).toBe('https://shop.example.test');
    });
    it('sends change events to back-office staff only', async () => {
      const staff = await connect(tokenFor('Reviewer'));
      const customer = await connect(tokenFor('Customer'));
      expect(staff.reply).toMatch(/^40/);
      expect(customer.reply).toMatch(/^40/);
      const heard = [next(staff.sid), next(customer.sid)];
      await call('put', tokenFor('Artist'), SELF).send({ _id: users.Artist._id, bio: 'changed' });
      const [toStaff, toCustomer] = await Promise.all(heard);
      expect(toStaff.join()).toContain('admin:data-changed');
      expect(toCustomer).toEqual(['(nothing)']);
    });
    it('no longer relays messages between clients', async () => {
      const [one, two] = [await connect(tokenFor('Admin')), await connect(tokenFor('Reviewer'))];
      const heard = next(two.sid);
      await poll(one.sid, 'post', '42["my message","hello"]');
      expect(await heard).toEqual(['(nothing)']);
    });
    it('closes the connection on logout, role change, suspension, deletion and expiry', async () => {
      const admin = tokenFor('SecondAdmin');
      const cases = [
        [tokenFor('Customer'), () => call('post', tokenFor('Customer'), '/api/v1/user/logout')],
        [tokenFor('Reviewer'), () => call('put', admin, SELF).send({ _id: users.Reviewer._id, role: roles.Artist._id })],
        [tokenFor('Artist'), () => call('put', admin, SELF).send({ _id: users.Artist._id, isActive: false })],
        [tokenFor('UserEditor'), () => call('delete', admin, SELF).send({ _id: users.UserEditor._id })],
        [tokenFor('Admin', {}, { expiresIn: '4s' }), () => settle(4000)]
      ];
      for (const [token, revoke] of cases) {
        const { sid, reply } = await connect(token);
        expect(reply).toMatch(/^40/);
        const closed = next(sid, 8000);
        await revoke();
        expect((await closed).join()).toMatch(/^(41|1|6,?41|.*"code":1)/);
        expect(io.of('/').sockets.size).toBe(0);
      }
    });
    it('sends nothing to a session revoked outside the API', async () => {
      const { sid } = await connect(tokenFor('Reviewer'));
      await User.collection.updateOne({ _id: users.Reviewer._id }, { $inc: { tokenVersion: 1 } });
      const heard = next(sid);
      await call('put', tokenFor('Artist'), SELF).send({ _id: users.Artist._id, bio: 'changed' });
      expect((await heard).join()).not.toContain('admin:data-changed');
    });
  });

  describe('F-12 Google sign-in', () => {
    const signIn = payload => {
      mockVerifyIdToken.mockResolvedValueOnce({ getPayload: () => ({ email_verified: true, name: 'Somebody', ...payload }) });
      return request(app).post('/api/v1/google/auth').send({ token: 'google-id-token' });
    };
    it('refuses to sign in without a client ID', async () => {
      const saved = process.env.GOOGLE_CLIENT_ID;
      delete process.env.GOOGLE_CLIENT_ID;
      try { expect((await signIn({ email: 'customer@example.test' })).status).toBe(503); }
      finally { process.env.GOOGLE_CLIENT_ID = saved; mockVerifyIdToken.mockReset(); }
    });
    it.each([false, undefined, 'true'])('refuses an unverified email (%p)', async value => {
      expect((await signIn({ email: 'customer@example.test', email_verified: value })).status).toBe(401);
    });
    it('matches a student ID only for the student domain', async () => {
      await User.create({ studentId: '6880000099', role: roles.Artist._id });
      const outside = await signIn({ email: '6880000099@lamduan.mfu.ac.th' });
      expect(outside.body.data.studentId).not.toBe('6880000099');
      await User.deleteOne({ _id: outside.body.data._id });
      const student = await signIn({ email: '6880000099@lamduan.mfu.ac.th', hd: 'lamduan.mfu.ac.th' });
      expect(student.body.data.studentId).toBe('6880000099');
      expect(student.body.data.role).toBe('Artist');
    });
    it.each(['buddhistart@mfu.ac.th', 'sattawat.nor@mfu.ac.th', 'listed-admin@example.test'])('never makes %s an Admin', async email => {
      expect((await signIn({ email })).body.data.role).toBe('Customer');
      expect((await signIn({ email })).body.data.role).toBe('Customer');
    });
    it('refuses a suspended account and issues versioned tokens', async () => {
      const first = await signIn({ email: 'artist@example.test' });
      expect(jwt.decode(sessionToken(first))).toMatchObject({ tokenVersion: 0 });
      await User.updateOne({ _id: users.Artist._id }, { $set: { isActive: false }, $inc: { tokenVersion: 1 } });
      expect((await signIn({ email: 'artist@example.test' })).status).toBe(403);
      await User.updateOne({ _id: users.Artist._id }, { $set: { isActive: true } });
      const again = await signIn({ email: 'artist@example.test' });
      expect((await call('get', sessionToken(again), SELF)).status).toBe(200);
      expect((await call('get', sessionToken(first), SELF)).status).toBe(401);
    });
    it('does not explain a failure to the caller', async () => {
      mockVerifyIdToken.mockRejectedValueOnce(new Error('internal detail'));
      const res = await request(app).post('/api/v1/google/auth').send({ token: 'google-id-token' });
      expect(res.status).toBe(401);
      expect(JSON.stringify(res.body)).not.toContain('internal detail');
    });
  });

  describe('F-18 security audit trail', () => {
    it('records sign-ins, refusals and privileged changes as JSON', async () => {
      mockVerifyIdToken.mockResolvedValueOnce({ getPayload: () => ({ email: 'artist@example.test', email_verified: true }) });
      const signedIn = await request(app).post('/api/v1/google/auth').send({ token: 'google-id-token' });
      mockVerifyIdToken.mockRejectedValueOnce(new Error('bad token for thief@example.test'));
      await request(app).post('/api/v1/google/auth').send({ token: 'aaaaaaaaaa.bbbbbbbbbb.cccccccccc' });
      await request(app).get('/api/v1/user?email=query@example.test');
      await call('get', tokenFor('Customer'), '/api/v1/dashboard/stats');
      const admin = tokenFor('Admin');
      await call('put', admin, SELF).send({ _id: users.Reviewer._id, role: roles.Artist._id });
      await call('put', admin, SELF).send({ _id: users.Customer._id, isActive: false });
      await call('delete', admin, SELF).send({ _id: users.UserEditor._id });
      await call('post', admin, '/api/v1/settings/role').send({ title: text('Curator') });
      await call('post', admin, '/api/v1/settings/group').send({ title: [...text('Group'), { key: 'th', value: 'กลุ่ม' }] });
      await settle();
      const events = auditEvents();
      const find = event => events.find(entry => entry.event === event);
      expect(find('login_succeeded')).toMatchObject({ actorId: String(users.Artist._id) });
      expect(find('login_failed')).toMatchObject({ status: 401, reason: 'invalid_google_token' });
      expect(find('unauthenticated')).toMatchObject({ status: 401, method: 'GET', path: '/api/v1/user' });
      expect(find('forbidden')).toMatchObject({ status: 403, actorId: String(users.Customer._id), actorRole: 'Customer' });
      expect(find('user_role_changed')).toMatchObject({
        actorId: String(users.Admin._id), targetId: String(users.Reviewer._id), fromRole: 'Reviewer', toRole: 'Artist'
      });
      expect(find('user_suspended')).toMatchObject({ targetId: String(users.Customer._id) });
      expect(find('user_deleted')).toMatchObject({ targetId: String(users.UserEditor._id) });
      expect(events.filter(entry => entry.event === 'settings_changed').map(entry => entry.resource)).toEqual(['role', 'group']);
      events.forEach(entry => expect(Date.parse(entry.time)).not.toBeNaN());

      const everything = output.join('\n');
      for (const secret of [sessionToken(signedIn), admin, 'google-id-token', 'aaaaaaaaaa.bbbbbbbbbb', '@example.test', 'internal detail']) {
        expect(everything).not.toContain(secret);
      }
    });
    it('keeps bodies, addresses and query strings out of error and request logs', async () => {
      const broken = await request(app).post('/api/v1/google/auth').set('Content-Type', 'application/json').send('{"token":"private-google-token","email":"who@example.test"');
      expect(broken.status).toBe(400);
      expect((await call('post', tokenFor('Customer'), '/api/v1/user/logout').set('Content-Type', 'application/json').send('null')).status).toBe(400);
      const written = [];
      jest.spyOn(process.stdout, 'write').mockImplementation(text => { written.push(String(text)); return true; });
      await request(app).get('/api/v1/news?email=who@example.test&find=private-name').set('Referer', 'https://shop.example.test/login?redirect=private-name');
      await settle();
      const logError = require('../helpers/logError');
      logError('[Order]', Object.assign(new Error('No recipients defined: who@example.test'), { body: 'private-body', rejected: ['who@example.test'] }));
      const everything = output.concat(written).join('\n');
      expect(everything).toContain('No recipients defined: [email]');
      expect(everything).toContain('/api/v1/news');
      for (const secret of ['private-google-token', 'who@', 'private-name', 'private-body']) expect(everything).not.toContain(secret);
      const raw = [];
      for (const dir of ['server', 'helpers', 'middleware']) {
        for (const file of require('fs').readdirSync(require('path').join(__dirname, '..', dir), { recursive: true })) {
          if (!/\.js$/.test(file)) continue;
          const source = require('fs').readFileSync(require('path').join(__dirname, '..', dir, file), 'utf8');
          if (/console\.\w+\((?:[^()\n]*,\s*)?(?:err|error|e|\w+Err|\w+Error)\)/.test(source)) raw.push(file);
        }
      }
      expect(raw).toEqual([]);
    });
    it('keeps a signed link out of the request log however its address is written', async () => {
      // A client may put the full address in the request line.
      const absoluteGet = path => new Promise((resolve, reject) => {
        const server = app.listen(0, '127.0.0.1', () => require('http')
          .get({ port: server.address().port, host: '127.0.0.1', path }, response => { response.resume(); response.on('end', () => server.close(resolve)); })
          .on('error', reject));
      });
      const signature = 'signedPart'.padEnd(43, 'x'); // as long as a real one
      const written = [];
      jest.spyOn(process.stdout, 'write').mockImplementation(text => { written.push(String(text)); return true; });
      for (const start of ['/api/v1/media', '/api/v1//media', '/API/V1/Media', '/api/v1/media/']) await request(app).get(`${start}/p1.v/${signature}/x.png`);
      await absoluteGet(`http://shop.example.test/api/v1/media/p1.v/${signature}/x.png`);
      await request(app).get('/api/v1/news');
      await settle();
      const everything = output.concat(written).join('\n');
      expect(everything).toContain('/api/v1/news');
      expect(everything).not.toContain(signature);
    });
    it('keeps a signed link out of the log when its address is misspelled, encoded or sent as Referer', async () => {
      const signature = 'signed-Part_'.padEnd(43, 'x');
      const encoded = signature.replace('signed', '%73igned');
      const link = `/api/v1/media/p1.v/${signature}/account/x.png`;
      const written = [];
      jest.spyOn(process.stdout, 'write').mockImplementation(text => { written.push(String(text)); return true; });
      for (const address of [
        `/api/v1/%6dedia/p1.v/${signature}/x.png`, `/api/v1/medai/p1.v/${signature}/x.png`, `/api/v1/media%2fp1.v%2f${signature}%2fx.png`,
        `/apii/v1/media/p1.v/${signature}/x.png`, `/${signature}`, `/api/v1/medai/p1.v/${encoded}/x.png`, `/x%zz/${signature}`,
        `/api/v1/news/${signature}`, `/api/v1/artwork/%zz${signature}`
      ]) await request(app).get(address);
      for (const referer of [`https://shop.example.test${link}`, `https://shop.example.test/api/v1/%6dedia/p1.v/${encoded}/x.png`, `https://shop.example.test/?next=${link}`]) {
        await request(app).get('/api/v1/news').set('Referer', referer);
      }
      await request(app).get('/api/v1/news').set('Origin', `https://shop.example.test${link}`);
      await settle();
      require('../helpers/logError')('[Request]', new URIError(`Failed to decode param '${link}%zz'`));
      const everything = output.concat(written).join('\n');
      expect(everything).toContain('/api/v1/news');
      expect(everything).toContain('/api/v1/medai/p1.v/[link]');
      expect(everything).toContain('Failed to decode param');
      for (const secret of [signature, encoded, signature.slice(12)]) expect(everything).not.toContain(secret);
    });
    it('closes the connection when the id is written in capitals', async () => {
      const { disconnectAccount } = require('../server/routes/socket');
      const rooms = [];
      const io = { in: room => { rooms.push(room); return { disconnectSockets: jest.fn() }; } };
      const id = String(users.Customer._id);
      disconnectAccount({ app: { get: () => io } }, id.toUpperCase());
      disconnectAccount({ app: { get: () => io } }, id);
      expect(rooms[0]).toBe(rooms[1]);
    });
    it('records rate limiting once per window', async () => {
      const express = require('express');
      const { createApiLimiter } = require('../config/rateLimit');
      const { auditDenied } = require('../helpers/auditLog');
      const limited = express().use(auditDenied, createApiLimiter({ RATE_LIMIT_READ_MAX: '1' }), (req, res) => res.json({}));
      for (let i = 0; i < 4; i++) await request(limited).get('/news');
      await settle();
      expect(auditEvents().filter(entry => entry.event === 'rate_limited')).toHaveLength(1);
    });
  });

  it('staff with a tab permission still reach their pages', async () => {
    expect((await call('get', tokenFor('Reviewer'), STAFF)).status).toBe(200);
  });
});
