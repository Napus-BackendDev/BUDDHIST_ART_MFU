// Only the tests use Babel. Vite compiles the website.
module.exports = {
  presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
}
