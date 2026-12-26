
const logError = require('../../../../helpers/logError');
var infomation_messages = require('../controller/message')
var resMsg = require('./message');
const { redactAccounts } = require('../../../../helpers/accountPrivacy');
const { pickFields, objectIdOf } = require('../../../../helpers/requestFields');

const FIELDS = ['number', 'code', 'message', 'status'];


exports.onQuery = async function (request, response, next) {
    try {

        var querys = {};
        const doc = await infomation_messages.onQuery(querys);

        var resData = await resMsg.onMessage_Response(0, 20000)
        resData.data = doc
        response.status(200).json(resData);

    } catch (err) {
        var resData = await resMsg.onMessage_Response(0, 40400)
        response.status(404).json(resData);
    }
};

exports.onQuerys = async function (request, response, next) {
    try {

        var querys = {};

        const doc = await infomation_messages.onQuerys(querys);

        var resData = await resMsg.onMessage_Response(0, 20000)
        resData.data = doc
        response.status(200).json(resData);

    } catch (err) {
        logError('[Message]', err)
        var resData = await resMsg.onMessage_Response(0, 40400)
        response.status(404).json(resData);
    }
};

exports.onCreate = async function (request, response, next) {
    try {

        const doc = await infomation_messages.onCreate(pickFields(request.body, FIELDS));

        var resData = await resMsg.onMessage_Response(0, 20000)
        resData.data = doc
        response.status(200).json(resData);

    } catch (err) {
        var resData = await resMsg.onMessage_Response(0, 40400)
        response.status(404).json(resData);
    }
};

exports.onUpdate = async function (request, response, next) {
    try {

        const id = objectIdOf(request.body && request.body._id);
        if (!id) return response.status(400).json({ code: '40000', message: 'A valid _id is required.' });
        const doc = await infomation_messages.onUpdate({ _id: id }, pickFields(request.body, FIELDS));


        var resData = await resMsg.onMessage_Response(0, 20000)
        resData.data = doc
        response.status(200).json(resData);

    } catch (err) {
        var resData = await resMsg.onMessage_Response(0, 40400)
        response.status(404).json(resData);
    }
};

exports.onDelete = async function (request, response, next) {
    try {

        const id = objectIdOf(request.body && request.body._id);
        if (!id) return response.status(400).json({ code: '40000', message: 'A valid _id is required.' });
        const doc = await infomation_messages.onDelete({ _id: id });

        var resData = await resMsg.onMessage_Response(0, 20000)
        resData.data = doc
        response.status(200).json(resData);

    } catch (err) {
        var resData = await resMsg.onMessage_Response(0, 40400)
        response.status(404).json(resData);
    }

};



exports.onMessage_Response = async function (number, code, res) {
    try {

        var query = {};
        (number != null) ? query.number = number : query.number = 0;
        (code != null) ? query.code = code : null;

        var doc = await infomation_messages.onQuery(query);
        delete doc._id;
        delete doc.create;
        delete doc.update;
        delete doc.__v;
        delete doc.number;
        delete doc.enable;

        return doc

    } catch (err) {
        return err
    }
};


// ================================
// Helper for unified response
// ================================
exports.sendResponse = async function (response, numbers, code, data = null) {
    const httpCode = Number(String(code).substring(0, 3)); // เอา 3 หลักแรก
    let resData = await resMsg.onMessage_Response(numbers, code);
    if (!resData || typeof resData !== 'object' || resData instanceof Error) {
        resData = {
            number: numbers,
            code,
            message: [{ key: 'en', value: httpCode >= 500 ? 'Server Error' : 'Request failed' }]
        };
    }
    // Account records inside any response are cut down to what this viewer may see (F-05).
    if (data !== null) resData.data = response.req ? redactAccounts(response.req, data) : data;
    return response.status(httpCode).json(resData);
}
