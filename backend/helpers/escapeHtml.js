'use strict';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Text from people, made safe to place in the HTML of an email or PDF (OWASP audit F-14). */
module.exports = value => String(value ?? '').replace(/[&<>"']/g, mark => ENTITIES[mark]);
