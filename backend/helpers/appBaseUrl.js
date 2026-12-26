'use strict';

/** Public site address for links in emails: first CLIENT_URL entry, else the production site. */
module.exports = () => (String(process.env.CLIENT_URL || '').split(',')[0].trim() || 'https://buddhistart.mfu.ac.th').replace(/\/+$/, '');
