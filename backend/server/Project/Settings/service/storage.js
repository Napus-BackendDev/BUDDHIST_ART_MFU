'use strict';

var Storage = require('../controller/storage');
const resMsg = require("../service/message");
const { pickFields, objectIdOf } = require('../../../../helpers/requestFields');

const FIELDS = ['title'];

exports.onQuerys = async function (request, response, next) {
    try {
        // The request body is never used as a database filter (F-11).
        const doc = await Storage.onQuerys({});

        var resData = await resMsg.onMessage_Response(0, 20000);
        resData.data = doc;
        response.status(200).json(resData);

    } catch (err) {
        var resData = await resMsg.onMessage_Response(0, 40400);
        response.status(404).json(resData);
    }
};

exports.onCreate = async function (request, response, next) {
    try {
        const doc = await Storage.onCreate(pickFields(request.body, FIELDS));
        var resData = await resMsg.onMessage_Response(0, 20000);
        resData.data = doc;
        response.status(200).json(resData);

    } catch (err) {
        var resData = await resMsg.onMessage_Response(0, 40400);
        response.status(404).json(resData);
    }
};

exports.onUpdate = async function (request, response, next) {
    try {
        const id = objectIdOf(request.body && request.body._id);
        if (!id) return response.status(400).json({ code: '40000', message: 'A valid _id is required.' });
        const doc = await Storage.onUpdate({ _id: id }, pickFields(request.body, FIELDS));

        var resData = await resMsg.onMessage_Response(0, 20000);
        resData.data = doc;
        response.status(200).json(resData);

    } catch (err) {
        var resData = await resMsg.onMessage_Response(0, 40400);
        response.status(404).json(resData);
    }
};

exports.onDelete = async function (request, response, next) {
    try {
        const id = objectIdOf(request.body && request.body._id);
        if (!id) return response.status(400).json({ code: '40000', message: 'A valid _id is required.' });
        const doc = await Storage.onDelete({ _id: id });

        var resData = await resMsg.onMessage_Response(0, 20000);
        resData.data = doc;
        response.status(200).json(resData);

    } catch (err) {
        var resData = await resMsg.onMessage_Response(0, 40400);
        response.status(404).json(resData);
    }
};
