const logError = require('../../../../helpers/logError');
const crypto = require("crypto");
const mongo = require("mongodb");
const Artwork = require("../controller/artwork");
const ArtworkModel = require("../models/artwork.model");
const ArtworkViewLog = require("../models/artworkViewLog.model");
const User = require("../../User/models/user.model");
const ResMessage = require("../../Settings/service/message");
const { generateArtworkCode } = require('./artworkCode');
const { getEffectiveMode, isAdminUser, requestUserId, constants } = require('./postTermSale');
const access = require('../../../../middleware/artworkAccessMiddleware');
const { assertImages, imagesOf } = require('../../../../helpers/imageSource');
const { mediaPath, shownTo } = require('../../../../helpers/mediaLinks');
const { pickFields } = require('../../../../helpers/requestFields');
const StatusModel = require('../../Settings/models/status.model');
const { STATUS_CODES, queryForCode } = require('../../Settings/statusCodes');

// Codes, view counts and the post-term workflow are written by the server only (H-08).
const UPDATE_FIELDS = ['title', 'description', 'artist', 'technique', 'size', 'price', 'category', 'status', 'remark', 'rejectionReason',
  'image', 'images', 'storage', 'storageDetail', 'academicYear', 'courseLevel'];

const normalizeArtworkImages = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj.images)) {
    const cleaned = [...new Set(obj.images.filter(v => typeof v === 'string' && v.trim()).map(v => v.trim()))].slice(0, 5);
    obj.images = cleaned;
    obj.image = cleaned[0] || obj.image || null;
  } else if (typeof obj.image === 'string' && obj.image.trim() && obj.images === undefined) {
    obj.images = [obj.image.trim()];
  }
  return obj;
};

let viewLogIndexReady = null;
const ensureViewLogIndex = () => {
  if (!viewLogIndexReady) {
    viewLogIndexReady = ArtworkViewLog.init().catch((err) => {
      viewLogIndexReady = null;
      throw err;
    });
  }
  return viewLogIndexReady;
};

// Artists may use only their own uploads; staff may use any picture of the system (F-07).
const checkImages = async (request, data, current) => assertImages(data, {
  known: imagesOf(current),
  shown: shownTo(request),
  owner: access.canEditArtworks(request) ? null : await User.findById(requestUserId(request)).select('studentId').lean()
});
const isNegativePrice = err => Boolean(err && err.errors && err.errors.price && err.errors.price.kind === 'min');
const rejected = (response, err) => (err && (err.status === 400 || isNegativePrice(err))
  ? response.status(400).json({ code: '40000', message: err.message }) : null);

const generateDirectArtworkCode = async (artistId, courseLevel, academicYear) => {
  if (!artistId) return null;
  try {
    const artist = await User.findById(artistId);
    if (!artist) return null;
    return generateArtworkCode({ artist, courseLevel, academicYear });
  } catch (err) {
    logError("Error generating artwork code:", err);
    return null;
  }
};

exports.onQuery = async function (request, response) {
  try {
    let query = await access.readQuery(request);
    query._id = new mongo.ObjectId(request.body._id);

    const doc = await Artwork.onQuery(query);
    if (!doc) return ResMessage.sendResponse(response, 0, 40400);
    return ResMessage.sendResponse(response, 0, 20000, access.visible(request, doc));
  } catch (err) {
    return ResMessage.sendResponse(response, 0, 40400);
  }
};

exports.onUpdateView = async function (request, response) {
  try {
    const artworkId = new mongo.ObjectId(request.params.id);
    const query = { _id: artworkId, ...await access.readQuery(request) };
    const existing = await ArtworkModel.findOne(query).lean();
    if (!existing) return ResMessage.sendResponse(response, 0, 40400);

    await ensureViewLogIndex();
    const forwarded = String(request.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const clientIp = request.ip || request.connection?.remoteAddress || forwarded || 'unknown';
    const ua = String(request.headers['user-agent'] || '');
    const visitorHash = crypto.createHash('sha256').update(`${clientIp}|${ua}`).digest('hex');
    const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());

    let shouldIncrement = false;
    try {
      await ArtworkViewLog.create({ artworkId: existing._id, visitorHash, dayKey });
      shouldIncrement = true;
    } catch (dupErr) {
      if (dupErr && dupErr.code !== 11000) throw dupErr;
    }

    const doc = shouldIncrement
      ? await ArtworkModel.findOneAndUpdate(query, { $inc: { views: 1 } }, { new: true })
          .populate([{ path: 'artist' }, { path: 'status.approval' }, { path: 'status.sale' }, { path: 'category' }, { path: 'storage' }])
          .lean()
      : await Artwork.onQuery(query);

    if (!doc) return ResMessage.sendResponse(response, 0, 40400);
    return ResMessage.sendResponse(response, 0, 20000, access.visible(request, doc));
  } catch (err) {
    return ResMessage.sendResponse(response, 0, 40400);
  }
};

exports.onQuerys = async function (request, response) {
  try {
    let query = await access.readQuery(request);
    const doc = await Artwork.onQuerys(query);
    return ResMessage.sendResponse(response, 0, 20000, doc.map(item => access.visible(request, item)));
  } catch (err) {
    return ResMessage.sendResponse(response, 0, 40400);
  }
};

exports.onCreate = async function (request, response) {
  try {
    const isArray = Array.isArray(request.body);
    const data = isArray ? request.body : { ...request.body };
    for (const item of [].concat(data)) await checkImages(request, item);

    const cleanObject = async (obj) => {
      // Post-term lifecycle is written only by the dedicated decision API.
      // Direct artwork creation must never opt into Submission's one-year rule.
      delete obj.postTermSale;
      delete obj.submissionArtworkId;
      if (obj.status) {
        if (obj.status.approval === "") delete obj.status.approval;
        if (obj.status.sale === "") delete obj.status.sale;
      }
      if (obj.category === "") delete obj.category;
      if (obj.artist === "") delete obj.artist;

      // DEFENSIVE: Ensure remark is saved correctly
      if (obj.remark) {
        if (!Array.isArray(obj.remark) && typeof obj.remark === 'object') {
          obj.remark = [
            { key: 'en', value: obj.remark.en || "" },
            { key: 'th', value: obj.remark.th || "" }
          ];
        } else if (Array.isArray(obj.remark)) {
          obj.remark = obj.remark.filter(item => item && item.key !== undefined);
        }
      } else {
        obj.remark = [
          { key: 'en', value: "" },
          { key: 'th', value: "" }
        ];
      }

      // Generate artworkCode if not already present
      if (!obj.artworkCode && obj.artist) {
        obj.academicYear = String(obj.academicYear || (new Date().getFullYear() + 543));
        obj.courseLevel = String(obj.courseLevel || '00');
        obj.artworkCode = await generateDirectArtworkCode(obj.artist, obj.courseLevel, obj.academicYear);
      }

      return normalizeArtworkImages(obj);
    };

    if (isArray) {
      const staged = [];
      for (const item of data) {
        const cleaned = await cleanObject(item);
        // Server-owned IDs make compensation independent of caller-supplied IDs.
        const doc = new ArtworkModel({ ...cleaned, _id: new mongo.ObjectId() });
        await doc.validate();
        staged.push(doc.toObject());
      }
      const results = [];
      try {
        for (const item of staged) results.push(await Artwork.onCreate(item));
      } catch (error) {
        // This also covers a save that succeeded before its population failed.
        await ArtworkModel.deleteMany({ _id: { $in: staged.map(item => item._id) } });
        throw error;
      }
      return ResMessage.sendResponse(response, 0, 20000, results);
    } else {
      const cleaned = await cleanObject(data);
      const doc = await Artwork.onCreate(cleaned);
      return ResMessage.sendResponse(response, 0, 20000, doc);
    }
  } catch (err) {
    if (rejected(response, err)) return undefined;
    logError('[Artwork]', err);
    return ResMessage.sendResponse(response, 0, 40400);
  }
};

exports.onUpload = async function (request, response) {
  try {
    await access.authorizeUpload(request);
    if (!mongo.ObjectId.isValid(request.body && request.body._id)) {
      return response.status(400).json({ code: '40000', message: 'A valid artwork ID is required.' });
    }
    let query = { ...request.artworkWriteQuery };
    query._id = new mongo.ObjectId(request.body._id);

    const files = [];
    if (request.file) files.push(request.file);
    if (Array.isArray(request.files)) files.push(...request.files);
    const uploadedUrls = files.map(file => Artwork.getImageUrl(request, file.destination, file.filename));

    const hasExistingParam = Object.prototype.hasOwnProperty.call(request.body, 'existingImages');
    if (files.length === 0 && !hasExistingParam) {
      return ResMessage.sendResponse(response, 0, 40400);
    }

    let nextImages;
    if (hasExistingParam || uploadedUrls.length > 1) {
      const current = await ArtworkModel.findOne(query).select('image images').lean();
      if (!current) return ResMessage.sendResponse(response, 0, 40400);
      // The same file may be written with another host, so files of this system are matched by path.
      const fileKey = url => mediaPath(url) || url;
      const allowedExisting = new Map(imagesOf(current).map(url => [fileKey(url), url]));
      let kept = [];
      if (hasExistingParam) {
        let parsed = request.body.existingImages;
        if (typeof parsed === 'string') {
          try { parsed = JSON.parse(parsed); } catch (_) { parsed = []; }
        }
        if (Array.isArray(parsed)) {
          kept = parsed.map(url => (typeof url === 'string' && allowedExisting.get(fileKey(url))) || null);
        }
      }
      let parsedOrder = request.body.imageOrder;
      if (typeof parsedOrder === 'string') {
        try { parsedOrder = JSON.parse(parsedOrder); } catch (_) { parsedOrder = null; }
      }
      if (Array.isArray(parsedOrder) && parsedOrder.length > 0) {
        const ordered = [];
        parsedOrder.forEach(token => {
          if (typeof token !== 'string') return;
          const [kind, rawIdx] = token.split(':');
          const idx = Number(rawIdx);
          if (!Number.isInteger(idx) || idx < 0) return;
          if (kind === 'e' && kept[idx]) ordered.push(kept[idx]);
          else if (kind === 'f' && uploadedUrls[idx]) ordered.push(uploadedUrls[idx]);
        });
        kept.filter(Boolean).forEach(u => ordered.push(u));
        uploadedUrls.forEach(u => ordered.push(u));
        nextImages = [...new Set(ordered)].slice(0, 5);
      } else {
        nextImages = [...new Set([...kept.filter(Boolean), ...uploadedUrls])].slice(0, 5);
      }
    } else {
      nextImages = [uploadedUrls[0]];
    }

    const doc = await Artwork.onUpdate(query, { image: nextImages[0] || null, images: nextImages }, [], "image images");
    return ResMessage.sendResponse(response, 0, 20000, doc);
  } catch (err) {
    if (err && err.status) {
      return response.status(err.status).json({ code: `${err.status}00`, message: err.message });
    }
    logError('[Artwork]', err);
    return ResMessage.sendResponse(response, 0, 40400);
  }
};

exports.onUpdate = async function (request, response) {
  try {
    let query = { ...request.artworkWriteQuery };
    query._id = new mongo.ObjectId(request.body._id);

    if (request.body.previousApprovalId) {
      query['status.approval'] = new mongo.ObjectId(request.body.previousApprovalId);
    }

    const data = pickFields(request.body, UPDATE_FIELDS);

    // During the initial Submission term, artists may edit artwork metadata but
    // cannot turn off the platform's sale right. Admins retain control.
    const currentArtwork = await ArtworkModel.findOne(query).lean();
    if (currentArtwork?.postTermSale?.applicable
      && !isAdminUser(request)
      && String(currentArtwork.artist) === String(requestUserId(request))
      && getEffectiveMode(currentArtwork.postTermSale) === constants.MODES.INITIAL
      && data.status && Object.prototype.hasOwnProperty.call(data.status, 'sale')) {
      data.status.sale = currentArtwork.status?.sale;
    }
    if (currentArtwork) await checkImages(request, data, currentArtwork);

    // Clean up empty strings for ObjectId fields to allow schema defaults/nulls to work
    if (data.status) {
      if (data.status.approval === "") delete data.status.approval;
      if (data.status.sale === "") delete data.status.sale;
    }
    if (data.category === "") delete data.category;
    if (data.artist === "") delete data.artist;

    // DEFENSIVE: Ensure remark is saved correctly as a bilingual array
    if (data.remark) {
      if (!Array.isArray(data.remark) && typeof data.remark === 'object') {
        // Convert standard object {en: '...', th: '...'} to array
        data.remark = [
          { key: 'en', value: data.remark.en || "" },
          { key: 'th', value: data.remark.th || "" }
        ];
      } else if (Array.isArray(data.remark)) {
        // It's already an array, ensure it has valid structure
        data.remark = data.remark.filter(item => item && item.key !== undefined);
      }
    } else if (data.remark !== undefined) {
      data.remark = [
        { key: 'en', value: "" },
        { key: 'th', value: "" }
      ];
    }

    normalizeArtworkImages(data);
    const doc = await Artwork.onUpdate(query, data);

    if (!doc && request.body.previousApprovalId) {
      return ResMessage.sendResponse(response, 0, 40000, null); // Bad Request (Already taken)
    }

    // --- 📧 ส่งอีเมลแจ้งเตือนศิลปินเมื่อผลงานไม่ได้รับการอนุมัติ (Rejected) ---
    if (doc && doc.status && doc.status.approval) {
      try {
        const populatedArtwork = await ArtworkModel.findById(doc._id)
          .populate('status.approval')
          .populate('artist')
          .lean();

        const isRejected = populatedArtwork.status?.approval?.title?.some(t => t.value === 'Rejected' || t.value === 'ไม่นุมัติ');
        if (isRejected) {
          const email = populatedArtwork.artist?.contact?.studentEmail || populatedArtwork.artist?.contact?.personalEmail;
          if (email) {
            const { sendMail } = require("../../../../helpers/google/Mail");
            const { rejectedSubmissionMail } = require("../../Mail");
            
            const artistName = (populatedArtwork.artist?.name && populatedArtwork.artist.name[0]?.value) || "Artist";
            const artworkTitle = (populatedArtwork.title && populatedArtwork.title[0]?.value) || "Your Artwork";
            
            const html = rejectedSubmissionMail({
              artistName,
              submissionTitle: artworkTitle,
              reason: doc.rejectionReason || "Does not meet our current collection requirements."
            });

            await sendMail(email, 'แจ้งสถานะการประเมินผลงานสร้างสรรค์ - พุทธศิลปกรรม มฟล.', '', html);
            console.log(`[Artwork] Rejection email sent successfully to artist.`);
          }
        }
      } catch (emailErr) {
        logError("[Artwork Rejection Email Error]:", emailErr);
      }
    }

    return ResMessage.sendResponse(response, 0, 20000, doc);
  } catch (err) {
    if (rejected(response, err)) return undefined;
    logError('[Artwork]', err);
    return ResMessage.sendResponse(response, 0, 40400);
  }
};

exports.onDelete = async function (request, response) {
  try {
    let query = { ...request.artworkWriteQuery };
    query._id = new mongo.ObjectId(request.body._id);
    // Reserved work belongs to an open order (H-07).
    const reserved = await StatusModel.find(queryForCode(STATUS_CODES.RESERVED)).select('_id').lean();
    const free = { $nin: reserved.map(status => status._id) };
    const doc = await Artwork.onDelete({ $and: [query, { 'status.approval': free }] });
    if (!doc.deletedCount && await ArtworkModel.exists(query)) {
      return response.status(409).json({ code: '40900', message: 'Reserved artwork cannot be deleted. Cancel or reject its order first.' });
    }
    return ResMessage.sendResponse(response, 0, 20000, doc);
  } catch (err) {
    return ResMessage.sendResponse(response, 0, 40400);
  }
};
