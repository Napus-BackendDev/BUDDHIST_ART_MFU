// app.js
const express = require('express');
const initialize = require("../helpers/initialize");
const middlewares = require('../middleware/middlewares');
const swagger = require('../swagger/swagger');
const routes = require('../server/routes/app.routes');
const cors = require('cors');
const mongoose = require('mongoose');
const { corsOptions } = require('./corsAndIP');
const { configureTrustProxy } = require('./rateLimit');

module.exports = function () {
  const app = express();
  configureTrustProxy(app);

  // The API documentation is for developers. It is not served in production (OWASP audit F-15).
  if (process.env.NODE_ENV !== 'production') swagger(app);

  // Use standard CORS middleware immediately
  app.use(cors(corsOptions));

  initialize.init(function (status) {
    if (status) {
      middlewares(app);

      // Load routes
      routes(app);

      app.get('/healthz', (req, res) => {
        // Healthy means that the database answers too.
        if (mongoose.connection.readyState === 1) {
          res.status(200).send('OK');
        } else {
          res.status(503).send('Service Unavailable');
        }
      });
    }
  });

  return app;
};
