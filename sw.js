/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "assets/portfolio-v2.css",
    "revision": "ab63cd5febbb07f50af77e76b15337ed"
  }, {
    "url": "assets/portfolio-v5.js",
    "revision": "e9f4df43f5d223628b858f309020e9ca"
  }, {
    "url": "registerSW.js",
    "revision": "04f0cea3b04b33a2b49b237343316b6f"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "76fa89b9e4bce407b075ad7cd132648a"
  }, {
    "url": "pwa-512x512.png",
    "revision": "ad45cb7f46aa7bf8ff86aab22df5132f"
  }, {
    "url": "pwa-192x192.png",
    "revision": "5f6422c4e6ec995be54f01471823c87f"
  }, {
    "url": "manifest.webmanifest",
    "revision": "4a2258b8c6857949eb37783c6e33a2c5"
  }, {
    "url": "index.html",
    "revision": "11c61d989fd621254ee6bfdb94933123"
  }, {
    "url": "icon.svg",
    "revision": "83c53028e307795bfec216301866eca9"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "f1d19b2f81dc4924bc152a7545ff604b"
  }, {
    "url": "assets/index-BmtwqYcZ.css",
    "revision": null
  }, {
    "url": "assets/index-portfolio-29ebd30bbccb.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "f1d19b2f81dc4924bc152a7545ff604b"
  }, {
    "url": "icon.svg",
    "revision": "83c53028e307795bfec216301866eca9"
  }, {
    "url": "pwa-192x192.png",
    "revision": "5f6422c4e6ec995be54f01471823c87f"
  }, {
    "url": "pwa-512x512.png",
    "revision": "ad45cb7f46aa7bf8ff86aab22df5132f"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "76fa89b9e4bce407b075ad7cd132648a"
  }, {
    "url": "manifest.webmanifest",
    "revision": "4a2258b8c6857949eb37783c6e33a2c5"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
