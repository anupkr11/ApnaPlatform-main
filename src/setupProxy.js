// Create React App loads this module only in its development server.
module.exports = function setupProxy(app) {
  if (process.env.REACT_APP_USE_FIREBASE_EMULATORS === 'true' && !process.env.REACT_APP_ZEGO_TOKEN_URL) {
    require('../server/local-video.cjs')(app);
  }
};
