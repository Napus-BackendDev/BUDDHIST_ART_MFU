// OWASP audit 2026-12-23, group 3: F-06, F-07, F-08, F-16, H-06.
const fs = require('fs');
const path = require('path');
const http = require('http');
const zlib = require('zlib');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { signedIn } = require('./jestSupport/session');
const sharp = require('sharp');

jest.mock('node-cron', () => ({ schedule: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })) }));
jest.mock('../helpers/google/Mail', () => ({ sendMail: jest.fn().mockResolvedValue(true) }));

process.env.BASE_SERVER_URL = 'https://shop.example.test';
process.env.CLIENT_URL = 'https://shop.example.test';
process.env.MFU_DRIVE_ENABLED = 'false';
process.env.MFU_DRIVE_SHARE_URL = 'https://mfudrive.mfu.ac.th/s/our-share';
process.env.MFU_DRIVE_WEBDAV_URL = 'https://mfudrive.mfu.ac.th/public.php/dav/files/our-share';
process.env.MFU_DRIVE_PUBLIC_URL = '';
process.env.MFU_DRIVE_USERNAME = 'qa-drive-user';
process.env.MFU_DRIVE_PASSWORD = 'qa-drive-pass';

const { getApp, closeDatabase, signInAs } = require('./appHelper');
const { sendMail } = require('../helpers/google/Mail');

const PUBLIC = path.join(__dirname, '../public');
const HOST = 'https://shop.example.test';
const DAY = 24 * 60 * 60 * 1000;
const text = value => [{ key: 'en', value }];
// New folder names on every run, so files of an earlier run cannot change a result.
const runId = `7${Date.now()}`;
const optional = file => { try { return require(file); } catch (error) { return null; } };

/** A zip whose entries all hold the same deflated data. Much faster than packing hundreds of MB with JSZip. */
const zipOf = (count, data, size) => {
  const locals = []; const central = []; let offset = 0;
  for (let i = 0; i < count; i++) {
    const name = Buffer.from(`xl/media/${i}.bin`);
    const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(8, 8);
    head.writeUInt32LE(data.length, 18); head.writeUInt32LE(size, 22); head.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(20, 4); entry.writeUInt16LE(20, 6); entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(size, 24); entry.writeUInt16LE(name.length, 28); entry.writeUInt32LE(offset, 42);
    locals.push(head, name, data); central.push(entry, name); offset += head.length + name.length + data.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(count, 8); end.writeUInt16LE(count, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
};

describe('OWASP group 3: files, pictures and PDFs', () => {
  jest.setTimeout(60000);
  let app, Artwork, Order, Submission, User, Status, New, cfg;
  let artist, peer, buyer, statuses, tokens, folders, picture;
  const created = new Set();

  const put = (relative, content = picture) => {
    const file = path.join(PUBLIC, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    return `${HOST}/${relative.split('/').map(encodeURIComponent).join('/')}`;
  };
  const get = url => request(app).get(url).buffer(true).parse((res, done) => {
    const parts = []; res.on('data', part => parts.push(part)); res.on('end', () => done(null, Buffer.concat(parts)));
  });
  const as = (name, method, url) => request(app)[method](url).set(signedIn(tokens[name]));
  const open = () => ({ startAt: new Date(Date.now() - DAY), endAt: new Date(Date.now() + DAY) });
  const isLink = value => /^\/api\/v1\/media\//.test(String(value));

  beforeAll(async () => {
    app = await getApp();
    cfg = require('../config/config');
    Artwork = require('../server/Project/Artwork/models/artwork.model');
    Order = require('../server/Project/Order/models/order.model');
    Submission = require('../server/Project/Submission/models/submission.model');
    User = require('../server/Project/User/models/user.model');
    Status = require('../server/Project/Settings/models/status.model');
    New = require('../server/Project/New/models/new.model');
    picture = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#a03020' } }).png().toBuffer();
    statuses = {};
    for (const [code, name] of [['PENDING', 'Pending'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected'], ['RESERVED', 'Reserved'], ['AVAILABLE', 'Available'], ['SOLD_OUT', 'Sold Out']]) {
      statuses[code] = await Status.create({ code, title: text(name) });
    }
    [artist, peer, buyer] = await User.create([runId + '1', runId + '2', 'QA-FILES-BUYER'].map(studentId => ({ studentId, name: text(studentId) })));
    tokens = {
      Artist: await signInAs('Artist', artist._id), Peer: await signInAs('Artist', peer._id),
      Buyer: await signInAs('Customer', buyer._id), Other: await signInAs('Customer'), Admin: await signInAs('Admin')
    };
    folders = { artist: `account/Artist/${artist.studentId}_${artist.studentId}`, buyer: `account/User/${buyer._id}_QA` };
    created.add(folders.artist); created.add(folders.buyer); created.add(`account/Artist/${peer.studentId}_${peer.studentId}`);
    created.add(`account/User/${buyer._id}_${buyer.studentId}`); created.add('system/new/qa-security-files');
  });
  afterAll(async () => {
    for (const folder of created) fs.rmSync(path.join(PUBLIC, folder), { recursive: true, force: true });
    for (const folder of ['account/Artist', 'account/User', 'account', 'system/new']) {
      try { fs.rmdirSync(path.join(PUBLIC, folder)); } catch (error) { /* not empty or not there */ }
    }
    await closeDatabase();
  });
  beforeEach(async () => {
    await Promise.all([Artwork.deleteMany({}), Order.deleteMany({}), Submission.deleteMany({}), New.deleteMany({})]);
    sendMail.mockClear();
  });
  afterEach(() => jest.restoreAllMocks());

  const artwork = (approval, image, extra = {}) => Artwork.create({
    artworkCode: `QA-${Math.random().toString(36).slice(2)}`, title: text('Work'), artist: artist._id, image, images: [image],
    price: 100, status: { approval: statuses[approval]._id, sale: statuses.AVAILABLE._id }, ...extra
  });
  const order = (extra = {}) => Order.create({
    user: buyer._id, contact: { name: 'QA', email: 'buyer@example.test' }, status: statuses.PENDING._id, orderNumber: `QA-${Date.now()}`, ...extra
  });

  describe('F-08 no direct file access', () => {
    it('refuses every direct path to private files', async () => {
      put(`${folders.buyer}/Order/slip.png`); put(`${folders.artist}/Submission/a.png`);
      const signature = fs.readdirSync(path.join(PUBLIC, 'system/Signature'))[0];
      const paths = [`/${folders.buyer}/Order/slip.png`, `/uploads/${folders.buyer}/Order/slip.png`, `/${folders.artist}/Submission/a.png`,
        `/ACCOUNT${folders.artist.slice(7)}/Submission/a.png`, `/assets/../${folders.artist}/Submission/a.png`, `/%61ccount${folders.artist.slice(7)}/Submission/a.png`,
        `//${folders.artist}/Submission/a.png`, `/uploads//${folders.artist}/Submission/a.png`,
        `/system/Signature/${signature || 'sign.png'}`, `/uploads/system/signature/${signature || 'sign.png'}`];
      for (const url of paths) expect([url, (await get(url)).status]).toEqual([url, 404]);
    });

    it('reaches the browser through the nginx of the website', () => {
      // The rule for picture files would otherwise answer /api/v1/media/....png itself, with 404.
      const conf = fs.readFileSync(path.join(__dirname, '../../frontend/nginx.conf'), 'utf8');
      expect(conf).toMatch(/location \^~ \/api\/ \{/);
    });

    it('never signs an address that a person typed into a text field', async () => {
      const slip = put(`${folders.buyer}/Order/victim.png`);
      const pending = put(`${folders.artist}/Submission/victim.png`);
      const otherId = jwt.decode(tokens.Other).userId;
      const inText = [];
      const collect = (label, res) => { if (/api\/v1\/media/.test(JSON.stringify(res.body))) inText.push(label); };
      collect('own profile', await as('Other', 'put', '/api/v1/user').send({ _id: otherId, bio: slip }));
      await User.updateOne({ _id: otherId }, { $set: { bio: slip } });
      collect('profile, not signed in', await request(app).post('/api/v1/user/explore').send({ _id: otherId }));
      await order({ user: otherId, address: { bill: slip, shipping: slip }, contact: { name: slip, email: 'x@example.test' }, remark: slip });
      collect('order', await as('Other', 'get', '/api/v1/order'));
      await artwork('APPROVED', null, { images: [], artist: peer._id, title: text(pending), description: text(pending) });
      for (const name of ['Peer', 'Admin']) collect(`artwork as ${name}`, await as(name, 'get', '/api/v1/artwork'));
      expect(inText).toEqual([]);
    });

    it('does not accept a picture because of a link that was issued to somebody else', async () => {
      const pending = put(`${folders.artist}/Submission/other.png`);
      const links = require('../helpers/mediaLinks');
      const leaked = links.link(links.mediaPath(pending), { user: { userId: String(artist._id), role: 'Artist' } });
      const res = await as('Peer', 'put', '/api/v1/user').send({ _id: String(peer._id), image: leaked });
      expect(res.status).toBe(400);
      expect(JSON.stringify(await User.findById(peer._id).lean())).not.toContain('other.png');
    });

    it('gives the slip to its buyer and the staff through a short link only', async () => {
      const image = put(`${folders.buyer}/Order/slip.png`);
      const doc = await order({ image });
      for (const name of ['Buyer', 'Admin']) {
        const list = await as(name, 'get', '/api/v1/order');
        const link = list.body.data.find(item => item._id === String(doc._id)).image;
        expect(isLink(link)).toBe(true);
        expect(JSON.stringify(list.body)).not.toContain(HOST);
        const opened = await get(link);
        expect(opened.status).toBe(200);
        expect(opened.body.equals(picture)).toBe(true);
        expect(opened.headers['cache-control']).toBe('private, no-store');
        expect(opened.headers['content-type']).toBe('image/png');
        jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 15 * 60 * 1000 + 1000);
        expect((await get(link)).status).toBe(403);
        jest.restoreAllMocks();
      }
      expect((await as('Other', 'get', '/api/v1/order')).body.data).toEqual([]);
      expect((await Order.findById(doc._id).lean()).image).toBe(image);
    });

    it('works for folder names with a # in the title', () => {
      const { storedUrl, resolveStoredPublicFile } = require('../helpers/publicFiles');
      const relative = `${folders.artist}/Artwork/Work #1/a.png`;
      put(relative);
      expect(require('../helpers/mediaLinks').mediaPath(storedUrl(relative))).toBe(relative);
      expect(resolveStoredPublicFile(storedUrl(relative))).toMatch(/Work #1/);
    });
    it('never opens a slip through a bad address that was saved before the rules existed', async () => {
      const slip = put(`${folders.buyer}/Order/planted.png`);
      const file = `User/${folders.buyer.split('/')[2]}/Order/planted.png`;
      const own = `/${folders.artist}/Artwork`;
      const planted = [slip, `${own}/../../../${file}`, `${own}/%2e%2e/%2e%2e/%2e%2e/${file}`, `${own}/..%2f..%2f..%2f${file}`];
      const links = require('../helpers/mediaLinks');
      const answer = body => {
        let sent;
        const response = { json: () => undefined, get: () => 'application/json', send: text => { sent = text; } };
        links.signResponses({ user: null }, response, () => undefined);
        response.json(body);
        return sent;
      };
      for (const image of planted) {
        expect(answer({ data: [{ title: text('Planted'), image, images: [image] }, { name: text('Person'), image, coverImage: image }] })).not.toContain(links.PREFIX);
      }
      // Orders, replaced slips and the answer to an upload still carry the slip.
      expect(answer({ orderNumber: '1', image: slip, slipHistory: [{ image: slip }] }).split(links.PREFIX)).toHaveLength(3);
      expect(answer({ url: slip, urls: [slip] }).split(links.PREFIX)).toHaveLength(3);
    });
    it('refuses a changed link', async () => {
      const image = put(`${folders.buyer}/Order/slip.png`); put(`${folders.buyer}/Order/other.png`);
      await order({ image });
      const link = (await as('Buyer', 'get', '/api/v1/order')).body.data[0].image;
      const [, , , , ticket, signature] = link.split('/');
      const later = `p${(parseInt(ticket.slice(1).split('.')[0], 36) + 3600).toString(36)}.${ticket.split('.')[1]}`;
      for (const changed of [link.replace('slip.png', 'other.png'), link.replace(ticket, later), link.replace(ticket, `d${ticket.slice(1)}`),
        link.replace(signature, 'A'.repeat(43)), link.replace(signature, ''), link.replace('slip.png', '..%2F..%2F..%2F..%2Fpackage.json')]) {
        expect([changed, (await get(changed)).status]).toEqual([changed, 403]);
      }
    });

    it('renews a link only for the person who received it', async () => {
      await order({ image: put(`${folders.buyer}/Order/slip.png`) });
      const url = (await as('Buyer', 'get', '/api/v1/order')).body.data[0].image;
      const now = Date.now();
      jest.spyOn(Date, 'now').mockReturnValue(now + 20 * 60 * 1000);
      expect((await get(url)).status).toBe(403);
      tokens.Late = jwt.sign({ userId: buyer._id, role: 'Customer' }, cfg.jwtSecret, { expiresIn: '1h' });
      const renewed = await as('Late', 'post', '/api/v1/media/renew').send({ url });
      expect(renewed.status).toBe(200);
      expect((await get(renewed.body.data.url)).status).toBe(200);
      const stranger = jwt.sign({ userId: peer._id, role: 'Artist' }, cfg.jwtSecret, { expiresIn: '1h' });
      expect((await request(app).post('/api/v1/media/renew').set(signedIn(stranger)).send({ url })).status).toBe(403);
      expect((await request(app).post('/api/v1/media/renew').send({ url })).status).toBe(401);
      await User.updateOne({ _id: buyer._id }, { $inc: { tokenVersion: 1 } });
      const again = jwt.sign({ userId: buyer._id, role: 'Customer', tokenVersion: 1 }, cfg.jwtSecret, { expiresIn: '1h' });
      expect((await request(app).post('/api/v1/media/renew').set(signedIn(again)).send({ url })).status).toBe(403);
      await User.updateOne({ _id: buyer._id }, { $set: { tokenVersion: 0 } });
    });

    it('keeps one cacheable link a day for approved work, profiles and news', async () => {
      await artwork('APPROVED', put(`${folders.artist}/Artwork/ok's (1).png`));
      await User.updateOne({ _id: artist._id }, { $set: { image: put(`${folders.artist}/Profile/me.png`) } });
      await New.create({ title: text('News'), images: [put('system/new/qa-security-files/1.png')] });
      const noon = Math.floor(Date.now() / DAY) * DAY + DAY / 2;
      const linksAt = async at => {
        jest.spyOn(Date, 'now').mockReturnValue(at);
        const [works, news] = [await request(app).get('/api/v1/artwork'), await request(app).get('/api/v1/news')];
        jest.restoreAllMocks();
        return [works.body.data[0].image, works.body.data[0].images[0], works.body.data[0].artist.image, news.body.data[0].images[0]];
      };
      const links = await linksAt(noon);
      expect(links.every(isLink)).toBe(true);
      expect(await linksAt(noon + 11 * 60 * 60 * 1000)).toEqual(links);
      for (const link of links) {
        const opened = await get(link);
        expect(opened.status).toBe(200);
        expect(opened.headers['cache-control']).toBe('public, max-age=86400');
      }
    });

    it('gives work under review a private link', async () => {
      await artwork('PENDING', put(`${folders.artist}/Artwork/wait.png`));
      expect((await request(app).get('/api/v1/artwork')).body.data).toEqual([]);
      for (const name of ['Artist', 'Admin']) {
        const [item] = (await as(name, 'get', '/api/v1/artwork')).body.data;
        for (const link of [item.image, item.images[0]]) expect((await get(link)).headers['cache-control']).toBe('private, no-store');
      }
    });

    it('saves the original address when a form sends a link back', async () => {
      const image = put(`${folders.artist}/Artwork/keep.png`);
      const doc = await artwork('PENDING', image);
      const shown = (await as('Artist', 'get', '/api/v1/artwork')).body.data[0].images;
      const saved = await as('Artist', 'put', '/api/v1/artwork').send({ _id: doc._id, title: text('Renamed'), image: `http://localhost:8083${shown[0]}`, images: shown });
      expect(saved.status).toBe(200);
      expect(await Artwork.findById(doc._id).lean()).toMatchObject({ image, images: [image], title: [{ value: 'Renamed' }] });
      const added = await as('Artist', 'put', '/api/v1/artwork/upload').field('_id', String(doc._id))
        .field('existingImages', JSON.stringify(shown)).attach('image', picture, 'second.png');
      expect(added.status).toBe(200);
      const { images } = await Artwork.findById(doc._id).lean();
      expect(images).toHaveLength(2);
      expect(images[0]).toBe(image);
      expect(images.join()).not.toContain('/api/v1/media/');
    });

    it('reads MFU Drive on the server, so its share token never reaches a browser', async () => {
      const drive = require('../helpers/mfuDrive');
      const share = 'https://mfudrive.mfu.ac.th/public.php/dav/files/our-share';
      await artwork('APPROVED', `${share}/${folders.artist}/Artwork/only-on-drive.png`);
      process.env.MFU_DRIVE_ENABLED = 'true';
      try {
        const list = await request(app).get('/api/v1/artwork');
        expect(JSON.stringify(list.body)).not.toContain('our-share');
        jest.spyOn(drive, 'downloadStream').mockImplementation(async () => require('stream').Readable.from([picture]));
        const opened = await get(list.body.data[0].image);
        expect(opened.status).toBe(200);
        expect(opened.body.equals(picture)).toBe(true);
        expect(drive.downloadStream).toHaveBeenCalledWith(`${folders.artist}/Artwork/only-on-drive.png`);
      } finally { process.env.MFU_DRIVE_ENABLED = 'false'; }
    });
  });

  describe('H-06 classmates', () => {
    it('see only their own work and approved work', async () => {
      const image = put(`${folders.artist}/Submission/draft.png`);
      const google = 'https://drive.google.com/file/d/qa-file/view';
      const round = { title: text('Round'), artist: [artist._id, peer._id], artworks: [
        { title: text('Draft'), owner: artist._id, status: statuses.PENDING._id, image: google },
        { title: text('Done'), owner: artist._id, status: statuses.APPROVED._id, image }] };
      const doc = await Submission.create({ title: text('Class'), artist: [artist._id, peer._id], assignments: [round] });
      const seen = async name => (await as(name, 'post', '/api/v1/submission/explore').send({ _id: doc._id })).body.data.assignments[0].artworks.map(item => item.title[0].value);
      expect(await seen('Artist')).toEqual(['Draft', 'Done']);
      expect(await seen('Admin')).toEqual(['Draft', 'Done']);
      expect(await seen('Peer')).toEqual(['Done']);
      expect((await as('Peer', 'get', `/api/v1/submission/image/${doc.assignments[0].artworks[0]._id}`)).status).toBe(404);
    });
  });

  describe('F-07 image addresses', () => {
    const refused = () => ['http://169.254.169.254/latest/meta-data', 'http://localhost:27017/x.png', 'file:///etc/passwd', 'https://evil.example/a.png',
      'https://mfudrive.mfu.ac.th/s/someone-else/download', 'https://user:pass@drive.google.com/x', 'javascript:alert(1)', '//evil.example/a.png',
      `${HOST}/${folders.buyer}/Order/slip.png`, `/${folders.buyer}/Order/slip.png`, `${HOST}/system/Signature/sign.png`,
      `${HOST}/account/Artist/${peer.studentId}_x/Submission/secret.png`, `${HOST}/${folders.artist}/../../User/${buyer._id}_QA/Order/slip.png`,
      `/api/v1/media/p1.guest/${'A'.repeat(43)}/${folders.buyer}/Order/slip.png`];
    const accepted = () => ['https://drive.google.com/file/d/abc/view', 'https://lh3.googleusercontent.com/d/abc', `${HOST}/${folders.artist}/Artwork/mine.png`];

    it('are checked when an artist saves artwork', async () => {
      for (const image of refused()) {
        const res = await as('Artist', 'post', '/api/v1/artwork').send({ title: text('X'), image });
        expect([image, res.status]).toEqual([image, 400]);
        const many = await as('Artist', 'post', '/api/v1/artwork').send({ title: text('X'), images: [accepted()[0], image] });
        expect([image, many.status]).toEqual([image, 400]);
      }
      expect(await Artwork.countDocuments()).toBe(0);
      for (const image of accepted()) expect((await as('Artist', 'post', '/api/v1/artwork').send({ title: text('X'), image })).body.code).toBe(20000);
    });
    it('are checked in submissions, profiles, news and staff edits, while saved values may stay', async () => {
      const old = 'https://old.example/kept.png';
      const doc = await Submission.create({ title: text('Class'), create: open(), artist: [artist._id], assignments: [{ title: text('Round'), create: open(), artist: [artist._id], artworks: [{ title: text('Old'), owner: artist._id, status: statuses.PENDING._id, image: old }] }] });
      const work = image => as('Artist', 'put', '/api/v1/submission').send({ _id: doc._id, assignmentId: doc.assignments[0]._id, artwork: { _id: doc.assignments[0].artworks[0]._id, image, images: [image] } });
      expect((await work(refused()[0])).status).toBe(400);
      expect((await work(old)).status).toBe(200);
      const news = await New.create({ title: text('News'), images: [] });
      for (const image of refused().filter(value => !value.includes('/Artist/'))) {
        expect([image, (await as('Admin', 'put', '/api/v1/news').send({ _id: news._id, images: [image] })).status]).toEqual([image, 400]);
        expect([image, (await as('Admin', 'post', '/api/v1/artwork').send({ artist: artist._id, title: text('X'), image })).status]).toEqual([image, 400]);
        expect([image, (await as('Admin', 'post', '/api/v1/submission').send({ title: text('X'), assignments: [{ artworks: [{ image }] }] })).status]).toEqual([image, 400]);
        if (!image.includes('someone-else')) expect([image, (await as('Artist', 'put', '/api/v1/user').send({ _id: artist._id, image })).status]).toEqual([image, 400]);
      }
    });
    it('cannot hide another path behind encoded characters', async () => {
      put(`${folders.buyer}/Order/hidden.png`);
      const { resolveStoredPublicFile } = require('../helpers/publicFiles');
      const own = `/${folders.artist}/Artwork`;
      const slip = `User/${folders.buyer.split('/')[2]}/Order/hidden.png`;
      const hidden = [`${own}/%2e%2e/%2e%2e/%2e%2e/${slip}`, `${own}/..%2f..%2f..%2f${slip}`, `${own}/%252e%252e/%252e%252e/%252e%252e/${slip}`,
        `${own}/..%5c..%5c..%5c${slip}`, `/account/%55ser${slip.slice(4)}`, `/account/User/${slip.split('/')[1]}/%4frder/hidden.png`, `/account%2f${slip}`]
        .flatMap(value => [value, HOST + value]);
      const doc = await Submission.create({ title: text('Class'), create: open(), artist: [artist._id], assignments: [{ title: text('Round'), create: open(), artist: [artist._id], artworks: [{ title: text('Old'), owner: artist._id, status: statuses.PENDING._id }] }] });
      const round = doc.assignments[0];
      const saved = [];
      for (const image of hidden) {
        const answers = {
          artwork: await as('Artist', 'post', '/api/v1/artwork').send({ title: text('X'), image }),
          staff: await as('Admin', 'post', '/api/v1/artwork').send({ artist: artist._id, title: text('X'), image }),
          submission: await as('Artist', 'put', '/api/v1/submission').send({ _id: doc._id, assignmentId: round._id, artwork: { _id: round.artworks[0]._id, image, images: [image] } }),
          profile: await as('Artist', 'put', '/api/v1/user').send({ _id: artist._id, image })
        };
        for (const [name, res] of Object.entries(answers)) if (res.status !== 400) saved.push(`${name} ${res.status} ${image}`);
      }
      expect(saved).toEqual([]);
      // Values saved before this rule must not reach a PDF or an email either.
      expect(hidden.filter(value => /%2e|%2f|%5c|%25/i.test(value) && resolveStoredPublicFile(value))).toEqual([]);
      const query = `${own}/x.png?/%2e%2e/%2e%2e/%2e%2e/%2e%2e/${slip}`;
      expect([query, HOST + query, `${HOST}${own}/x.png?/../../../../${slip}`].map(value => resolveStoredPublicFile(value))).toEqual(['', '', '']);
      expect(resolveStoredPublicFile(put(`${folders.artist}/Artwork/รูป 1.png`))).toMatch(/\.png$/);
    });
    it('do not open the work of others to people who edit only news or accounts', async () => {
      const pending = put(`${folders.artist}/Submission/review.png`);
      const news = await New.create({ title: text('News'), images: [] });
      expect((await as('Admin', 'put', '/api/v1/news').send({ _id: news._id, images: [pending] })).status).toBe(400);
      expect((await as('Admin', 'post', '/api/v1/news').send({ title: text('N'), images: [pending] })).status).toBe(400);
      expect((await as('Admin', 'put', '/api/v1/user').send({ _id: String(buyer._id), image: pending })).status).toBe(400);
      expect((await as('Admin', 'post', '/api/v1/user').send({ studentId: `${runId}9`, name: text('New'), image: pending })).status).toBe(400);
      const cover = put('system/new/qa-security-files/cover.png');
      expect((await as('Admin', 'put', '/api/v1/news').send({ _id: news._id, images: [cover] })).status).toBe(200);
    });
    it('get the MFU Drive account only inside the configured folder', async () => {
      const axios = require('axios');
      const { getImageBuffer } = require('../server/Project/Submission/service/image');
      const calls = [];
      jest.spyOn(axios, 'get').mockImplementation(async (url, options) => {
        calls.push([url, Boolean(options.headers.Authorization)]);
        return { status: 200, headers: { 'content-type': 'image/png' }, data: picture };
      });
      const inside = `${process.env.MFU_DRIVE_WEBDAV_URL}/folder/a.png`;
      for (const url of [inside, 'https://mfudrive.mfu.ac.th/s/another/download', 'https://mfudrive.mfu.ac.th/public.php/dav/files/our-share-2/a.png',
        `${process.env.MFU_DRIVE_WEBDAV_URL}/../../../ocs/v1.php`]) await getImageBuffer(url);
      expect(calls.map(call => call[1])).toEqual([true, false, false, false]);
    });
  });

  describe('F-07 PDF files are made without a network', () => {
    let server, hits, base;
    beforeAll(async () => {
      server = http.createServer((req, res) => { hits.push(req.url); res.setHeader('Content-Type', 'image/png'); res.end(picture); });
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
      base = `http://127.0.0.1:${server.address().port}`;
    });
    beforeEach(() => { hits = []; });
    afterAll(async () => {
      const pdf = require('../helpers/pdf.service');
      if (pdf.browser) await pdf.browser.close();
      await new Promise(resolve => server.close(resolve));
    });
    it('ignores a saved picture address that points inside the network', async () => {
      const work = await artwork('APPROVED', `${base}/internal.png`);
      const doc = await order({ artwork: [work._id], status: statuses.RESERVED._id });
      const res = await get(`/api/v1/order/invoice/${doc._id}`).set(signedIn(tokens.Buyer));
      expect(res.status).toBe(200);
      expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
      expect(hits).toEqual([]);
    });
    it('cancels every request the page tries to make', async () => {
      const pdf = require('../helpers/pdf.service');
      const open = pdf.newOfflinePage ? () => pdf.newOfflinePage() : async () => (await pdf.getBrowser()).newPage();
      const page = await open();
      await page.setContent(`<img src="${base}/a.png"><link rel="stylesheet" href="${base}/b.css"><iframe src="${base}/c"></iframe><script>fetch('${base}/d').catch(()=>{})</script>`, { waitUntil: 'load' });
      await new Promise(resolve => setTimeout(resolve, 300));
      await page.close();
      expect(hits).toEqual([]);
    });
    it('embeds real pictures', async () => {
      const pdf = require('../helpers/pdf.service');
      const make = jest.spyOn(pdf, 'generateInvoice').mockResolvedValue(Buffer.from('%PDF-'));
      const work = await artwork('APPROVED', put(`${folders.artist}/Artwork/print.png`));
      const doc = await order({ artwork: [work._id], status: statuses.RESERVED._id });
      await as('Buyer', 'get', `/api/v1/order/invoice/${doc._id}`);
      expect(make.mock.calls[0][0].items[0].image).toMatch(/^data:image\/jpeg;base64,/);
    });
  });

  describe('F-06 email attachments', () => {
    it('cannot be chosen by the caller and never leave the public folder', async () => {
      const work = await artwork('RESERVED', put(`${folders.artist}/Artwork/sold.png`));
      const doc = await order({ artwork: [work._id], image: put(`${folders.buyer}/Order/slip.png`), invoiceFile: 'Real.pdf' });
      put(`${folders.buyer}/Invoice/Real.pdf`, 'invoice');
      await as('Admin', 'put', '/api/v1/order').send({ _id: doc._id, invoiceFile: '../../../../../package.json', image: '/../package.json' });
      expect(await Order.findById(doc._id).lean()).toMatchObject({ invoiceFile: 'Real.pdf', image: doc.image });

      const approve = async values => {
        sendMail.mockClear();
        await Artwork.updateOne({ _id: work._id }, { $set: { 'status.approval': statuses.RESERVED._id } });
        const target = await order({ artwork: [work._id], ...values });
        jest.spyOn(require('../helpers/pdf.service'), 'generateCertificateOfAuthenticity')
          .mockImplementation(async () => { const pdf = await require('pdf-lib').PDFDocument.create(); pdf.addPage(); return pdf.save(); });
        await as('Admin', 'put', '/api/v1/order').send({ _id: target._id, status: statuses.APPROVED._id });
        const mail = sendMail.mock.calls.find(call => call[0] === 'buyer@example.test');
        return (mail[4] || []).map(item => item.filename);
      };
      const good = await approve({ image: doc.image, invoiceFile: 'Real.pdf' });
      expect(good).toEqual(expect.arrayContaining(['Real.pdf', expect.stringMatching(/^Payment_Slip_.*\.png$/)]));
      for (const bad of ['/../package.json', `${HOST}/../../package.json`, '/uploads/../../package.json', '/%2e%2e/package.json', '/assets/../../package.json']) {
        const names = await approve({ image: bad, invoiceFile: '../../../../../package.json' });
        expect([bad, names.filter(name => /package|Payment_Slip|Real/.test(name))]).toEqual([bad, []]);
      }
    });
    it('are not taken from a new order', async () => {
      const work = await artwork('APPROVED', '');
      jest.spyOn(require('../helpers/pdf.service'), 'generateInvoice').mockResolvedValue(Buffer.from('%PDF-'));
      const res = await as('Admin', 'post', '/api/v1/order').send({ user: buyer._id, artwork: [work._id], contact: { name: 'QA', email: 'buyer@example.test' }, image: '/uploads/../../package.json', invoiceFile: '../x' });
      expect(res.body.code).toBe(20000);
      expect(res.body.data.image || null).toBeNull();
      await require('../server/Project/Order/service/order').waitForPostCreateTasks();
      expect(sendMail.mock.calls.flatMap(call => call[4] || [])).toEqual([]);
    });
  });

  describe('F-16 uploads', () => {
    const upload = (buffer, name, type) => as('Artist', 'put', '/api/v1/user/upload').field('_id', String(artist._id)).attach('image', buffer, { filename: name, contentType: type });
    const files = folder => { try { return fs.readdirSync(path.join(PUBLIC, folder)); } catch (error) { return []; } };
    it('refuse a file that only looks like a picture and store nothing', async () => {
      const before = files(`${folders.artist}/Profile`).length;
      for (const [body, name, type] of [['<script>alert(1)</script>', 'a.png', 'image/png'], ['%PDF-1.4', 'a.jpg', 'image/jpeg'],
        ['<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>', 'a.webp', 'image/webp'], [picture.subarray(0, 60), 'a.png', 'image/png']]) {
        expect([name, (await upload(Buffer.from(body), name, type)).status]).toEqual([name, 400]);
      }
      expect(files(`${folders.artist}/Profile`)).toHaveLength(before);
    });
    it('are written again without hidden content', async () => {
      const withNote = await sharp(picture).jpeg().withExif({ IFD0: { Copyright: 'hidden-note' } }).toBuffer();
      const polyglot = Buffer.concat([withNote, Buffer.from('<?php echo 1; ?>')]);
      expect(polyglot.includes('hidden-note')).toBe(true);
      expect((await upload(polyglot, 'photo.jpg', 'image/jpeg')).status).toBe(200);
      const saved = await User.findById(artist._id).lean();
      const stored = fs.readFileSync(path.join(PUBLIC, decodeURIComponent(new URL(saved.image).pathname)));
      expect(stored.includes('hidden-note')).toBe(false);
      expect(stored.includes('<?php')).toBe(false);
      expect((await sharp(stored).metadata())).toMatchObject({ format: 'jpeg', width: 40, height: 30 });
    });
    it('keep animation', async () => {
      const frames = await Promise.all(['#ff0000', '#00ff00', '#0000ff'].map(background => sharp({ create: { width: 20, height: 20, channels: 3, background } }).raw().toBuffer()));
      const strip = sharp(Buffer.concat(frames), { raw: { width: 20, height: 60, channels: 3, pageHeight: 20 } });
      for (const [format, type] of [['gif', 'image/gif'], ['webp', 'image/webp']]) {
        const animated = await strip.clone()[format]({ loop: 0, delay: [100, 100, 100] }).toBuffer();
        expect((await upload(animated, `move.${format}`, type)).status).toBe(200);
        const saved = await User.findById(artist._id).lean();
        expect((await sharp(fs.readFileSync(path.join(PUBLIC, decodeURIComponent(new URL(saved.image).pathname))), { animated: true }).metadata()).pages).toBe(3);
      }
    });
    it('stay in their folder and never use the Host header', async () => {
      const doc = await Submission.create({ title: text('Class'), create: open(), artist: [artist._id], assignments: [{ title: text('Round'), create: open(), artist: [artist._id], artworks: [] }] });
      const res = await as('Artist', 'post', '/api/v1/submission/upload').set('Host', 'evil.example').field('_id', String(doc._id))
        .field('assignmentId', String(doc.assignments[0]._id)).field('assignmentTitle', '..').field('artworkTitle', '..').attach('image', picture, 'a.png');
      expect(res.status).toBe(200);
      expect(JSON.stringify(res.body)).not.toContain('evil.example');
      expect(isLink(res.body.data.url)).toBe(true);
      expect(files(`${folders.artist}/Submission/Class`).filter(name => name.endsWith('.png'))).toEqual([]);
      const saved = await as('Artist', 'put', '/api/v1/submission').send({ _id: doc._id, assignmentId: doc.assignments[0]._id, artwork: { title: text('New'), images: [res.body.data.url] } });
      expect(saved.status).toBe(200);
      expect((await Submission.findById(doc._id).lean()).assignments[0].artworks[0].image).toMatch(new RegExp(`^${HOST}/account/Artist/`));
    });
    it('limit a workbook before and after unpacking', async () => {
      const send = body => as('Admin', 'post', '/api/v1/submission/import-excel').field('dryRun', 'true')
        .attach('workbook', body, { filename: 'a.xlsx', contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      expect((await send(Buffer.alloc(50 * 1024 * 1024 + 1))).status).toBe(413);
      const JSZip = require(require.resolve('jszip', { paths: [path.dirname(require.resolve('exceljs'))] }));
      const bomb = zipOf(5, zlib.deflateRawSync(Buffer.alloc(64 * 1024 * 1024)), 64 * 1024 * 1024);
      expect(bomb.length).toBeLessThan(5 * 1024 * 1024);
      const res = await send(bomb);
      expect([res.status, /300 MB/.test(res.body.message)]).toEqual([413, true]);

      const { assertUnzippedSize } = require('../server/Project/Submission/service/excelImport');
      const small = new JSZip(); small.file('xl/a.xml', Buffer.alloc(1024 * 1024));
      const lying = await small.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      for (let i = 0; i < lying.length - 30; i++) {
        if (lying.readUInt32LE(i) === 0x02014b50) lying.writeUInt32LE(10, i + 24);
        if (lying.readUInt32LE(i) === 0x04034b50) lying.writeUInt32LE(10, i + 22);
      }
      await expect(assertUnzippedSize(lying, 100 * 1024)).rejects.toMatchObject({ statusCode: 413 });
    });
  });
});
