# Willys Framnäs

The GitHub Pages workflow fetches the local in-store offers for Lidköping Framnäs (Willys store 2105) once daily and at deployment. It uses Willys’ public storefront data, not a documented partner API. No login, API key, or PDF is needed.

Run `node scripts/sync-willys.mjs` after building to generate `dist/offers/willys-framnas.json`. Run `node --test scripts/sync-willys.check.mjs` for offline importer checks.

Only dated, active and interpretable offers are included. An unsuccessful scheduled refresh does not replace the live site. The app uses a previously loaded feed for up to 48 hours, but never past an individual offer’s end date. If there are no usable automatic offers, the existing manual PDF workflow is used.
