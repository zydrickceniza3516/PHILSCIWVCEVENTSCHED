// config.js - Global API URL configuration.
//
// The Node/Express API runs on port 3000, but the static pages may be served by
// XAMPP Apache (or IIS) on port 80. This file:
//   1) Computes window.API_BASE so fetch() calls reach the Node server.
//   2) Wraps fetch() to automatically prefix relative /api URLs and to send
//      the session cookie cross-origin (credentials: 'include').
(function () {
  'use strict';

  // ---- 1. Determine the API base URL ----
  function guessApiPort() {
    // Allow an explicit override, e.g.:
    //   <script>window.EVENTSCHED_API_PORT = 3000;</script>
    if (window.EVENTSCHED_API_PORT) {
      return String(window.EVENTSCHED_API_PORT);
    }
    // Same-origin when:
    //   - served by the Node server itself (port 3000), OR
    //   - served from a production/cloud host (HTTPS, no port) like Vercel,
    //     where the frontend and API share one origin.
    var port = window.location.port;
    var isSameOrigin =
      port === '3000' || (window.location.protocol === 'https:' && port === '');
    if (isSameOrigin) {
      return null; // same-origin
    }
    // Otherwise assume the API runs on port 3000 of the same host (XAMPP/IIS setup).
    return '3000';
  }

  var port = guessApiPort();
  window.API_BASE = port
    ? window.location.protocol + '//' + window.location.hostname + ':' + port
    : '';

  // ---- 2. Wrap fetch() to prefix relative API URLs + send credentials ----
  var nativeFetch = window.fetch;
  window.fetch = function (input, init) {
    init = init || {};
    if (typeof input === 'string' && input.charAt(0) === '/') {
      // Prefix relative API paths (e.g. /api/auth/login) with the API base.
      input = window.API_BASE + input;
      // Always send cookies so the session works across origins (Apache -> Node).
      init.credentials = 'include';
    }
    return nativeFetch.call(this, input, init);
  };
})();

