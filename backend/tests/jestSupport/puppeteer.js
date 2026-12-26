// puppeteer is published only as an ES module. Node 22 and later can require() it, Jest 29 cannot.
module.exports = global.nodeRequire('puppeteer');
