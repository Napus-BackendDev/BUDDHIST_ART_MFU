const logError = require('../../../../helpers/logError');
var SVerification = require('../controller/verification');
const resMsg = require("../service/message");
const { pickFields, objectIdOf } = require('../../../../helpers/requestFields');

const FIELDS = ['title', 'description', 'status', 'group'];

exports.onQuery = async function (request, response, next) {
    try {

        var querys = {};
        const doc = await SVerification.onQuery(querys);

        var resData = await resMsg.onMessage_Response(0,20000)
        resData.data = doc
        response.status(200).json(resData);

    } catch (err) {
        var resData = await resMsg.onMessage_Response(0,40400)
        response.status(404).json(resData);
    }
};
exports.onQuerys = async function (request, response, next) {
    try {

        var querys = {};

        const doc = await SVerification.onQuerys(querys);

        var resData = await resMsg.onMessage_Response(0,20000)
        resData.data = doc
        response.status(200).json(resData);

    } catch (err) {
        logError('[Verification]', err)
        var resData = await resMsg.onMessage_Response(0,40400)
        response.status(404).json(resData);
    }
};
exports.onCreate = async function (request, response, next) {
    try {
        const doc = await SVerification.onCreate(pickFields(request.body, FIELDS));

        var resData = await resMsg.onMessage_Response(0,20000)
        resData.data = doc
        response.status(200).json(resData);

    } catch (err) {
        var resData = await resMsg.onMessage_Response(0,40400)
        response.status(404).json(resData);
    }
};
exports.onUpdate = async function (request, response, next) {
    try {

        const id = objectIdOf(request.body && request.body._id);
        if (!id) return response.status(400).json({ code: '40000', message: 'A valid _id is required.' });
        const doc = await SVerification.onUpdate({ _id: id }, pickFields(request.body, FIELDS));


        var resData = await resMsg.onMessage_Response(0,20000)
        resData.data = doc
        response.status(200).json(resData);

    } catch (err) {
        var resData = await resMsg.onMessage_Response(0,40400)
        response.status(404).json(resData);
    }
};
exports.onDelete = async function (request, response, next) {
    try {

        const id = objectIdOf(request.body && (request.body._id || request.body.id));
        if (!id) return response.status(400).json({ code: '40000', message: 'A valid _id is required.' });
        const doc = await SVerification.onDelete({ _id: id });

        var resData = await resMsg.onMessage_Response(0,20000)
        resData.data = doc
        response.status(200).json(resData);

    } catch (err) {

        var resData = await resMsg.onMessage_Response(0,40400)
        response.status(404).json(resData);
    }

};
