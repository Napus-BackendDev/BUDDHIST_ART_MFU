// Vue 3 migration, group 2: the session lives in a cookie that scripts cannot read (OWASP audit H-04).
const http = require('http');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn(() => ({ verifyIdToken: mockVerifyIdToken })) }));
jest.mock('node-cron', () => ({ schedule: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })) }));

const SHOP = 'https://shop.example.test';
process.env.CLIENT_URL = SHOP;
process.env.GOOGLE_CLIENT_ID = 'qa-google-client';

const { getApp, closeDatabase } = require('./appHelper');
const { signedIn } = require('./jestSupport/session');
const Role = require('../server/Project/Settings/models/role.model');
const User = require('../server/Project/User/models/user.model');

const text = value => [{ key: 'en', value }];
const SELF = '/api/v1/user';
const LOGOUT = '/api/v1/user/logout';

describe('Session cookie', () => {
  jest.setTimeout(60000);
  let app, secret, user, admin, artist;

  const tokenFor = (extra = {}) => jwt.sign({ userId: user._id, role: 'Customer', sid: 'qa-session', ...extra }, secret, { expiresIn: '5m' });
  const signIn = () => {
    mockVerifyIdToken.mockResolvedValue({ getPayload: () => ({ email: 'cookie@example.test', email_verified: true, name: 'Cookie' }) });
    return request(app).post('/api/v1/google/auth').send({ token: 'google-id-token' });
  };
  const cookieOf = response => (response.headers['set-cookie'] || []).find(line => line.includes('bas_session='));
  const valueOf = line => line.split(';')[0].split('=').slice(1).join('=');
  const bio = async () => (await User.findById(user._id).lean()).bio;
  const inProduction = async work => {
    const before = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try { return await work(); } finally { process.env.NODE_ENV = before; }
  };

  beforeAll(async () => {
    app = await getApp();
    secret = require('../config/config').jwtSecret;
  });
  afterAll(closeDatabase);
  beforeEach(async () => {
    await Promise.all([Role.deleteMany({}), User.deleteMany({})]);
    const roles = {};
    for (const name of ['Admin', 'Customer', 'Artist']) roles[name] = await Role.create({ title: text(name), permissions: {} });
    user = await User.create({ studentId: 'COOKIE-1', name: text('Cookie'), role: roles.Customer._id, bio: 'before', contact: { personalEmail: 'cookie@example.test' } });
    admin = await User.create({ studentId: 'COOKIE-2', name: text('Admin'), role: roles.Admin._id, contact: { personalEmail: 'cookie-admin@example.test' } });
    artist = await User.create({ studentId: 'COOKIE-3', name: text('Artist'), role: roles.Artist._id, contact: { personalEmail: 'cookie-artist@example.test' } });
    for (const level of ['info', 'warn', 'error']) jest.spyOn(console, level).mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  describe('sign-in', () => {
    it('puts the token in an HttpOnly cookie and nowhere in the answer', async () => {
      const res = await signIn();
      expect(res.status).toBe(200);
      const line = cookieOf(res);
      expect(line).toMatch(/^bas_session=/);
      expect(line).toMatch(/; HttpOnly/);
      expect(line).toMatch(/; SameSite=Strict/);
      expect(line).toMatch(/; Path=\/(;|$)/);
      expect(line).not.toMatch(/Secure|Domain=/);
      const token = valueOf(line);
      expect(JSON.stringify(res.body)).not.toContain(token);
      expect(res.body.data.token).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toMatch(/eyJ[\w-]+\.[\w-]+\./);
      const claims = jwt.verify(token, process.env.JWT_SECRET);
      expect(res.body.data.sessionId).toBe(claims.sid);
      expect(claims.exp - claims.iat).toBe(24 * 60 * 60);
      expect(Number(/Max-Age=(\d+)/.exec(line)[1])).toBe(24 * 60 * 60);
    });

    it('uses the protected cookie name over HTTPS in production', async () => {
      const line = await inProduction(async () => cookieOf(await signIn()));
      expect(line).toMatch(/^__Host-bas_session=/);
      for (const part of [/; Secure/, /; HttpOnly/, /; SameSite=Strict/, /; Path=\/(;|$)/]) expect(line).toMatch(part);
      expect(line).not.toMatch(/Domain=/);
      const token = valueOf(line);
      await inProduction(async () => {
        expect((await request(app).get(SELF).set('Cookie', `__Host-bas_session=${token}`)).status).toBe(200);
        // The development name is easier to plant from another subdomain, so production ignores it.
        expect((await request(app).get(SELF).set('Cookie', `bas_session=${token}`)).status).toBe(401);
      });
    });

    it('gives every sign-in its own session number', async () => {
      const [one, two] = [await signIn(), await signIn()];
      expect(one.body.data.sessionId).toBeTruthy();
      expect(one.body.data.sessionId).not.toBe(two.body.data.sessionId);
    });
  });

  describe('requests', () => {
    it('reads the session from the cookie and no longer from headers', async () => {
      const token = tokenFor();
      expect((await request(app).get(SELF).set('Cookie', `other=1; bas_session=${token}; last=2`)).status).toBe(200);
      expect((await request(app).get(SELF).set('X-Access-Token', token)).status).toBe(401);
      expect((await request(app).get(SELF).set('Authorization', `Bearer ${token}`)).status).toBe(401);
      expect((await request(app).get(SELF)).status).toBe(401);
      expect((await request(app).get(SELF).set('Cookie', 'bas_session=')).status).toBe(401);
    });

    it('refuses a tab that still shows an earlier sign-in', async () => {
      const call = id => request(app).put(SELF).set(signedIn(tokenFor())).set('X-Session-Id', id).send({ _id: user._id, bio: 'changed' });
      expect((await call('older-session')).status).toBe(401);
      expect(await bio()).toBe('before');
      expect((await call('qa-session')).status).toBe(200);
      expect(await bio()).toBe('changed');
    });

    it('shows public pages to a visitor whose browser still holds a revoked cookie', async () => {
      const revoked = tokenFor({ tokenVersion: 9 });
      const read = headers => request(app).post('/api/v1/user/explorers').set(signedIn(revoked)).set(headers).send({ _id: artist._id });
      expect((await read({})).status).toBe(200);
      // A page that believes it is signed in must learn that it is not.
      expect((await read({ 'X-Session-Id': 'qa-session' })).status).toBe(401);
      expect((await request(app).get(SELF).set(signedIn(revoked))).status).toBe(401);
    });
  });

  describe('sign-out', () => {
    it('revokes the session and removes the cookie', async () => {
      const token = valueOf(cookieOf(await signIn()));
      const res = await request(app).post(LOGOUT).set(signedIn(token)).send({});
      expect(res.status).toBe(204);
      expect(cookieOf(res)).toMatch(/^bas_session=;.*Path=\/;.*Expires=Thu, 01 Jan 1970.*HttpOnly.*SameSite=Strict/);
      expect((await request(app).get(SELF).set('Cookie', `bas_session=${token}`)).status).toBe(401);
    });
    it('removes the cookie even when the session could not be revoked', async () => {
      jest.spyOn(User, 'updateOne').mockRejectedValueOnce(new Error('connection lost'));
      const res = await request(app).post(LOGOUT).set(signedIn(tokenFor())).send({});
      expect(res.status).toBe(503);
      expect(cookieOf(res)).toMatch(/^bas_session=;/);
    });
    it('a tab with an earlier sign-in cannot end the newer one', async () => {
      const token = tokenFor();
      const res = await request(app).post(LOGOUT).set(signedIn(token)).set('X-Session-Id', 'older-session').send({});
      expect(res.status).toBe(401);
      expect(cookieOf(res)).toBeUndefined();
      expect((await request(app).get(SELF).set('Cookie', `bas_session=${token}`)).status).toBe(200);
    });
  });

  describe('requests from other websites', () => {
    const write = headers => request(app).put(SELF).set('Cookie', `bas_session=${tokenFor()}`).set(headers).send({ _id: user._id, bio: 'changed' });

    it.each([
      ['another website', { 'Sec-Fetch-Site': 'cross-site', Origin: 'https://evil.example.test' }],
      ['another website, without Origin', { 'Sec-Fetch-Site': 'cross-site' }],
      ['another subdomain', { 'Sec-Fetch-Site': 'same-site', Origin: 'https://evil.mfu.ac.th' }],
      ['an old browser on another website', { Origin: 'https://evil.example.test' }],
      ['a sandboxed page', { Origin: 'null' }],
      ['a typed address', { 'Sec-Fetch-Site': 'none' }],
      ['a caller that hides where it comes from', {}]
    ])('refuses a change from %s', async (name, headers) => {
      expect((await write(headers)).status).toBe(403);
      expect(await bio()).toBe('before');
    });

    it.each([
      ['the website', { 'Sec-Fetch-Site': 'same-origin', Origin: SHOP }],
      ['the website, without Origin', { 'Sec-Fetch-Site': 'same-origin' }],
      ['an old browser on the website', { Origin: SHOP }]
    ])('accepts a change from %s', async (name, headers) => {
      expect((await write(headers)).status).toBe(200);
      expect(await bio()).toBe('changed');
    });

    it('covers every method that changes data, sign-in included', async () => {
      for (const method of ['post', 'put', 'patch', 'delete']) {
        const res = await request(app)[method]('/api/v1/settings/group').set({ Cookie: `bas_session=${tokenFor()}`, 'Sec-Fetch-Site': 'cross-site' }).send({});
        expect([method, res.status]).toEqual([method, 403]);
      }
      const form = await request(app).post('/api/v1/google/auth').set({ 'Sec-Fetch-Site': 'cross-site', Origin: 'https://evil.example.test' }).type('form').send('token=google-id-token');
      expect(form.status).toBe(403);
      expect(cookieOf(form)).toBeUndefined();
      expect((await request(app).get(SELF).set({ Cookie: `bas_session=${tokenFor()}`, 'Sec-Fetch-Site': 'cross-site' })).status).toBe(200);
    });

    it('lets tools without a cookie call public endpoints', async () => {
      expect((await request(app).post('/api/v1/user/explorers').send({ _id: artist._id })).status).toBe(200);
    });
  });

  describe('live connection', () => {
    let server, io, base;
    const poll = (path, { method = 'GET', body, headers = {} } = {}) => new Promise((resolve, reject) => {
      const req = http.request(`${base}${path}`, { method, headers }, res => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => resolve({ status: res.statusCode, data }));
      });
      req.on('error', reject);
      req.end(body);
    });
    const connect = async (headers, auth) => {
      const open = await poll('/socket.io/?EIO=4&transport=polling', { headers });
      if (open.status !== 200) return `refused ${open.status}`;
      const sid = JSON.parse(open.data.slice(1)).sid;
      const query = `/socket.io/?EIO=4&transport=polling&sid=${sid}`;
      await poll(query, { method: 'POST', body: `40${auth ? JSON.stringify(auth) : ''}`, headers: { 'Content-Type': 'text/plain;charset=UTF-8' } });
      return (await poll(query)).data;
    };
    beforeAll(async () => {
      server = http.createServer(express());
      io = require('../server/routes/socket').createRealtime(server);
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
      base = `http://127.0.0.1:${server.address().port}`;
    });
    afterAll(() => new Promise(resolve => io.close(resolve)));

    it('needs the cookie; a token sent by the page is not enough', async () => {
      const token = tokenFor();
      expect(await connect({ Cookie: `bas_session=${token}` })).toMatch(/^40\{"sid"/);
      expect(await connect({}, { token })).toMatch(/^44.*unauthorized/);
      expect(await connect({})).toMatch(/^44.*unauthorized/);
      expect(await connect({ Cookie: `bas_session=${token}`, Origin: 'https://evil.example.test' })).toMatch(/^refused 40[03]/);
    });
  });

  it('an administrator still manages accounts through the cookie', async () => {
    const token = jwt.sign({ userId: admin._id, role: 'Admin' }, secret, { expiresIn: '5m' });
    const res = await request(app).put(SELF).set(signedIn(token)).send({ _id: user._id, isActive: false });
    expect(res.status).toBe(200);
    expect((await request(app).get(SELF).set('Cookie', `bas_session=${tokenFor()}`)).status).toBe(401);
  });
});
