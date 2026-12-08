// Development only (CRA loads this in `npm start`, never in the build).
// The API's CORS allows only the deployed frontend's origin, so on
// localhost the browser would block every response. With
// REACT_APP_BASE_URL=/api/v2 in .env.development.local, requests go to the
// dev server, which forwards them here: same origin for the browser.
const { createProxyMiddleware } = require("http-proxy-middleware");

const API_ORIGIN = process.env.API_PROXY_TARGET || "https://solid-api.talentfactory.africa";

module.exports = function setupProxy(app) {
  app.use(
    "/api",
    createProxyMiddleware({
      target: API_ORIGIN,
      changeOrigin: true,
      secure: true,
      onProxyReq: (proxyReq) => {
        // Server to server: no browser origin to check.
        proxyReq.removeHeader("origin");
      },
    })
  );
};
