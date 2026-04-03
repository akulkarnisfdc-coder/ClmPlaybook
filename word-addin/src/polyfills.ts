/**
 * Polyfills — MUST be the first import in the webpack entry chain.
 *
 * Targets Safari 13 + WKWebView (used by Word for Mac) which is missing:
 *   - Promise.allSettled
 *   - fetch (via whatwg-fetch)
 *   - URLSearchParams (via core-js)
 *   - crypto.subtle (aliased from crypto.webkitSubtle on older Safari)
 */

// core-js covers ES6+ built-ins: Array.from, Object.assign, URLSearchParams, etc.
import 'core-js/stable';

// Polyfill window.fetch for Safari < 14 / old WKWebView builds
import 'whatwg-fetch';

// Promise polyfill for edge cases in Safari 13
import 'promise-polyfill/src/polyfill';

// crypto.subtle alias — WKWebView on macOS < 12 exposes it as webkitSubtle
if (
  typeof window !== 'undefined' &&
  window.crypto &&
  !(window.crypto as any).subtle &&
  (window.crypto as any).webkitSubtle
) {
  (window.crypto as any).subtle = (window.crypto as any).webkitSubtle;
}

// Now load the main app
import './taskpane/index';
