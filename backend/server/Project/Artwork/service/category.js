const logError = require('../../../../helpers/logError');
const mongo = require("mongodb");
const Category = require("../controller/category");
const ResMessage = require("../../Settings/service/message");
const { pickFields } = require('../../../../helpers/requestFields');

const FIELDS = ['title', 'description', 'code'];

exports.onQuery = async function (request, response) {
  try {
    let query = {};
    query._id = new mongo.ObjectId(request.body._id);
    
    const doc = await Category.onQuery(query);
    return ResMessage.sendResponse(response, 0, 20000, doc);
  } catch (err) {
    return ResMessage.sendResponse(response, 0, 40400);
  }
};

exports.onQuerys = async function (request, response) {
  try {
    let query = {};
    const doc = await Category.onQuerys(query);
    return ResMessage.sendResponse(response, 0, 20000, doc);
  } catch (err) {
    return ResMessage.sendResponse(response, 0, 40400);
  }
};

exports.onCreate = async function (request, response) {
  try {
    const doc = await Category.onCreate(pickFields(request.body, FIELDS));
    return ResMessage.sendResponse(response, 0, 20000, doc);
  } catch (err) {
    logError('[Category]', err);
    return ResMessage.sendResponse(response, 0, 40400);
  }
};

exports.onUpdate = async function (request, response) {
  try {
    let query = {};
    query._id = new mongo.ObjectId(request.body._id);

    const doc = await Category.onUpdate(query, pickFields(request.body, FIELDS));
    return ResMessage.sendResponse(response, 0, 20000, doc);
  } catch (err) {
    logError('[Category]', err);
    return ResMessage.sendResponse(response, 0, 40400);
  }
};

exports.onDelete = async function (request, response) {
  try {
    let query = {};
    query._id = new mongo.ObjectId(request.body._id);
    const doc = await Category.onDelete(query);
    return ResMessage.sendResponse(response, 0, 20000, doc);
  } catch (err) {
    return ResMessage.sendResponse(response, 0, 40400);
  }
};
