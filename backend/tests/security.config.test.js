// OWASP audit 2026-12, group 5: packages, containers, proxy, CORS and the rate limiter (F-09, F-15, F-17, H-09, H-10, H-11).
const fs = require('fs');
const path = require('path');
const { builtinModules } = require('module');
const { execFileSync, spawnSync } = require('child_process');
const express = require('express');
const request = require('supertest');

const root = path.join(__dirname, '../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
const json = file => JSON.parse(read(file));
const sources = (folder, found = []) => {
    for (const entry of fs.readdirSync(path.join(root, folder), { withFileTypes: true })) {
        const name = `${folder}/${entry.name}`;
        if (entry.isDirectory()) { if (entry.name !== 'node_modules') sources(name, found); }
        else if (/\.(js|vue)$/.test(name)) found.push(name);
    }
    return found;
};
const KEYS = ['NODE_ENV', 'CLIENT_URL', 'DISABLE_IP_BLOCKING', 'RATE_LIMIT_READ_MAX', 'TRUSTED_PROXIES', 'API_ALLOWED_IPS'];
const saved = Object.fromEntries(KEYS.map(key => [key, process.env[key]]));
beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
    jest.restoreAllMocks();
    for (const key of KEYS) if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key];
});
const env = values => Object.assign(process.env, values);

/** The real server setup with a stand-in for the database connection. */
const serverApp = (database = { readyState: 1 }) => {
    let app;
    jest.isolateModules(() => {
        jest.doMock('mongoose', () => ({ connection: database }));
        jest.doMock('../helpers/initialize', () => ({ init: ready => ready(true) }));
        jest.doMock('../server/routes/app.routes', () => server => server.get('/api/v1/ping', (req, res) => res.json({ ok: true })));
        app = require('../config/express')();
        jest.dontMock('mongoose');
        jest.dontMock('../helpers/initialize');
        jest.dontMock('../server/routes/app.routes');
    });
    return app;
};

describe('F-09 packages', () => {
    const manifest = json('backend/package.json');
    const runtime = ['server.js', ...['server', 'helpers', 'middleware', 'config', 'swagger', 'scripts'].map(name => name)]
        .flatMap(name => (name.endsWith('.js') ? [`backend/${name}`] : sources(`backend/${name}`)));

    test('every module the server loads is a production dependency', () => {
        const used = new Set();
        for (const file of runtime) {
            for (const [, name] of read(file).matchAll(/require\(\s*['"]([^'"./][^'"]*)['"]/g)) {
                used.add(name.startsWith('@') ? name.split('/').slice(0, 2).join('/') : name.split('/')[0]);
            }
        }
        const missing = [...used].filter(name => !builtinModules.includes(name.replace(/^node:/, '')) && !manifest.dependencies[name]);
        expect(missing).toEqual([]);
        expect(used.size).toBeGreaterThan(15);
        // Nothing is installed in production without being used.
        expect(Object.keys(manifest.dependencies).filter(name => !used.has(name))).toEqual([]);
    });

    test.each(['backend', 'frontend'])('%s has one lockfile that matches package.json', side => {
        const lock = json(`${side}/package-lock.json`).packages[''];
        const wanted = json(`${side}/package.json`);
        expect(lock.dependencies).toEqual(wanted.dependencies);
        expect(lock.devDependencies).toEqual(wanted.devDependencies);
        expect(fs.existsSync(path.join(root, side, 'pnpm-lock.yaml'))).toBe(false);
    });

    test('the packages the audit named are on supported versions', () => {
        const major = name => Number(json('backend/package-lock.json').packages[`node_modules/${name}`].version.split('.')[0]);
        expect(major('multer')).toBeGreaterThanOrEqual(2);
        expect(major('jsonwebtoken')).toBeGreaterThanOrEqual(9);
        expect(major('nodemailer')).toBeGreaterThanOrEqual(7);
        expect(major('puppeteer')).toBeGreaterThanOrEqual(24);
        expect(major('mongoose')).toBeGreaterThanOrEqual(6);
    });

    test('the website reads Excel files with the repaired SheetJS from this repository', () => {
        expect(json('frontend/package.json').dependencies.xlsx).toBe('file:vendor/xlsx-0.20.3.tgz');
        const locked = json('frontend/package-lock.json').packages['node_modules/xlsx'];
        expect(locked.version).toBe('0.20.3');
        const hash = require('crypto').createHash('sha512').update(fs.readFileSync(path.join(root, 'frontend/vendor/xlsx-0.20.3.tgz'))).digest('base64');
        expect(locked.integrity).toBe(`sha512-${hash}`);
    });
});

describe('F-15 CORS', () => {
    const call = origin => request(serverApp()).get('/api/v1/ping').set('Origin', origin);

    test('production accepts only the addresses in CLIENT_URL', async () => {
        env({ NODE_ENV: 'production', CLIENT_URL: 'https://bas.beta.mfu.ac.th, https://second.example.test/' });
        for (const origin of ['https://bas.beta.mfu.ac.th', 'https://second.example.test']) {
            const allowed = await call(origin);
            expect(allowed.status).toBe(200);
            expect(allowed.headers['access-control-allow-origin']).toBe(origin);
        }
        for (const origin of ['https://attacker.vercel.app', 'http://localhost:8080', 'https://localhost.evil.test', 'https://example.com',
            'https://bas.beta.mfu.ac.th.evil.test', 'http://bas.beta.mfu.ac.th', 'null']) {
            const refused = await call(origin);
            expect([origin, refused.status]).toEqual([origin, 403]);
            expect(refused.headers['access-control-allow-origin']).toBeUndefined();
        }
        expect((await request(serverApp()).get('/api/v1/ping')).status).toBe(200);
    });

    test('development also accepts local addresses, but not names that only contain them', async () => {
        env({ NODE_ENV: 'development', CLIENT_URL: '' });
        expect((await call('http://localhost:8080')).status).toBe(200);
        expect((await call('http://127.0.0.1:9000')).status).toBe(200);
        expect((await call('https://localhost.evil.test')).status).toBe(403);
    });
});

describe('F-15 API documentation', () => {
    test('is not served in production', async () => {
        env({ NODE_ENV: 'production' });
        expect((await request(serverApp()).get('/api-docs/')).status).toBe(404);
        env({ NODE_ENV: 'development' });
        expect((await request(serverApp()).get('/api-docs/')).status).toBe(200);
    });
});

describe('F-17 rate limiter', () => {
    test('runs when DISABLE_IP_BLOCKING is true and in development', async () => {
        for (const NODE_ENV of ['production', 'development']) {
            env({ NODE_ENV, DISABLE_IP_BLOCKING: 'true', RATE_LIMIT_READ_MAX: '2' });
            const app = serverApp();
            const statuses = [];
            for (let i = 0; i < 3; i++) statuses.push((await request(app).get('/api/v1/ping')).status);
            expect(statuses).toEqual([200, 200, 429]);
        }
    });

    test('production without TRUSTED_PROXIES warns when it starts', () => {
        const { configureTrustProxy } = require('../config/rateLimit');
        const warned = values => {
            console.warn.mockClear();
            configureTrustProxy(express(), values);
            return console.warn.mock.calls.flat().join(' ');
        };
        expect(warned({ NODE_ENV: 'production', TRUSTED_PROXIES: '' })).toMatch(/TRUSTED_PROXIES is empty/);
        expect(warned({ NODE_ENV: 'production', TRUSTED_PROXIES: '172.18.0.0/16' })).toBe('');
        expect(warned({ NODE_ENV: 'development' })).toBe('');
        expect(read('backend/.env.example')).toMatch(/REQUIRED in production/);
    });
});

describe('H-09 server answers', () => {
    test('carry the security headers', async () => {
        const { headers } = await request(serverApp()).get('/api/v1/ping');
        expect(headers['x-frame-options']).toBe('DENY');
        expect(headers['content-security-policy']).toContain("default-src 'none'");
        expect(headers['x-content-type-options']).toBe('nosniff');
        expect(headers['x-powered-by']).toBeUndefined();
    });

    test('hidden files are refused', async () => {
        const app = serverApp();
        const file = path.join(__dirname, '../public/.security-config-test');
        fs.writeFileSync(file, 'hidden');
        try {
            for (const url of ['/.security-config-test', '/uploads/.security-config-test']) expect((await request(app).get(url)).status).toBeGreaterThanOrEqual(400);
            const { text } = await request(app).get('/.security-config-test');
            expect(text).not.toContain('hidden');
        } finally { fs.unlinkSync(file); }
        expect(read('backend/middleware/middlewares.js')).toMatch(/dotfiles: 'deny'/);
    });

    test('/healthz says whether the database answers', async () => {
        const database = { readyState: 0 };
        const app = serverApp(database);
        expect((await request(app).get('/healthz')).status).toBe(503);
        database.readyState = 1;
        expect((await request(app).get('/healthz')).status).toBe(200);
    });
});

describe('F-15 containers and nginx', () => {
    const lastUser = file => (read(file).match(/^USER\s+(\S+)/gm) || []).pop();

    test.each([['backend/Dockerfile', 'node'], ['backend/Dockerfile.render', 'node'], ['frontend/Dockerfile', 'nginx']])('%s does not run as root and installs from the lockfile', (file, user) => {
        expect(lastUser(file)).toBe(`USER ${user}`);
        expect(read(file)).toMatch(/npm ci/);
        expect(read(file)).not.toMatch(/npm install/);
        if (file.startsWith('backend')) expect(read(file)).toMatch(/npm ci --omit=dev/);
    });

    test('environment files stay out of the images', () => {
        expect(read('frontend/.dockerignore').split('\n')).toEqual(expect.arrayContaining(['.env*', '!.env.production']));
        const backend = read('backend/.dockerignore').split('\n');
        expect(backend).toEqual(expect.arrayContaining(['.env', '.env.*']));
        expect(backend.some(line => line.startsWith('!'))).toBe(false);
    });

    test('nginx sends the security headers with every page and file, and hides its version', () => {
        const config = read('frontend/nginx.conf');
        const headers = read('frontend/security-headers.conf');
        expect(config).toMatch(/server_tokens off;/);
        expect(config).toMatch(/client_max_body_size 60m;/);
        for (const name of ['Content-Security-Policy', 'X-Frame-Options', 'X-Content-Type-Options', 'Referrer-Policy']) expect(headers).toContain(`add_header ${name} `);
        const scripts = headers.match(/script-src ([^;]+)/)[1];
        expect(scripts).not.toMatch(/unsafe|\*/);
        // add_header inside a location drops the inherited ones, so the location must include them again.
        const pictures = config.match(/location ~\* [^{]+\{([^}]*)\}/)[1];
        expect(pictures).toContain('include /etc/nginx/security-headers.conf;');
        // Without "^~" the picture rule answers /api/v1/media/....png with 404 and no picture loads (F-08).
        expect(config).toMatch(/location \^~ \/api\/ \{/);
    });

    test.each(['frontend/nginx.conf', 'deploy/nginx/bas.beta.mfu.ac.th.conf.example'])('%s keeps signed links out of the access log (F-08)', file => {
        const config = read(file);
        // $uri is the address after nginx has merged repeated slashes.
        expect(config).toMatch(/^map \$uri \$log_request \{\n\s+default 1;\n\s+~\*\^\/api\/v1\/media\/ 0;\n\}/m);
        const logs = config.match(/^\s*access_log [^;]+;/gm);
        const servers = config.match(/^server \{/gm);
        expect(logs.length).toBe(servers.length);
        for (const log of logs) expect(log).toMatch(/ if=\$log_request;$/);
    });

    test.each(['frontend/nginx.conf', 'deploy/nginx/bas.beta.mfu.ac.th.conf.example'])('%s removes signed links from misspelled addresses, referrers and errors (F-08)', file => {
        const config = read(file);
        const servers = config.match(/^server \{/gm);
        // $request, $http_referer and $request_uri hold what the visitor sent, so the format may not use them.
        const format = config.match(/^log_format without_links ([^;]+);/m)[1];
        expect(format).toMatch(/\$logged_address/);
        expect(format).toMatch(/\$logged_referer/);
        expect(format).toMatch(/\$upstream_status/);
        expect(format).not.toMatch(/\$(request|request_uri|uri|args|query_string|http_referer)\b(?!_)/);
        expect((config.match(/^\s*access_log \S+ without_links if=\$log_request;/gm) || []).length).toBe(servers.length);
        for (const [source, name] of [['$request_uri', '$logged_address'], ['$http_referer', '$logged_referer']]) {
            const body = config.split(`map ${source} ${name} {\n`)[1].split('\n}')[0];
            const rule = new RegExp(body.match(/"~([^"]+)"/)[1]);
            const signature = 'signed-Part_'.padEnd(43, 'x');
            for (const address of [`/api/v1/%6dedia/p1.v/${signature}/x.png`, `/medai%2f${signature}%2fx`, `/?next=/api/v1/media/p1.v/${signature.replace('s', '%73')}/x.png`]) {
                const found = rule.exec(address);
                expect(found).toBeTruthy();
                expect(Object.values(found.groups)[0]).not.toContain('signed-Part');
            }
            expect(rule.test('/admin/submissions/65f0c0ffee65f0c0ffee65f0/assignment/65f0c0ffee65f0c0ffee65f1?tab=1')).toBe(false);
        }
        // The error log quotes the request and its referrer, and nginx cannot change that format.
        expect((config.match(/^\s*error_log \/dev\/null crit;/gm) || []).length).toBe(servers.length);
    });

    test('the example for the outer nginx has HTTPS headers and the same upload limit', () => {
        const example = read('deploy/nginx/bas.beta.mfu.ac.th.conf.example');
        expect(example).toMatch(/Strict-Transport-Security/);
        expect(example).toMatch(/server_tokens off;/);
        expect(example).toMatch(/client_max_body_size 60m;/);
    });

    test('new files are not hidden by .gitignore', () => {
        const ignored = file => { try { execFileSync('git', ['check-ignore', '-q', '--no-index', file], { cwd: root }); return true; } catch (error) { if (error.status === 1) return false; throw error; } };
        for (const file of ['deploy/nginx/bas.beta.mfu.ac.th.conf.example', 'docs/security/owasp-remediation-2026-12.md', 'backend/package-lock.json', 'frontend/package-lock.json']) {
            expect([file, ignored(file)]).toEqual([file, false]);
        }
        expect(ignored('backend/.env.production')).toBe(true);
        expect(ignored('docs/anything-else.md')).toBe(true);
    });
});

describe('H-10 dead code and scripts', () => {
    test('removed code stays removed', () => {
        const all = sources('backend/server').concat(sources('backend/helpers'), sources('backend/middleware')).map(read).join('\n');
        for (const name of ['createCipher', 'createDecipher', 'onDistance', 'sass-middleware']) expect(all).not.toContain(name);
        for (const file of ['backend/helpers/utils.js', 'backend/helpers/redis.js', 'frontend/src/projects/components/dialog/TwoFA.vue', 'frontend/src/projects/views/dashboards/index.vue']) {
            expect([file, fs.existsSync(path.join(root, file))]).toEqual([file, false]);
        }
    });

    test('scripts that delete data refuse to run in production', () => {
        for (const script of ['seedCategories.js', 'seedSettings.js']) {
            // The address does not exist, so nothing can be deleted even if the check were missing.
            const run = spawnSync(process.execPath, [path.join(root, 'backend/scripts', script)], {
                cwd: path.join(root, 'backend'), encoding: 'utf8', timeout: 25000,
                env: { ...process.env, NODE_ENV: 'production', MONGODB: 'mongodb://127.0.0.1:1/none?serverSelectionTimeoutMS=500' }
            });
            expect(`${run.stdout}${run.stderr}`).toMatch(/Refusing to run/);
        }
    });

    test('backups are readable only by their owner', () => {
        const script = read('backend/scripts/migrateLocalToProduction.js');
        expect(script).toMatch(/mode: 0o700/);
        expect(script).toMatch(/open\(filePath, 'w', 0o600\)/);
        expect(script).toMatch(/mode: 0o600/);
    });

    test('CI runs the tests and the package audit', () => {
        const ci = read('.gitlab-ci.yml');
        expect(ci).toMatch(/npx jest/);
        expect(ci).toMatch(/npm run test:unit/);
        expect(ci).toMatch(/npm audit --omit=dev --audit-level=high/);
    });
});

describe('H-09, H-10, H-11 website', () => {
    const website = sources('frontend/src');

    test('writes no visitor data to the browser console and loads no pictures from a placeholder service', () => {
        const withoutComments = text => text.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
        const talking = website.filter(file => /console\.(log|debug|info|table)\(/.test(withoutComments(read(file))));
        expect(talking).toEqual([]);
        expect(website.filter(file => read(file).includes('via.placeholder.com'))).toEqual([]);
        expect(website.filter(file => read(file).includes('Hello from Vue.js'))).toEqual([]);
    });

    test('is built without the template compiler, so the page needs no eval, and has no inline script', () => {
        const config = read('frontend/vite.config.mjs');
        expect(config).not.toMatch(/allowedHosts: true|vue\.esm|vue\.cjs|unsafe-eval/);
        const page = read('frontend/index.html');
        expect([...page.matchAll(/<script(?![^>]*\bsrc=)[^>]*>/g)]).toEqual([]);
    });

    test('exceptions of the package audit have a reason and an end date', () => {
        for (const item of json('frontend/scripts/audit-exceptions.json')) {
            expect(item.reason.length).toBeGreaterThan(40);
            expect(item.until).toMatch(/^20\d\d-\d\d-\d\d$/);
        }
    });
});
