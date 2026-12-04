jest.mock('../server/Project/New/controller/new', () => ({
  onQuery: jest.fn(),
  onCreate: jest.fn(),
  onUpdate: jest.fn(),
  onDelete: jest.fn(),
  onQuerys: jest.fn(),
  getImageUrl: jest.fn((req, dest, filename) => `/uploads/news/${filename}`)
}));

jest.mock('../server/Project/Settings/service/message', () => ({
  sendResponse: jest.fn((res, _status, _code, data) => res.status(200).json({ data }))
}));

const NewController = require('../server/Project/New/controller/new');
const newService = require('../server/Project/New/service/new');

const mockResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

beforeEach(() => {
  jest.clearAllMocks();
});

test('news service exports MAX_NEWS_IMAGES = 12 and new.routes wires uploadImage(..., 12)', () => {
  expect(newService.MAX_NEWS_IMAGES).toBe(12);
  const fs = require('fs');
  const path = require('path');
  const routesSrc = fs.readFileSync(path.join(__dirname, '../server/Project/New/new.routes.js'), 'utf8');
  expect(routesSrc).toContain('uploadImage("news", "images", true, 12)');
});

test('allows uploading up to 12 images total including cover', async () => {
  const newsId = '507f1f77bcf86cd799439011';
  const existing = ['existing-1.jpg', 'existing-2.jpg'];
  const files = Array.from({ length: 10 }, (_, idx) => ({ destination: '/tmp', filename: `new-${idx + 1}.jpg` }));
  const expectedFinal = ['/uploads/news/new-1.jpg', ...existing, ...files.slice(1).map(f => `/uploads/news/${f.filename}`)];

  NewController.onQuery.mockResolvedValue({ _id: newsId, images: existing });
  NewController.onUpdate.mockResolvedValue({ _id: newsId, images: expectedFinal });

  const req = { body: { _id: newsId, newCoverIndex: '0' }, files };
  const res = mockResponse();
  await newService.onUpload(req, res);

  expect(res.status).toHaveBeenCalledWith(200);
  expect(NewController.onUpdate).toHaveBeenCalledWith(
    expect.any(Object),
    { $set: { images: expectedFinal } },
    [],
    'images'
  );
  expect(expectedFinal).toHaveLength(12);
});

test('rejects news image upload when total exceeds 12 images including cover', async () => {
  const newsId = '507f1f77bcf86cd799439011';
  const existing = Array.from({ length: 5 }, (_, idx) => `existing-${idx + 1}.jpg`);
  const files = Array.from({ length: 8 }, (_, idx) => ({ destination: '/tmp', filename: `extra-${idx + 1}.jpg` }));

  NewController.onQuery.mockResolvedValue({ _id: newsId, images: existing });

  const req = { body: { _id: newsId }, files };
  const res = mockResponse();
  await newService.onUpload(req, res);

  expect(res.status).toHaveBeenCalledWith(400);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
    code: '40000',
    message: expect.stringContaining('12')
  }));
  expect(NewController.onUpdate).not.toHaveBeenCalled();
});

test('rejects onUpdate payload with more than 12 images', async () => {
  const req = {
    body: {
      _id: '507f1f77bcf86cd799439011',
      images: Array.from({ length: 13 }, (_, idx) => `img-${idx + 1}.jpg`)
    }
  };
  const res = mockResponse();
  await newService.onUpdate(req, res);

  expect(res.status).toHaveBeenCalledWith(400);
  expect(NewController.onUpdate).not.toHaveBeenCalled();
});
