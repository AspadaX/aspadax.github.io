---
name: write-article
description: Write, edit, or publish an article for aspadax.github.io (this Jekyll blog), including adding diagrams and charts without image assets. Use when working in aspadax.github.io to create a post in _posts/ or _drafts/, revise an existing article, or embed a flowchart, sequence diagram, architecture sketch, benchmark chart, or any other graph in a post.
---

# Writing articles for aspadax.github.io

A minimal Jekyll blog served by GitHub Pages (`github-pages` gem, so no custom
plugins). The look is in the `visual-identity` skill. In posts: **no new image
files, no new libraries, no build steps.**

## 1. Create the post

File: `_posts/YYYY-MM-DD-slug.md` (start from `_drafts/post-template.md` if useful;
drafts in `_drafts/` are public in the repo but not published).

Front matter, matching the existing posts:

```yaml
---
title: "Concrete Title, Title Case"
date: "2026-12-02 00:00:00 +0800"
permalink: "/articles/posts/slug.html"
description: "One sentence for SEO and social cards: what the post covers and why it matters."
tags: ["Rust", "AI"]   # reuse existing tags (see /tags/); 2–4 per post
image: "https://raw.githubusercontent.com/AspadaX/<repo>/main/assets/demo.png"   # link-card image, if the post has one
mermaid: true   # only if the post contains ```mermaid blocks
takeaways:   # 3–4 items rendered in "At a glance" below the header
  - label: "Result"
    text: "One concrete sentence with numbers where possible."
  - label: "Core idea"
    text: "What worked or what changed."
  - label: "Limit"
    text: "What didn't work or remains open."
---
```

- `layout` and `author` come from `_config.yml` defaults; don't repeat them.
- Every post should include `takeaways` (3–4 short `label` + `text` items, ~10–15
  words each) so readers get the thesis, scope, and key results above the fold
  on both desktop and mobile without clicking.
- Keep the `/articles/posts/<slug>.html` permalink scheme; older posts and
  cross-links depend on it. Cross-link other posts by that path.
- Timezone is `+0800`. Future-dated posts only appear after a build on/after that date.

## 2. Structure and voice

- **The first paragraph is the homepage excerpt** (truncated to ~200 chars, HTML
  stripped). Make it a self-contained hook stating the concrete result or claim.
  No heading, image, or code before it.
- Then `##` sections (use `###` sparingly). Never use `#`; the layout renders the title.
- First person, plain and direct. Short paragraphs. Specific numbers over adjectives
  ("much faster" → "from four minutes per answer to six tokens a second").
- Say what didn't work as well as what did. End with what's next or what was learned,
  not a generic summary.
- Link projects on first mention. Use tables for structured comparisons, bold lead-ins
  for scannable bullet lists, fenced code blocks with a language for code.

## 3. Graphs and diagrams (no asset files)

Choose by content:

| Content | Use |
| --- | --- |
| Flow, architecture, pipeline, state machine, sequence of calls, timeline | Mermaid |
| Numbers: benchmarks, before/after, trends | Inline SVG |
| Screenshot or demo GIF | Hotlink from the project's own GitHub repo |
| Tiny sketch inside a code discussion | `text` code block |

### Mermaid

Set `mermaid: true` in the front matter, then write a fenced block:

````markdown
```mermaid
flowchart LR
  T["Tokenizer"] --> M["Model"] --> S["Sampler"]
  S -->|next token| M
```
````

How it works: `_layouts/post.html` includes `_includes/mermaid.html` only when
`page.mermaid` is set. That script loads Mermaid 11 from jsDelivr, swaps each
`language-mermaid` code block for a rendered diagram, and applies a theme matching
the site palette. Without JavaScript (and in RSS readers) the source stays
visible as a code block, so write diagram source that is readable as text.

Guidelines:
- Prefer `flowchart LR` for pipelines and `TD` for hierarchies; `sequenceDiagram`
  for request/response flows; `stateDiagram-v2`, `timeline` also work.
- Quote labels containing punctuation: `A["KV cache (f16)"]`.
- Keep it to roughly 12 nodes. Split larger diagrams or simplify.
- Don't add colors or `style`/`classDef` lines; the theme handles it.
- Add one sentence before or after explaining what the reader should notice.

### Inline SVG charts

Paste raw `<svg>` into the Markdown inside a `<figure>`. Rules so kramdown passes
it through and it fits the theme:

- **No blank lines and no 4-space indentation** inside the HTML block.
- Use `currentColor` (via `fill="currentColor"` on the `<svg>`), with
  `fill-opacity`/`stroke-opacity` for secondary elements. No hard-coded colors.
- Give it `role="img"`, a `<title>`, and a `<figcaption>` stating the takeaway.
- Use a `viewBox` and no `width`/`height`; CSS scales it to the column (~640px).
- Compute coordinates with a quick script rather than by eye, and
  keep IDs unique per post (`aria-labelledby` targets).

The numbers in these templates are placeholders; replace them with real data.

Horizontal bar chart (bar width = value / max × 380, starting at x=150):

```html
<figure>
<svg viewBox="0 0 640 130" role="img" aria-labelledby="speed-title" fill="currentColor" font-size="14">
<title id="speed-title">Generation speed after each optimization</title>
<text x="140" y="32" text-anchor="end">Naive</text>
<rect x="150" y="18" width="2" height="20" fill-opacity=".4"/>
<text x="160" y="32" fill-opacity=".65">0.03 tok/s</text>
<text x="140" y="72" text-anchor="end">KV cache</text>
<rect x="150" y="58" width="127" height="20" fill-opacity=".6"/>
<text x="285" y="72" fill-opacity=".65">2.0 tok/s</text>
<text x="140" y="112" text-anchor="end">SIMD matmul</text>
<rect x="150" y="98" width="380" height="20"/>
<text x="538" y="112" fill-opacity=".65">6.0 tok/s</text>
</svg>
<figcaption>Most of the gain came from SIMD matmul, not from caching.</figcaption>
</figure>
```

Line chart (plot area x 60–560, y 20–200; map data linearly into it and leave
the right margin for direct line labels):

```html
<figure>
<svg viewBox="0 0 640 240" role="img" aria-labelledby="latency-title" fill="currentColor" font-size="12">
<title id="latency-title">Latency per token over sequence length</title>
<path d="M60 20V200H560" fill="none" stroke="currentColor" stroke-opacity=".35"/>
<text x="52" y="24" text-anchor="end" fill-opacity=".65">400 ms</text>
<text x="52" y="204" text-anchor="end" fill-opacity=".65">0</text>
<text x="60" y="222" text-anchor="middle" fill-opacity=".65">0</text>
<text x="560" y="222" text-anchor="end" fill-opacity=".65">2048 tokens</text>
<polyline points="60,170 185,150 310,120 435,80 560,30" fill="none" stroke="currentColor" stroke-width="2"/>
<polyline points="60,180 185,176 310,172 435,168 560,164" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 4" stroke-opacity=".6"/>
<text x="568" y="34">no cache</text>
<text x="568" y="168" fill-opacity=".65">KV cache</text>
</svg>
<figcaption>Without a KV cache, per-token latency grows with context length.</figcaption>
</figure>
```

Distinguish series by dash pattern and opacity, and label lines directly
instead of using a legend.

### Images

Don't add files under `assets/images/`. Hotlink screenshots or GIFs from the
project's own repository, with descriptive alt text:

```html
<div align="center">
  <img src="https://github.com/AspadaX/<repo>/raw/main/assets/demo.gif" alt="What the image shows" width="640"/>
</div>
```

## 4. Check before finishing

```sh
export PATH=/opt/homebrew/opt/ruby/bin:$PATH   # system Ruby is too old
bundle exec jekyll serve          # add --drafts for drafts
```

- Open the post at its permalink and confirm diagrams render and charts fit
  the column at narrow widths.
- Confirm the homepage excerpt reads well.
- `bundle exec jekyll build` must finish without warnings.
