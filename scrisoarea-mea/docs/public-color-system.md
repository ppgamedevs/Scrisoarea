# Public color system: paper and clay

The letter is the visual focus. Warm paper and cream are the canvas, coffee-dark ink carries reading, deep clay shows the main path, and sage supports verification and progress. Amber is reserved for caution and red for errors. Proof, financial states, and selected amounts must still be identifiable by text, a border, or an icon, not color alone.

The source of truth is `src/app/public-palette.css`. Components should start with the semantic tokens (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `bg-primary text-primary-foreground`); the scoped legacy aliases align older Tailwind classes without changing the admin or partner workspace. The public route marker also covers portalled menus and overlays. Do not copy the color values into component files.

On the public site, use one strong CTA per panel; actions such as reading how it works or sending the gift yourself get a quieter treatment. Keep proof and donation choices informative and calm. This change does not add urgency, change billing, or imply any lift in conversion without measurement.

Run `node --test scripts/public-palette.test.mjs` from the app directory. Smoke-test home, letters, a letter detail, monthly donation and Impact at narrow and wide sizes, including keyboard focus and the mobile menu.

## Fundraising landing page

The home hierarchy starts with an active-wish CTA, then real verified impact and letter cards. Keep the data sources for the three homepage metrics intact. The monthly card is a separate operational contribution by design, never a fee on the gift. Keep the footer links and the protected admin route separate from the primary donor navigation. Hero artwork is fictional and decorative: it must not be replaced by unredacted photos of children or their letters.
