# Notices and third-party material

This page is an independent, non-official interface study. It is not affiliated with Blue Archive, its publisher, or any other game-related service.

The files and libraries below remain under their own licenses. The license texts travel with the copied assets.

## ba-frontend-style v3.4.0

- Source: <https://github.com/Tommhy0/ba-frontend-style>
- License: MIT, Copyright (c) 2026 Tommhy0
- License copy: [`assets/ba/LICENSE-ba-frontend-style.txt`](assets/ba/LICENSE-ba-frontend-style.txt)
- Used here:
  - Theme primitives from `assets/ba.css`.
  - Background textures, sprites, popup decals and `card-foot.svg`.
  - SVG cursor stylesheet and cursor set from `assets/ba-cursors.css` and `assets/cursors/`.
  - Unmodified `ba-click-fx` host adapter and vendored engine files.
  - `examples/word-ladder/assets/books.svg`, `icons/search.svg`, `icons/settings.svg` and `ba/triangles.svg` as illustration/icon source material.
  - The header, hero, search slab, stat strip, reading list and bottom navigation are adapted from patterns in the repository's public examples.
  - The bottom navigation `nav-write` icon and the site text/reading/writing interface were added for this project.

## ba-click-fx 1.3.9

- Vendored under [`assets/ba/vendor/ba-click-fx/`](assets/ba/vendor/ba-click-fx/) from the ba-frontend-style public bundle, pinned by that repository to commit `da861a75bccaf0d8bc6de51596a3e180c0983c98`.
- License: MIT; see [`assets/ba/vendor/ba-click-fx/LICENSE`](assets/ba/vendor/ba-click-fx/LICENSE).
- Attribution history for early implementations is in [`assets/ba/vendor/ba-click-fx/THIRD_PARTY_NOTICES.md`](assets/ba/vendor/ba-click-fx/THIRD_PARTY_NOTICES.md).
- The visual parameters and renderer code are not modified. The page mounts the adapter, passes pointer input and exposes user preference toggles.

## BlueArchive cursors

- BlueArchive SVG cursor styles and files, distributed by ba-frontend-style.
- License: MIT, Copyright (c) 2023 Maki; see [`assets/ba/cursors/LICENSE`](assets/ba/cursors/LICENSE).

## bluearchive-logo generator

- Generator source: `nulla2011/bluearchive-logo`, adapted in ba-frontend-style as `assets/brand-logo/generator.js`.
- License: MIT, Copyright (c) 2023 nulla; see [`assets/brand/LICENSE.txt`](assets/brand/LICENSE.txt).
- The “蔚蓝之家” title image was generated locally for this page from the left/right strings `蔚蓝` and `之家`. No proprietary game font is distributed.

## Supabase JavaScript client

- Package: `@supabase/supabase-js` 2.121.0, vendored as [`assets/vendor/supabase-js-2.121.0.js`](assets/vendor/supabase-js-2.121.0.js).
- License: MIT; see [`assets/vendor/LICENSE-supabase-js.txt`](assets/vendor/LICENSE-supabase-js.txt).
- Used to sign in through Supabase Auth and read / write articles in Supabase Storage using the project's public publishable key.

## marked

- Package: `marked` 18.4.4, vendored as [`assets/vendor/marked-18.4.4.umd.js`](assets/vendor/marked-18.4.4.umd.js).
- License: MIT; see [`assets/vendor/LICENSE-marked.txt`](assets/vendor/LICENSE-marked.txt).
- Used to convert post Markdown into HTML before it is sanitized with DOMPurify.

## DOMPurify

- Package: `dompurify` 3.5.2, vendored as [`assets/vendor/dompurify-3.5.2.min.js`](assets/vendor/dompurify-3.5.2.min.js).
- License: dual Apache-2.0 / MPL-2.0; see [`assets/vendor/LICENSE-dompurify.txt`](assets/vendor/LICENSE-dompurify.txt) and [`assets/vendor/LICENSE-dompurify-MPL.txt`](assets/vendor/LICENSE-dompurify-MPL.txt).
- Used to sanitize rendered Markdown so post content cannot execute scripts or event-handler attributes in the reader.

## Blog content and cloud backend

- The original articles and summaries from the earlier reference homepage have been removed. The current welcome article 《欢迎来到蔚蓝之家》 was written for this project and published through its own editor.
- New posts are written by the site owner using the username/password login. Posts are stored as JSON in the owner's Supabase project (`ark-blog/posts/<id>.json`). Content ownership remains with the blog owner.
- The site uses the existing `hanaerobe/netdisk` Supabase project. The frontend contains only the public publishable key; write access is enforced by RLS and the `ark_blog_admins` table created by [`supabase/blog-setup.sql`](supabase/blog-setup.sql).
- Do not commit administrator passwords, Supabase access tokens or service-role keys to this repository.

## Fonts

No font binaries are bundled. The interface uses locally installed system fonts through CSS fallbacks: Microsoft YaHei UI, Microsoft YaHei, PingFang SC, Noto Sans SC, Bahnschrift, Cascadia Mono and generic fallbacks.

## No warranty

These components are provided “as is”, without warranty of any kind. The licenses above describe the rights and disclaimers attached to each part.
