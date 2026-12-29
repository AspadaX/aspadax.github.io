---
name: visual-identity
description: The visual style of techlab.fun (this Jekyll blog) — palette, type, spacing, components and what never to add. Use before changing any layout, include, CSS, the favicon, or adding a page, link row, button, tag, chart or image to the site.
---

# Visual identity

A dark, monochrome reading page that looks like a well-set terminal. Text carries
everything; decoration is a 1px line.

## Palette

The tokens live in `assets/main.css` `:root`. Use the variables, never new colors.

| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `#0c0c0c` | Page background |
| `--soft` | `#181818` | Code, table heads, Mermaid nodes |
| `--line` | `#2b2b2b` | Every border and rule |
| `--muted` | `#a0a0a0` | Meta, excerpts, labels, hover |
| `--ink` | `#f2f2f2` | Text and links |

- No accent color, gradients or shadows. Emphasis is weight, size or underline.
- The only non-gray colors are the diff highlights in code (`.gd`, `.gi`).
- Dark only (`color-scheme: dark`); there is no light theme.
- Charts use `currentColor` with opacity; Mermaid reuses the tokens in `_includes/mermaid.html`.

## Type

- The system sans stack for text and the system mono stack for code. No web fonts.
- Headings weight 500 with slight negative tracking; never bold display type.
- Sizes in use: body `1.0625rem` (posts) / `1rem`; small UI text `.8125rem`; chips `.75rem`.
  Pick one of these before adding a new size.
- Post text line-height `1.85`; UI text `1.6`.
- Slide exception: panel titles, the intro panel's lead paragraph, and
  blockquote pull-quotes in the media column use the system serif stack
  (`--serif` in `assets/main.css`, no downloaded font) at weight 400, and panel
  eyebrows are `.75rem` uppercase muted text. No other family is added for slides.

## Layout

- One column, `800px` shell, `760px` reading width, centered.
- Under `640px`: shell gutters `1.25rem` each side, lists collapse to one column, rows wrap.
- Sections are separated by a `1px solid var(--line)` rule and whitespace, never by boxes or cards.
- No border radius anywhere.
- Slides are the post view: when `assets/post.js` panelizes a post it adds
  `has-slides` to the body, widening the shell to `1120px` and dropping the
  reading-width cap. Each existing `##` section becomes one `.slide-panel`:
  visual column (numbered eyebrow, serif title, then the section's own
  figures/code/tables/images) beside a text column (first paragraph and list
  as slide copy, the rest as full text). Panels collapse to one column under
  `900px`. Spacing is generous and panels carry no fill, radius, or shadow.

## Components

| Component | Class | Look |
| --- | --- | --- |
| Nav and footer links | `.site-nav a`, `.site-footer a` | `.8125rem`, no underline, underline on hover |
| Article list | `.post-list` | Date column `130px` + title/excerpt; rule between rows |
| Tag chip | `.tag` in `.tag-list` | `1px` `--line` border, `--muted` text, no fill; hover lightens border and text |
| Action row | `.post-actions` | Muted label, then `--ink` links/buttons as plain text, wrapping |
| Back link | `.back-link` | Muted, underlined |
| Slide controls | `.slide-controls` | Action row before the content: `Slides · Present`, then `Full text` with an `Off`/`Side by side` plain-text toggle and a muted `n / total` counter. Starts `hidden`; JS unhides it. Full text is off by default and `#full-text` in the URL turns it on |
| Slide panel | `.slide-panel` | `1px` top rule, sticky visual column, text column behind a `1px` left rule |
| Present bar | `.present-bar` | Fixed bottom bar in Present mode: Previous, counter, Next, Exit as plain-text buttons on `--paper` behind a `1px` top rule |

- Buttons look like links: no background, no border, inherited font.
- Show a control that needs JavaScript with `hidden` and unhide it from the script,
  so the page reads the same without JavaScript.
- Focus: `2px solid currentColor` outline, offset `5px`.

## Never add

- Icon fonts, logos of share targets or emoji as UI. Name services in plain text.
- Third-party widgets, trackers, comment embeds or analytics.
- Images in `assets/` other than `favicon.svg`; post images are hotlinked from the
  project's own repo, and that image doubles as the post's `image:` (link card).
- New CSS files or frameworks; extend `assets/main.css`.
- JavaScript beyond `assets/post.js` (posts) and the Mermaid loader.
- Slide-only copy or visuals: panels reuse the article's own words and figures,
  moved (never cloned, so ids stay unique). At most two visual nodes per panel
  go to the media column; the rest stay in the full text.

## Favicon

`assets/favicon.svg`: a `--ink` block cursor on `--paper`. Keep it to those two colors.

## Check

Build, then look at the home page, a post and `/tags/` at desktop width and at a
`390px` mobile viewport. Headless Chrome can't go below about 500px wide; use
device emulation instead. For posts, also check Present mode, the full-text
toggle in both states, `#panel-n` and `#full-text` hashes, and the no-JavaScript
article (the un-panelized post must read exactly as before).
