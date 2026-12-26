// Headers that the browser sends for a signed-in account of the website itself.
exports.signedIn = token => ({ Cookie: `bas_session=${token}`, 'Sec-Fetch-Site': 'same-origin' });
// The token inside the session cookie of a sign-in answer.
exports.sessionToken = response => {
    const line = (response.headers['set-cookie'] || []).find(item => /^(__Host-)?bas_session=/.test(item));
    return line && line.split(';')[0].split('=').slice(1).join('=');
};
