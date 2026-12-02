# aspadax.github.io

Personal Jekyll blog at <https://aspadax.github.io>. A minimal dark design with a short biography, a compact article list,
local layouts, system fonts, and one plain CSS file. No theme is needed, and
JavaScript loads only on posts that opt in to Mermaid diagrams.

## Structure

```text
_posts/         Published articles
_drafts/        Unpublished article template
_layouts/       Shared page shell, homepage, and post layout
_includes/      Opt-in Mermaid loader
assets/         main.css
.opencode/      Agent skill for writing articles (write-article)
_config.yml     Site settings and post defaults
index.md        Homepage at /
404.html        Not-found page
```

Pages live at the root; their `permalink` controls the public URL. The homepage
combines the biography and the article list. The former standalone About and
Articles pages and the Chinese translation have been removed.

## Publish an article

Add `_posts/YYYY-MM-DD-your-title.md`:

```markdown
---
title: "Your post title"
---

Your opening paragraph becomes the article preview.

## A section heading

Write the rest in Markdown.
```

The layout and author defaults come from `_config.yml`. Exclude working article
sources at the repository root from the site in `_config.yml`.

## Diagrams and charts

Posts keep graphs in the Markdown itself rather than as image files:

- **Diagrams:** add `mermaid: true` to the front matter and write a
  ` ```mermaid ` fenced block. `_includes/mermaid.html` loads Mermaid from
  jsDelivr on those posts only and themes it to match the site. Without
  JavaScript, the source shows as a code block.
- **Charts:** paste an inline `<svg>` inside a `<figure>` with a `<figcaption>`,
  using `currentColor` so it follows the theme.
- **Screenshots:** hotlink them from the project's own repository.

`.opencode/skills/write-article/SKILL.md` has the full conventions and
copy-paste chart templates.

Start a draft in `_drafts/`, then move it into `_posts/` with a dated filename to
publish. Draft source remains public in this repository. Future-dated posts
appear only after a build on or after their publication date.

## Customize

- Edit `_config.yml` for the title, description, author, and GitHub username.
- Edit `assets/main.css` for colors, typography, spacing, and responsive styles.
- Edit `_layouts/default.html` for the shared navigation and footer.
- Edit `_layouts/home.html` for the biography and interface copy.

SEO metadata and RSS are supplied by `jekyll-seo-tag` and `jekyll-feed`.
The articles imported from Techlab preserve their content, publication dates,
original `.html` URLs, and `source_url` metadata.

## Preview and deploy

Install Ruby and Bundler, then run:

```sh
bundle install
bundle exec jekyll serve
```

Open <http://localhost:4000>. Add `--drafts` to preview drafts. Restart the server
after editing `_config.yml`. Run `bundle exec jekyll build` for a production build.

In [Settings → Pages](https://github.com/AspadaX/aspadax.github.io/settings/pages),
select **Deploy from a branch**, **main**, and **/ (root)**. Commits to `main`
then rebuild the site automatically; no custom workflow is needed.
