jest.mock('../helpers/google/Mail', () => ({ sendMail: jest.fn().mockResolvedValue({}) }));
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { signedIn } = require('./jestSupport/session');
const { getApp, closeDatabase } = require('./appHelper');
const Artwork = require('../server/Project/Artwork/models/artwork.model');
const Submission = require('../server/Project/Submission/models/submission.model');
const User = require('../server/Project/User/models/user.model');
const Role = require('../server/Project/Settings/models/role.model');
const Status = require('../server/Project/Settings/models/status.model');

const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl3sAAAAASUVORK5CYII=',
  'base64'
);

describe('NotebookLM items 1, 2, 6, 7 backend contracts', () => {
  jest.setTimeout(30000);
  let app, artist, outsider, admin, pending, approved, available, tokens = {};

  const call = (method, role, path) => {
    const client = request(app)[method](path);
    return role ? client.set(signedIn(tokens[role])) : client;
  };

  beforeAll(async () => {
    app = await getApp();
    const roles = await Role.create([
      { title: [{ key: 'en', value: 'Artist' }] },
      { title: [{ key: 'en', value: 'Admin' }] }
    ]);
    [artist, outsider, admin] = await User.create([
      {
        studentId: '6631501001',
        course: 'รุ่นที่ 06',
        role: roles[0]._id,
        name: [{ key: 'en', value: 'Artist Six' }],
        bio: 'Sculptor bio',
        contact: { personalEmail: 'artist6@example.test', studentEmail: '6631501001@lamduan.mfu.ac.th' }
      },
      {
        studentId: '6631501002',
        course: 'รุ่นที่ 06',
        role: roles[0]._id,
        name: [{ key: 'en', value: 'Artist Other' }]
      },
      {
        studentId: 'ADMIN-001',
        role: roles[1]._id,
        name: [{ key: 'en', value: 'Admin Reviewer' }]
      }
    ]);
    [pending, approved, available] = await Status.create([
      { code: 'PENDING', title: [{ key: 'en', value: 'Pending' }] },
      { code: 'APPROVED', title: [{ key: 'en', value: 'Approved' }] },
      { code: 'AVAILABLE', title: [{ key: 'en', value: 'Available' }] }
    ]);
    const cfg = require('../config/config');
    tokens.Artist = jwt.sign({ userId: artist._id, role: 'Artist' }, cfg.jwtSecret);
    tokens.Outsider = jwt.sign({ userId: outsider._id, role: 'Artist' }, cfg.jwtSecret);
    tokens.Admin = jwt.sign({ userId: admin._id, role: 'Admin' }, cfg.jwtSecret);
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    await Promise.all([Artwork.deleteMany({}), Submission.deleteMany({})]);
  });

  it('supports up to 5 images on submission upload and caps at 5', async () => {
    const sub = await Submission.create({
      title: [{ key: 'en', value: 'Installation Round' }],
      courseLevel: '06',
      academicYear: '2569',
      artist: [artist._id],
      create: { startAt: new Date(Date.now() - 86400000), endAt: new Date(Date.now() + 86400000) },
      assignments: [{
        title: [{ key: 'en', value: 'Round 1' }],
        artist: [artist._id],
        create: { startAt: new Date(Date.now() - 86400000), endAt: new Date(Date.now() + 86400000) },
        artworks: []
      }]
    });
    const assignId = String(sub.assignments[0]._id);

    let okReq = call('post', 'Artist', '/api/v1/submission/upload')
      .field('_id', String(sub._id))
      .field('assignmentId', assignId)
      .field('assignmentTitle', 'Round 1')
      .field('artworkTitle', 'Temple Piece');
    for (let i = 1; i <= 5; i++) {
      okReq = okReq.attach('image', PNG_1PX, `angle-${i}.png`);
    }
    const okRes = await okReq.expect(200);
    expect(Array.isArray(okRes.body.data.urls)).toBe(true);
    expect(okRes.body.data.urls).toHaveLength(5);
    expect(okRes.body.data.url).toBe(okRes.body.data.urls[0]);

    let tooManyReq = call('post', 'Artist', '/api/v1/submission/upload')
      .field('_id', String(sub._id))
      .field('assignmentId', assignId);
    for (let i = 1; i <= 6; i++) {
      tooManyReq = tooManyReq.attach('image', PNG_1PX, `extra-${i}.png`);
    }
    await tooManyReq.expect(400);

    const savedRes = await call('put', 'Artist', '/api/v1/submission').send({
      _id: sub._id,
      assignmentId: assignId,
      artwork: {
        title: [{ key: 'en', value: 'Temple Piece' }],
        images: okRes.body.data.urls,
        price: 15000
      }
    }).expect(200);

    const savedArt = savedRes.body.data.assignments[0].artworks[0];
    expect(savedArt.images).toHaveLength(5);
    expect(savedArt.image).toBe(okRes.body.data.urls[0]);
  });

  it('publishes up to 3 curated images on approval and syncs already-approved artwork edits without re-approval', async () => {
    const imgs = [1, 2, 3, 4].map(i => `http://localhost:3000/public/art-${i}.png`);
    const sub = await Submission.create({
      title: [{ key: 'en', value: 'Cohort 06' }],
      courseLevel: '06',
      academicYear: '2569',
      artist: [artist._id],
      create: { startAt: new Date(Date.now() - 86400000), endAt: new Date(Date.now() + 86400000) },
      assignments: [{
        title: [{ key: 'en', value: 'Final Work' }],
        artist: [artist._id],
        create: { startAt: new Date(Date.now() - 86400000), endAt: new Date(Date.now() + 86400000) },
        artworks: [{
          owner: artist._id,
          title: [{ key: 'en', value: 'Initial Title' }],
          price: 5000,
          image: imgs[0],
          images: imgs,
          status: pending._id
        }]
      }]
    });

    const approvedPayload = JSON.parse(JSON.stringify(sub.toObject()));
    approvedPayload.assignments[0].artworks[0].status = approved._id;
    await call('put', 'Admin', '/api/v1/submission').send(approvedPayload).expect(200);

    const published = await Artwork.findOne({ submissionArtworkId: sub.assignments[0].artworks[0]._id }).lean();
    expect(published).not.toBeNull();
    expect(published.images).toEqual(imgs.slice(0, 3));
    expect(published.image).toBe(imgs[0]);
    expect(String(published.status.approval)).toBe(String(approved._id));

    // Admin edits already-approved submission (e.g. removes angle 1 with background flaw, updates title & price)
    const freshSub = await Submission.findById(sub._id).lean();
    const editPayload = JSON.parse(JSON.stringify(freshSub));
    const editedArt = editPayload.assignments[0].artworks[0];
    editedArt.title = [{ key: 'en', value: 'Curated Title' }];
    editedArt.price = 6200;
    editedArt.images = [imgs[1], imgs[2], imgs[3]];
    editedArt.image = imgs[1];
    await call('put', 'Admin', '/api/v1/submission').send(editPayload).expect(200);

    const synced = await Artwork.findById(published._id).lean();
    expect(synced.title[0].value).toBe('Curated Title');
    expect(synced.price).toBe(6200);
    expect(synced.images).toEqual([imgs[1], imgs[2], imgs[3]]);
    expect(synced.image).toBe(imgs[1]);
    expect(String(synced.status.approval)).toBe(String(approved._id));
  });

  it('supports multi-image upload on artwork while preserving existingImages safely', async () => {
    const artwork = await Artwork.create({
      artist: artist._id,
      title: [{ key: 'en', value: 'Direct Art' }],
      image: 'http://localhost:3000/public/old-1.png',
      images: ['http://localhost:3000/public/old-1.png'],
      status: { approval: pending._id, sale: available._id }
    });

    const res = await call('put', 'Admin', '/api/v1/artwork/upload')
      .field('_id', String(artwork._id))
      .field('existingImages', JSON.stringify(['http://localhost:3000/public/old-1.png', 'http://evil.example/fake.png']))
      .attach('image', PNG_1PX, 'view-2.png')
      .attach('image', PNG_1PX, 'view-3.png')
      .expect(200);

    expect(res.body.data.images).toHaveLength(3);
    expect(res.body.data.images[0]).toBe('http://localhost:3000/public/old-1.png');
    expect(res.body.data.images).not.toContain('http://evil.example/fake.png');
    expect(res.body.data.image).toBe('http://localhost:3000/public/old-1.png');

    // Critical #1 fix: zero-file PUT /api/v1/artwork/upload must enforce authorization
    await call('put', 'Outsider', '/api/v1/artwork/upload')
      .send({ _id: String(artwork._id), existingImages: [] })
      .expect(403);

    // High #3 fix: newly uploaded file promoted to #1 via imageOrder stays #1 Cover
    const promoted = await call('put', 'Artist', '/api/v1/artwork/upload')
      .field('_id', String(artwork._id))
      .field('existingImages', JSON.stringify(['http://localhost:3000/public/old-1.png']))
      .field('imageOrder', JSON.stringify(['f:0', 'e:0']))
      .attach('image', PNG_1PX, 'new-cover.png')
      .expect(200);
    expect(promoted.body.data.images).toHaveLength(2);
    expect(promoted.body.data.images[1]).toBe('http://localhost:3000/public/old-1.png');
    expect(promoted.body.data.image).toBe(promoted.body.data.images[0]);
    expect(promoted.body.data.image).not.toBe('http://localhost:3000/public/old-1.png');
  });

  it('supports user coverImage upload, studentId bio short-link lookup, and exposes public coverImage/course safely', async () => {
    const forbidden = await call('put', 'Outsider', '/api/v1/user/upload-cover')
      .field('_id', String(artist._id))
      .attach('image', PNG_1PX, 'cover.png');
    expect(forbidden.status).toBe(403);

    // Wrong field order (file before _id) must still reject Outsider cleanly
    const wrongOrderForbidden = await call('put', 'Outsider', '/api/v1/user/upload-cover')
      .attach('image', PNG_1PX, 'cover.png')
      .field('_id', String(artist._id));
    expect(wrongOrderForbidden.status).toBe(403);

    const wrongProfileForbidden = await call('put', 'Outsider', '/api/v1/user/upload')
      .attach('image', PNG_1PX, 'avatar.png')
      .field('_id', String(artist._id));
    expect(wrongProfileForbidden.status).toBe(403);

    const uploaded = await call('put', 'Artist', '/api/v1/user/upload-cover')
      .field('_id', String(artist._id))
      .attach('image', PNG_1PX, 'cover.png')
      .expect(200);
    expect(uploaded.body.data.coverImage).toBeTruthy();

    const byStudentId = await call('post', null, '/api/v1/user/explorers')
      .send({ _id: '6631501001' })
      .expect(200);
    expect(byStudentId.body.data.coverImage).toBe(uploaded.body.data.coverImage);
    expect(byStudentId.body.data.course).toBe('รุ่นที่ 06');
    expect(byStudentId.body.data.studentId).toBeUndefined();
    expect(byStudentId.body.data.contact).toBeUndefined();
    expect(byStudentId.body.data.password).toBeUndefined();
  });
});
