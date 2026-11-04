# Data Model: Esbuild Production Build

## Production asset set

| Field | Type | Rules |
|---|---|---|
| root | Directory | `backend/web/dist/`; replaced only after a complete staged build succeeds |
| index.html | File | Copied frontend entry HTML; returned for `/` in production |
| app.js | File | esbuild bundle of `app.js` and dependency graph; no source map |
| app.css | File | esbuild bundle/minification of `app.css`; no source map |
| manifest.json | JSON | Deterministic completion record declaring all current asset files |

A set is valid only when the manifest and every declared regular file exist
beneath `root`. The backend selects it only when
`COUNTERTOP_PRODUCTION_ASSETS=true`.

## Build manifest

| Field | Type | Validation |
|---|---|---|
| version | Integer | Must equal `1` |
| files | Array of strings | Exact ordered list: `index.html`, `app.js`, `app.css`; each is safe and an existing regular file |

State transitions: existing valid set -> clean staging -> JS/CSS/HTML/manifest
emitted -> manifest verified -> staged directory swapped into `dist/`. On a
build failure, staging is removed, the command exits non-zero, and the prior
valid set remains.

## Release measurement

| Field | Type | Rules |
|---|---|---|
| asset kind | Enum | `javascript` or `css` |
| approved raw limit | Integer | Checked-in maximum for the generated production asset |
| approved gzip limit | Integer | Checked-in maximum for deterministic gzip with `mtime=0` |
| output raw bytes | Integer | Generated `app.js` or `app.css` file size |
| output gzip bytes | Integer | Deterministic gzip measurement of generated file |
| result | Boolean | Pass only when both output values are <= matching approved limits |

Initial approved limits are JavaScript 33,659 raw / 12,365 gzip bytes and CSS
11,512 raw / 3,271 gzip bytes. They are version-controlled release policy, not
values recalculated from development sources; raising one requires an explicit
reviewed source change.
