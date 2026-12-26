const ignoredModules = ['@coreui/icons', 'axios', 'vue-multiselect'].join('|')

module.exports = {
  moduleFileExtensions: [
    'js',
    'jsx',
    'json',
    'vue'
  ],
  testEnvironment: 'jsdom',
  testEnvironmentOptions: { url: 'http://localhost/', customExportConditions: ['node', 'node-addons'] },
  setupFiles: ['<rootDir>/tests/unit/setup.js'],
  transform: {
    '^.+\\.vue$': '@vue/vue3-jest',
    '.+\\.(css|styl|less|sass|scss|png|jpg|ttf|woff|woff2|svg)$': 'jest-transform-stub',
    '^.+\\.m?jsx?$': 'babel-jest'
  },
  transformIgnorePatterns: [`<rootDir>/node_modules/(?!${ignoredModules})`],
  moduleNameMapper: {
    '\\.css$': 'jest-transform-stub',
    '^@/(.*)$': '<rootDir>/src/$1'
  },
  testMatch: ['<rootDir>/tests/unit/**/*.spec.js'],
  // CoreUI Pro template demo specs reference example components that were removed from
  // this project, so they fail to resolve and break the run. Skip them until the real
  // frontend suite (M4) replaces them. (Delete these spec files to drop them for good.)
  testPathIgnorePatterns: [
    '/node_modules/',
    'tests[\\\\/]unit[\\\\/]views[\\\\/](apps|base|buttons|charts|forms|icons|notifications|pages|plugins|tables|theme|users|widgets)[\\\\/]',
    'tests[\\\\/]unit[\\\\/]views[\\\\/]Dashboard\\.spec\\.js',
    'tests[\\\\/]unit[\\\\/]containers[\\\\/](TheContainer|TheFooter|TheHeader|TheHeaderDropdownAccnt|TheSidebar)\\.spec\\.js'
  ],
  verbose: true,
  collectCoverage: true,
  collectCoverageFrom: [
      "src/**/*.{js,vue}",
      "!**/node_modules/**"
  ],
  coverageReporters: ["html", "text-summary"]
}
