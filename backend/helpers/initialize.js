'use strict';

const mongoose = require('mongoose');
const cfg = require('../config/config');
const resMsg = require('../config/message');
const logError = require('./logError');

exports.init = function (onReady) {
    // The connection can report an error and open later. The routes are added once.
    let started = false;
    const callback = status => {
        if (started) return;
        started = true;
        onReady(status);
    };
    // The error listener below reports a failed connection.
    mongoose.connect(cfg.mongoURI).catch(() => undefined);
    
    const db = mongoose.connection;
    
    db.on('error', (err) => {
        logError('[MongoDB] connection error', err);
        return callback(true);
    });

    db.once('open', () => {
        // we're connected!
        global.mongodb = db;
        console.log(`----- Connect To Mongodb Status[${JSON.stringify(resMsg.getMsg(20000))}] -----`);
        return callback(true);
    });

    db.on('connected', () => {
        console.info("MongoDB connection is established.");
    });
};
