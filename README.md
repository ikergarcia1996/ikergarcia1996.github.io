# Iker García-Ferrero — personal website

Source for [ikergarcia1996.github.io](https://ikergarcia1996.github.io/), a Jekyll site hosted on GitHub Pages.

## Structure

Every menu item opens a complete page. The home page previews each of them, newest blog post first, and the search in the header covers the whole site.

- `index.md` — biography, latest posts, six models, selected publications, and background timeline
- `blog.md`, `publications.md`, `software.md`, `experience.md`, `dissemination.md` — the full pages; they only lay out what is in `_data/`
- `_data/writing.json` — blog posts, summaries, and verified publication dates (`YYYY-MM-DD`, or `YYYY-MM` when the source only gives a month)
- `_data/publications.json` — every publication, with optional research summaries; `selected: true` also shows it on the home page
- `_data/projects.json` — models and personal contributions
- `_data/tools.yml` — research software and personal projects
- `_data/career.yml`, `_data/outreach.yml` — experience, education, awards, talks, and teaching
- `_data/profiles.json` — profile links in the home page and the footer
- `blog/` — posts hosted on this site, using `_layouts/post.html`; a post's `styles` and `scripts` front matter loads its own CSS and JS (e.g. `assets/css/post.css`, `assets/js/chunked-kl.js`), and `math: true` sets its formulas, written as `$$…$$` on a line of their own or `\(…\)` inside the text. List each post in `_data/writing.json` with a site-relative URL. Adding `post-essay` to a post's `page_class` and loading `assets/css/post-essay.css` after `post.css` gives it the essay look: serif text on a white page, a contents list and notes in the margins, and numbered figures on tinted panels.
- `_layouts/`, `_includes/` — shared layout and reusable content templates
- `_includes/figures/` — one drawing per blog post, used in every list of posts. Name it in the post's `figure` field in `_data/writing.json`. The drawings take their colors from CSS, so they follow the light and dark themes.
- `search.json` — search index, generated from `_data/`
- `assets/css/main.css` — colors, type, layout, and light/dark themes
- `assets/js/main.js` — theme preference, site search, publication filter, and the bio slider
- `assets/fonts/` — the site's own copies of its typefaces, with their licences
- `assets/katex-0.16.11/` — [KaTeX](https://katex.org/), which sets the formulas: files from the `dist` folder of its npm package, unchanged, with only the WOFF2 fonts
- `icons/small/` — the logos at the size the pages need; `icons/` has the files they were made from, and the SVG logos, which are used as they are
- `images/portrait-*` — home page portrait, resized from `images/Iker-box.jpg`; `images/social-card.jpg` — image shown when the site is shared
- `assets/Iker-Garcia-Ferrero-CV.pdf` — downloadable public CV
- `Iker-Garcia-Ferrero/index.html` — redirects the old homepage URL to the current homepage
- `Iker-Garcia-Ferrero/images/Iker.jpeg` — JPEG copy of `images/avatar.jpg` for old portrait links and image embeds (including the old double-slash URL)

Search, the publication filter, and the bio slider are optional JavaScript: without it, the full biography, every publication, the year links, and the research summaries are still there.

The bio slider compresses the text by dropping words, never by rewriting them. In `index.md`, `data-k` on a span is the highest slider level that keeps it, from 0 (only in the full text) to 4 (always shown). The page opens with the full text, and `main.js` then moves the slider to the middle.

Colors come from the portrait: pale curtain blue, jacket navy, and the brass of the microphone as the only accent. The typefaces are Roboto Serif and Instrument Sans. Dates are displayed only where known, with a year used when an exact date is unavailable.

The fonts and KaTeX are served from this site, so that opening a page does not contact any other server. The fonts come from Google Fonts. Roboto Serif is cut down to the widths, weights, sizes, and features that the styles use, which takes its main file from 380 KB to about 50 KB per cut. To use another cut, make its file from the full font with [fontTools](https://github.com/fonttools/fonttools) and declare it at the top of `assets/css/main.css`. These commands made `roboto-serif-text.woff2`. The first one only makes the grid finer, so that rounding does not move any text. The last one drops what the site does not use, such as fractions; without `--glyph-names`, macOS would draw small text differently:

```bash
fonttools ttLib.scaleUpem RobotoSerif.woff2 2000 --output-file=fine.woff2
fonttools varLib.instancer fine.woff2 wdth=92 wght=400 opsz=12:32 -o cut.woff2
fonttools subset cut.woff2 --unicodes='*' --layout-features=kern,mark,mkmk,liga,locl,ccmp,lnum \
  --glyph-names --name-IDs='*' --flavor=woff2 --output-file=roboto-serif-text.woff2
```

CSS and JavaScript URLs include the Jekyll build timestamp. Each deployment gets a new asset URL so a cached stylesheet or script from an earlier design cannot be reused with the new HTML.

## Run locally

With Docker:

```bash
docker run --rm -p 127.0.0.1:4000:4000 -e BUNDLE_PATH=/srv/jekyll/vendor/bundle \
  -v "$PWD":/srv/jekyll -w /srv/jekyll jekyll/jekyll:4 \
  sh -c "bundle install && bundle exec jekyll serve --host 0.0.0.0 --force_polling"
```

Open <http://localhost:4000/>. Dependencies in `vendor/` and generated files in `_site/` are ignored by Git.

After building, validate internal links, anchors, and the search index:

```bash
python3 scripts/check_site.py
```

## CV and content maintenance

The public PDF is based on the supplied LaTeX CV, with email as its contact method, an updated role and publication list, and corrected layout spacing. The original CV repository is unchanged. Replace the public PDF when refreshing the CV; it is a static download.

Add publications and articles to the data files in reverse chronological order. Set a publication's `summary` for an expandable research summary. All six models appear on the home page; Models & code also includes personal contributions and the complete software collection.

When replacing `images/avatar.jpg`, also update `images/avatar-120.webp`, the small copy shown in blog posts, and `Iker-Garcia-Ferrero/images/Iker.jpeg` so existing portrait links keep showing the same image. The legacy path serves an actual image so external image embeds continue to work.

The pages show logos at 35 to 48 pixels, so `icons/small/` holds WebP copies of at most 144 pixels, enough for the sharpest phone screens. To add a logo, put the original in `icons/` and make its copy with [Pillow](https://python-pillow.org/):

```bash
python3 -c "from PIL import Image; i = Image.open('icons/Krea.png').convert('RGBA'); i.thumbnail((144, 144)); i.save('icons/small/Krea.webp', quality=90)"
```

The AI4HF logo in `icons/ai4hf.svg` is the original vector logo from [AI4HF's website](https://www.ai4hf.com/). The `icons/*-mark.png` files are the symbols cropped from the full logos next to them, so that they stay readable at small sizes. `icons/small/gollie.webp` is made from the logo in the [GoLLIE repository](https://github.com/hitz-zentroa/GoLLIE), and `icons/small/conda.webp` from the picture of the workshop's GitHub account.
