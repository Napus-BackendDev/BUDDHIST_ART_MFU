const logError = require('../../../../helpers/logError');
const mongo = require('mongodb');
const New = require('../controller/new');
const ResMessage = require("../../Settings/service/message");

const { assertImages, imagesOf } = require('../../../../helpers/imageSource');
const { shownTo } = require('../../../../helpers/mediaLinks');

const { pickFields } = require('../../../../helpers/requestFields');

const MAX_NEWS_IMAGES = 12;
const FIELDS = ['title', 'description', 'images'];

exports.MAX_NEWS_IMAGES = MAX_NEWS_IMAGES;

exports.onQuery = async function (request, response) {
    try {
        let query = {};
        query._id = new mongo.ObjectId(request.body._id);
        const doc = await New.onQuery(query);
        return ResMessage.sendResponse(response, 0, 20000, doc);
    } catch (err) {
        return ResMessage.sendResponse(response, 0, 40400);
    }
};

exports.onQuerys = async function (request, response) {
    try {
        let query = {};
        const doc = await New.onQuerys(query);
        return ResMessage.sendResponse(response, 0, 20000, doc);
    } catch (err) {
        return ResMessage.sendResponse(response, 0, 40400);
    }
};

exports.onCreate = async function (request, response) {
    try {
        if (Array.isArray(request.body && request.body.images) && request.body.images.length > MAX_NEWS_IMAGES) {
            return response.status(400).json({ code: '40000', message: `Maximum ${MAX_NEWS_IMAGES} images allowed per news article (including cover).` });
        }
        assertImages(request.body, { shown: shownTo(request), owner: {} });
        const doc = await New.onCreate(pickFields(request.body, FIELDS));
        return ResMessage.sendResponse(response, 0, 20000, doc);
    } catch (err) {
        if (err.status === 400) return response.status(400).json({ code: '40000', message: err.message });
        return ResMessage.sendResponse(response, 0, 40400);
    }
};

exports.onUpload = async function (request, response) {
    try {
        let query = {};
        query._id = new mongo.ObjectId(request.body._id);
        let imagePaths = [];
        if (request.files && request.files.length > 0) {
            imagePaths = request.files.map(file => New.getImageUrl(request, file.destination, file.filename));
        } else if (request.file) {
            imagePaths = [New.getImageUrl(request, request.file.destination, request.file.filename)];
        }

        const existingDoc = await New.onQuery(query);
        if (!existingDoc) {
            return ResMessage.sendResponse(response, 0, 40400);
        }
        const existingImages = Array.isArray(existingDoc.images) ? existingDoc.images : [];
        if (existingImages.length + imagePaths.length > MAX_NEWS_IMAGES) {
            return response.status(400).json({
                code: '40000',
                message: `Maximum ${MAX_NEWS_IMAGES} images allowed per news article (including cover).`
            });
        }

        const newCoverIndexStr = request.body.newCoverIndex;
        if (newCoverIndexStr !== undefined && newCoverIndexStr !== null && newCoverIndexStr !== '') {
            const newCoverIndex = parseInt(newCoverIndexStr, 10);
            if (newCoverIndex >= 0 && newCoverIndex < imagePaths.length) {
                // Move the cover image to the front of imagePaths
                const coverImage = imagePaths[newCoverIndex];
                imagePaths.splice(newCoverIndex, 1);
                
                // Combine them with the cover at the absolute front
                const finalImages = [coverImage, ...existingImages, ...imagePaths];
                
                // Update document with the complete new list
                const updatedDoc = await New.onUpdate(query, { $set: { images: finalImages } }, [], "images");
                return ResMessage.sendResponse(response, 0, 20000, updatedDoc);
            }
        }

        const doc = await New.onUpdate(query, { $push: { images: { $each: imagePaths } } }, [], "images");
        return ResMessage.sendResponse(response, 0, 20000, doc);
    } catch (err) {
        logError("Upload Error Details:", err);
        return ResMessage.sendResponse(response, 0, 40400);
    }
};

exports.onUpdate = async function (request, response) {
    try {
        if (Array.isArray(request.body && request.body.images) && request.body.images.length > MAX_NEWS_IMAGES) {
            return response.status(400).json({ code: '40000', message: `Maximum ${MAX_NEWS_IMAGES} images allowed per news article (including cover).` });
        }
        let query = {}
        query._id = new mongo.ObjectId(request.body._id);

        assertImages(request.body, { known: imagesOf(await New.onQuery(query)), shown: shownTo(request), owner: {} });
        const doc = await New.onUpdate(query, pickFields(request.body, FIELDS));
        return ResMessage.sendResponse(response, 0, 20000, doc);
    } catch (err) {
        if (err.status === 400) return response.status(400).json({ code: '40000', message: err.message });
        logError('[New]', err);
        return ResMessage.sendResponse(response, 0, 40400);
    }
};

exports.onDelete = async function (request, response) {
    try {
        let query = {};
        query._id = new mongo.ObjectId(request.body._id);
        const doc = await New.onDelete(query);
        return ResMessage.sendResponse(response, 0, 20000, doc);
    } catch (err) {
        return ResMessage.sendResponse(response, 0, 40400);
    }
};

exports.onUpdateView = async function (request, response) {
    try {
        let query = {};
        query._id = new mongo.ObjectId(request.params.id);
        const doc = await New.onUpdate(query, { $inc: { views: 1 } });
        return ResMessage.sendResponse(response, 0, 20000, doc);
    } catch (err) {
        return ResMessage.sendResponse(response, 0, 40400);
    }
};
