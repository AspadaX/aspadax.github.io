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
- Slides keep these families and sizes unchanged.

## Layout

- One column, `800px` shell, `760px` reading width, centered.
- Under `640px`: shell gutters `1.25rem` each side, lists collapse to one column, rows wrap.
- Sections are separated by a `1px solid var(--line)` rule and whitespace, never by boxes or cards.
- No border radius anywhere.
- Slides are the default post view: when `assets/post.js` wraps a post's
  sections it adds `is-viewing-slides` to the body, widening the shell to
  `1120px` and dropping the reading-width cap. The content becomes a framed
  `16:9` stage showing one `.slide-section` at a time: heading, first paragraph
  or list, and the first visual (capped to the stage height, scrolling inside if
  taller). The rest of the article stays hidden until Article view. Under
  `900px` the stage is no longer fixed-ratio; the active slide flows
  single-column. Slides carry no fill, radius, or shadow.

## Components

| Component | Class | Look |
| --- | --- | --- |
| Nav and footer links | `.site-nav a`, `.site-footer a` | `.8125rem`, no underline, underline on hover |
| Article list | `.post-list` | Date column `130px` + title/excerpt; rule between rows |
| Tag chip | `.tag` in `.tag-list` | `1px` `--line` border, `--muted` text, no fill; hover lightens border and text |
| Action row | `.post-actions` | Muted label, then `--ink` links/buttons as plain text, wrapping |
| Back link | `.back-link` | Muted, underlined |
| Slide controls | `.slide-controls` | Action row before the content: `Slides · Article` plain-text switch; the active view is `--ink` and underlined, the other muted. Starts `hidden`; JS unhides it. Every load starts in Slides; `#article` opens Article |
| Slide stage | `.post-content` | Framed `16:9` stage in Slides view showing the active `.slide-section`; inactive slides stay laid out off-view so Mermaid diagrams render for Article view |
| Slide navigation | `.slide-nav` | Centered under the stage: `←` `n / total` `→` as plain-text buttons with a muted counter; the ends are disabled |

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
- Slide-only copy or visuals: slides reuse the article's own words and figures
  in place (never cloned, so ids stay unique). A slide shows the heading, the
  first paragraph and first list, and one visual; the rest belongs to Article
  view.

## Favicon

`assets/favicon.svg`: a `--ink` block cursor on `--paper`. Keep it to those two colors.

## Check

Build, then look at the home page, a post and `/tags/` at desktop width and at a
`390px` mobile viewport. Headless Chrome can't go below about 500px wide; use
device emulation instead. For posts, also check the Slides stage (buttons and
arrow keys), the Slides | Article switch in both states, `#article`, a section
anchor that opens Article, and the no-JavaScript article (it must read exactly
as before).
