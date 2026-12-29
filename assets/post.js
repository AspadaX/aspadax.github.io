// Post pages work without this script: the AI links then carry a generic
// prompt and the copy/share buttons stay hidden.

const translate = document.querySelector("[data-translate]");
const locale = navigator.language || "en";
if (translate && !locale.toLowerCase().startsWith("en")) {
  try {
    const english = new Intl.DisplayNames(["en"], { type: "language" }).of(locale);
    const native = new Intl.DisplayNames([locale], { type: "language" }).of(locale);
    const prompt = translate.dataset.prompt.replace("{language}", english);
    for (const link of translate.querySelectorAll("a[data-base]")) {
      link.href = link.dataset.base + encodeURIComponent(prompt);
    }
    translate.querySelector("[data-translate-label]").textContent = `Read in ${native} with`;
  } catch {
    // Unknown locale: keep the generic prompt.
  }
}

const share = document.querySelector("[data-share]");
if (share) {
  const { url, title } = share.dataset;
  const copy = share.querySelector("[data-copy]");
  if (navigator.clipboard) {
    copy.hidden = false;
    copy.addEventListener("click", async () => {
      await navigator.clipboard.writeText(url);
      copy.textContent = "Copied";
      setTimeout(() => { copy.textContent = "Copy link"; }, 2000);
    });
  }
  const more = share.querySelector("[data-native-share]");
  if (navigator.share) {
    more.hidden = false;
    more.addEventListener("click", () => navigator.share({ title, url }).catch(() => {}));
  }
}

// Slides: every post opens in a slide stage built from its own `##` sections.
// The script only wraps each section in place and adds classes to its nodes;
// CSS shows one section at a time and the Slides | Article switch toggles the
// view. Nodes are never cloned, so Mermaid/SVG ids stay unique, and without
// this script (or in Article view) the page reads as the original article.
const SLIDES_VIEW_CLASS = "is-viewing-slides";
const ACTIVE_SLIDE_CLASS = "is-active";
const SLIDE_SECTION_CLASS = "slide-section";
const SLIDE_HAS_VISUAL_CLASS = "slide-section-has-visual";
const SLIDE_NO_VISUAL_CLASS = "slide-section-no-visual";
const SLIDE_VISUAL_CLASS = "slide-visual";
const SLIDE_COPY_CLASS = "slide-copy";
const SLIDE_EXTRA_CLASS = "slide-extra";
const ARTICLE_HASH = "#article";
const CONTENT_SELECTOR = ".post-content";
const SLIDE_CONTROLS_SELECTOR = "[data-slide-controls]";
const SLIDE_NAV_SELECTOR = "[data-slide-nav]";
const SLIDE_VIEW_SLIDES_SELECTOR = "[data-view-slides]";
const SLIDE_VIEW_ARTICLE_SELECTOR = "[data-view-article]";
const SLIDE_PREVIOUS_SELECTOR = "[data-slide-prev]";
const SLIDE_NEXT_SELECTOR = "[data-slide-next]";
const SLIDE_COUNTER_SELECTOR = "[data-slide-counter]";
const VISUAL_NODE_SELECTOR = "figure, pre, table, img, blockquote, .diagram, .language-mermaid";
const VISUAL_DESCENDANT_SELECTOR = "pre, img, code.language-mermaid";
const SLIDE_VISUAL_SELECTOR = `.${SLIDE_VISUAL_CLASS}`;
const HORIZONTAL_SCROLL_TARGET_SELECTOR = `pre, table, ${SLIDE_VISUAL_SELECTOR}`;

let slideSections = [];
let activeSlideIndex = 0;

/** Reports whether a node is a visual a slide should show beside its text. */
function isVisualNode(node) {
  return node.matches(VISUAL_NODE_SELECTOR) || Boolean(node.querySelector(VISUAL_DESCENDANT_SELECTOR));
}

/** Marks a section's nodes in place as visual, slide copy, or article-only text. */
function classifySlideNodes(nodes) {
  let visualMarked = false;
  let paragraphMarked = false;
  let listMarked = false;
  for (const node of nodes) {
    if (node.tagName === "H2") continue;
    if (!visualMarked && isVisualNode(node)) {
      node.classList.add(SLIDE_VISUAL_CLASS);
      visualMarked = true;
      continue;
    }
    if (!paragraphMarked && node.tagName === "P") {
      node.classList.add(SLIDE_COPY_CLASS);
      paragraphMarked = true;
      continue;
    }
    if (!listMarked && (node.tagName === "UL" || node.tagName === "OL")) {
      node.classList.add(SLIDE_COPY_CLASS);
      listMarked = true;
      continue;
    }
    node.classList.add(SLIDE_EXTRA_CLASS);
  }
  return visualMarked;
}

/** Groups the content's top-level nodes by their leading `##` section heading. */
function groupContentIntoSections(content) {
  const sections = [[]];
  for (const node of [...content.children]) {
    if (node.tagName === "H2") sections.push([node]);
    else sections[sections.length - 1].push(node);
  }
  return sections.filter((nodes) => nodes.length > 0);
}

/** Wraps one section's nodes in place, without reordering or cloning them. */
function buildSlideSection(nodes) {
  const [firstNode] = nodes;
  const slide = document.createElement("section");
  slide.className = SLIDE_SECTION_CLASS;
  const hasVisuals = classifySlideNodes(nodes);
  slide.classList.add(hasVisuals ? SLIDE_HAS_VISUAL_CLASS : SLIDE_NO_VISUAL_CLASS);
  firstNode.before(slide);
  slide.append(...nodes);
  return slide;
}

/** Updates the counter and disables previous/next at the ends of the deck. */
function syncSlideControls() {
  document.querySelector(SLIDE_COUNTER_SELECTOR).textContent = `${activeSlideIndex + 1} / ${slideSections.length}`;
  document.querySelector(SLIDE_PREVIOUS_SELECTOR).disabled = activeSlideIndex === 0;
  document.querySelector(SLIDE_NEXT_SELECTOR).disabled = activeSlideIndex === slideSections.length - 1;
}

/** Shows one slide in the stage, clamped to the article's sections. */
function showSlide(index) {
  activeSlideIndex = Math.max(0, Math.min(slideSections.length - 1, index));
  for (const [slideIndex, section] of slideSections.entries()) {
    section.classList.toggle(ACTIVE_SLIDE_CLASS, slideIndex === activeSlideIndex);
  }
  slideSections[activeSlideIndex].scrollTop = 0;
  syncSlideControls();
}

/** Applies the Slides or Article view; every fresh load starts in Slides. */
function setSlidesView(enabled) {
  document.body.classList.toggle(SLIDES_VIEW_CLASS, enabled);
  document.querySelector(SLIDE_NAV_SELECTOR).hidden = !enabled;
  document.querySelector(SLIDE_VIEW_SLIDES_SELECTOR).setAttribute("aria-pressed", String(enabled));
  document.querySelector(SLIDE_VIEW_ARTICLE_SELECTOR).setAttribute("aria-pressed", String(!enabled));
  if (enabled) showSlide(activeSlideIndex);
}

/** Replaces the URL hash without adding a history entry. */
function updateUrlHash(hash) {
  history.replaceState(null, "", `${location.pathname}${location.search}${hash}`);
}

/** Returns the element named by the current URL hash, or null when invalid. */
function getHashTarget() {
  if (!location.hash) return null;
  try {
    return document.getElementById(decodeURIComponent(location.hash.slice(1)));
  } catch {
    return null;
  }
}

/** Reports whether a hash target belongs to the article body. */
function isInsideContent(target) {
  const content = document.querySelector(CONTENT_SELECTOR);
  return Boolean(content && target && (target === content || content.contains(target)));
}

/** Shows Article for the article hash or a section link that Article would reveal. */
function applyInitialView() {
  const target = getHashTarget();
  const showArticle = location.hash === ARTICLE_HASH || isInsideContent(target);
  setSlidesView(!showArticle);
  if (showArticle && target) target.scrollIntoView();
}

/** Keeps view and hash in step with the Slides switch. */
function onSlidesButtonClicked() {
  setSlidesView(true);
  updateUrlHash("");
}

/** Opens the untouched article at reading width and pins #article in the URL. */
function onArticleButtonClicked() {
  setSlidesView(false);
  updateUrlHash(ARTICLE_HASH);
}

/** Shows the previous slide. */
function onPreviousSlideClicked() {
  showSlide(activeSlideIndex - 1);
}

/** Shows the next slide. */
function onNextSlideClicked() {
  showSlide(activeSlideIndex + 1);
}

/** Reports whether the focused element needs horizontal arrow-key scrolling. */
function isHorizontalScrollTarget(target) {
  const element = target instanceof Element ? target.closest(HORIZONTAL_SCROLL_TARGET_SELECTOR) : null;
  return Boolean(element && element.scrollWidth > element.clientWidth);
}

/** Steps slides with the arrow keys while the Slides view is open. */
function onDocumentKeyDown(event) {
  if (!document.body.classList.contains(SLIDES_VIEW_CLASS)) return;
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target.closest?.("input, textarea, select, [contenteditable]")) return;
  if (isHorizontalScrollTarget(event.target)) return;
  switch (event.key) {
    case "ArrowLeft":
      showSlide(activeSlideIndex - 1);
      break;
    case "ArrowRight":
      showSlide(activeSlideIndex + 1);
      break;
    default:
      return;
  }
  event.preventDefault();
}

/** Applies the view requested by a pasted or edited hash, including section links. */
function onHashChange() {
  if (!location.hash) {
    setSlidesView(true);
    return;
  }
  if (location.hash === ARTICLE_HASH) {
    setSlidesView(false);
    return;
  }
  const target = getHashTarget();
  if (!isInsideContent(target)) return;
  setSlidesView(false);
  target.scrollIntoView();
}

/** Wires the view switch, slide controls, keyboard, and hash handling. */
function addSlideListeners() {
  document.querySelector(SLIDE_VIEW_SLIDES_SELECTOR).addEventListener("click", onSlidesButtonClicked);
  document.querySelector(SLIDE_VIEW_ARTICLE_SELECTOR).addEventListener("click", onArticleButtonClicked);
  document.querySelector(SLIDE_PREVIOUS_SELECTOR).addEventListener("click", onPreviousSlideClicked);
  document.querySelector(SLIDE_NEXT_SELECTOR).addEventListener("click", onNextSlideClicked);
  document.addEventListener("keydown", onDocumentKeyDown);
  addEventListener("hashchange", onHashChange);
}

/** Builds the slide stage when the post has enough sections to page through. */
function initializeSlides() {
  const content = document.querySelector(CONTENT_SELECTOR);
  const controls = document.querySelector(SLIDE_CONTROLS_SELECTOR);
  if (!content || !controls) return;
  const sections = groupContentIntoSections(content);
  if (sections.length < 2) return;
  slideSections = sections.map((nodes) => buildSlideSection(nodes));
  controls.hidden = false;
  addSlideListeners();
  applyInitialView();
}

initializeSlides();
