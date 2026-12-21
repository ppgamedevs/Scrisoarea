# Public navigation performance

The header's public HTML never reads session cookies. The browser requests only the account-menu role from `/api/account-menu`, privately and after rendering. Login overlays load on interaction, and admin and partner authorization stay on the server.

Cache the static information routes as generated HTML. Do not opt public letters, moderation-dependent content, transaction views or Stripe flows into a shared full-route cache. Pages with live records stream their shell and show a small route fallback while waiting for data. The homepage's public statistics, featured letters and account-dependent monthly panel resolve independently. Membership, reservation and financial values retain their existing sources.

Use appropriately sized public brand images, and keep the original letter image out of a separate shared derivative cache so moderation and access rules are not bypassed. The thumbnail and magnifier keep their original publication/privacy contract. Do not pick a different Vercel execution region without confirming the Turso primary and benchmarking both together.

After a production build, run `node --test scripts/public-performance.test.mjs`, verify the navigation flow in a browser, then measure live TTFB, click-to-content and cache status after any authorized deployment.
