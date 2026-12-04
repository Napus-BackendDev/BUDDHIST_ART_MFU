const express = require('express');
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const sharp = require('sharp');
const mfuDrive = require('../helpers/mfuDrive');
const uploadImage = require('../middleware/uploadMiddleware');
const setupMiddlewares = require('../middleware/middlewares');

describe('JFIF image upload and static serving support', () => {
  const createdFiles = [];
  let jpegBytes;
  let pngBytes;

  beforeAll(async () => {
    jpegBytes = await sharp({ create: { width: 12, height: 12, channels: 3, background: '#8b2635' } }).jpeg().toBuffer();
    pngBytes = await sharp({ create: { width: 12, height: 12, channels: 3, background: '#26547c' } }).png().toBuffer();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    while (createdFiles.length > 0) {
      const target = createdFiles.pop();
      if (target && fs.existsSync(target)) {
        fs.rmSync(target, { force: true });
      }
    }
  });

  function buildUploadApp() {
    const app = express();
    app.post('/upload', uploadImage('news', 'image'), (req, res) => {
      if (req.file && req.file.path) createdFiles.push(req.file.path);
      res.json({
        filename: req.file.filename,
        mimetype: req.file.mimetype,
        mfuDriveUrl: req.file.mfuDriveUrl || null,
      });
    });
    return app;
  }

  test.each([
    ['photo.jfif', 'image/jpeg', '.jfif', 'image/jpeg'],
    ['photo.JFIF', 'image/jfif', '.JFIF', 'image/jpeg'],
    ['photo.jfif', 'image/pjpeg', '.jfif', 'image/jpeg'],
    ['legacy.jpg', 'image/jpeg', '.jpg', 'image/jpeg'],
    ['legacy.png', 'image/png', '.png', 'image/png'],
  ])('accepts %s (%s) and mirrors to MFU Drive as %s', async (filename, mimeType, expectedExt, expectedDriveMime) => {
    jest.spyOn(mfuDrive, 'isEnabled').mockReturnValue(true);
    const uploadSpy = jest.spyOn(mfuDrive, 'uploadLocalFile').mockImplementation(async (relativePath) => ({
      relativePath,
      url: `https://mfudrive.mfu.ac.th/public.php/dav/files/test/${relativePath}`,
    }));

    const payload = expectedExt.toLowerCase() === '.png' ? pngBytes : jpegBytes;
    const app = buildUploadApp();
    const res = await request(app)
      .post('/upload')
      .attach('image', payload, { filename, contentType: mimeType })
      .expect(200);

    expect(res.body.filename.endsWith(expectedExt)).toBe(true);
    expect(uploadSpy).toHaveBeenCalledTimes(1);
    expect(uploadSpy.mock.calls[0][2]).toBe(expectedDriveMime);
  });

  test('rejects invalid non-image files and non-image MIME types', async () => {
    const app = buildUploadApp();
    await request(app)
      .post('/upload')
      .attach('image', Buffer.from('not-an-image'), { filename: 'payload.exe', contentType: 'application/x-msdownload' })
      .expect(400);

    await request(app)
      .post('/upload')
      .attach('image', jpegBytes, { filename: 'spoof.jfif', contentType: 'application/octet-stream' })
      .expect(400);
  });

  test('serves stored .jfif files over /uploads as image/jpeg with nosniff enabled', async () => {
    const prevBlocking = process.env.DISABLE_IP_BLOCKING;
    const prevEnv = process.env.NODE_ENV;
    process.env.DISABLE_IP_BLOCKING = 'true';
    process.env.NODE_ENV = 'test';

    const docDir = path.join(__dirname, '../public/system/doc');
    fs.mkdirSync(docDir, { recursive: true });
    const tempFile = path.join(docDir, `test-jfif-${Date.now()}.jfif`);
    fs.writeFileSync(tempFile, jpegBytes);
    createdFiles.push(tempFile);

    try {
      const app = express();
      setupMiddlewares(app);
      const res = await request(app)
        .get(`/uploads/system/doc/${path.basename(tempFile)}`)
        .expect(200);

      expect(res.headers['content-type']).toMatch(/^image\/jpeg/i);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    } finally {
      process.env.DISABLE_IP_BLOCKING = prevBlocking;
      process.env.NODE_ENV = prevEnv;
    }
  });
});
