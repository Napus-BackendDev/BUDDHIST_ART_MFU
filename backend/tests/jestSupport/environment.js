// The usual Node environment, plus Node's own require() for packages that exist only as ES modules.
const { TestEnvironment } = require('jest-environment-node');

module.exports = class extends TestEnvironment {
    async setup() {
        await super.setup();
        this.global.nodeRequire = name => require(name);
    }
};
