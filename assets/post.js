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

// Slides: panelize the article by its existing `##` sections. Panels reuse the
// article's own nodes — visuals move to the media column, the first paragraph
// and list become the slide copy, and everything else stays one click away as
// full text (off by default). Nodes are moved, never cloned, so Mermaid/SVG
// ids stay unique and the source page already carries the full text.
const SLIDES_BODY_CLASS = "has-slides";
const PRESENTING_BODY_CLASS = "is-presenting";
const ACTIVE_PANEL_CLASS = "is-active";
const INTRO_PANEL_CLASS = "slide-panel-intro";
const MAX_VISUAL_NODES_PER_PANEL = 2;
const FULL_TEXT_HASH = "#full-text";
const PANEL_HASH_PATTERN = /^#panel-(\d+)$/;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

let slidePanels = [];
let currentPanelIndex = 0;
let slideCounterElement = null;
let presentCounterElement = null;
let fullTextToggleElement = null;

/** Reports whether a node is a visual the slide media column should show. */
function isVisualNode(node) {
  if (node.matches("figure, pre, table, img, .diagram, .language-mermaid")) return true;
  return Boolean(node.querySelector("img, code.language-mermaid"));
}

/** Splits one section's nodes into media, slide copy, and remaining full text. */
function splitSectionNodes(nodes) {
  const visualNodes = [];
  const copyNodes = [];
  const fullTextNodes = [];
  let paragraphCopied = false;
  let listCopied = false;
  for (const node of nodes) {
    const visualNode = node.tagName === "BLOCKQUOTE" || isVisualNode(node);
    if (visualNode) {
      (visualNodes.length < MAX_VISUAL_NODES_PER_PANEL ? visualNodes : fullTextNodes).push(node);
      continue;
    }
    if (!paragraphCopied && node.tagName === "P") { paragraphCopied = true; copyNodes.push(node); continue; }
    if (!listCopied && (node.tagName === "UL" || node.tagName === "OL")) { listCopied = true; copyNodes.push(node); continue; }
    fullTextNodes.push(node);
  }
  return { visualNodes, copyNodes, fullTextNodes };
}

/** Groups the content's children under their `##` headings, in order. */
function getContentSections(content) {
  const sections = [{ heading: null, nodes: [] }];
  for (const node of [...content.children]) {
    if (node.tagName === "H2") sections.push({ heading: node, nodes: [] });
    if (node.tagName !== "H2") sections[sections.length - 1].nodes.push(node);
  }
  return sections.filter((section) => section.heading || section.nodes.length > 0);
}

/** Builds one slide panel from a section, moving its nodes into place. */
function buildSlidePanel(section, panelIndex) {
  const parts = splitSectionNodes(section.nodes);
  const panel = document.createElement("section");
  panel.className = "slide-panel";
  if (!section.heading) panel.classList.add(INTRO_PANEL_CLASS);
  panel.id = `panel-${panelIndex + 1}`;

  const visualColumn = document.createElement("div");
  visualColumn.className = "slide-visual";
  const eyebrow = document.createElement("p");
  eyebrow.className = "slide-eyebrow";
  const eyebrowLink = document.createElement("a");
  eyebrowLink.href = `#panel-${panelIndex + 1}`;
  eyebrowLink.textContent = String(panelIndex + 1).padStart(2, "0");
  eyebrow.append(eyebrowLink);
  visualColumn.append(eyebrow);
  if (section.heading) visualColumn.append(section.heading);
  const mediaColumn = document.createElement("div");
  mediaColumn.className = "slide-media";
  for (const node of parts.visualNodes) mediaColumn.append(node);
  visualColumn.append(mediaColumn);

  const textColumn = document.createElement("div");
  textColumn.className = "slide-text";
  const copyColumn = document.createElement("div");
  copyColumn.className = "slide-copy";
  for (const node of parts.copyNodes) copyColumn.append(node);
  textColumn.append(copyColumn);
  if (parts.fullTextNodes.length > 0) {
    const fullTextColumn = document.createElement("div");
    fullTextColumn.className = "full-text";
    fullTextColumn.hidden = true;
    const fullTextLabel = document.createElement("p");
    fullTextLabel.className = "full-text-label";
    fullTextLabel.textContent = "Full text";
    fullTextColumn.append(fullTextLabel);
    for (const node of parts.fullTextNodes) fullTextColumn.append(node);
    textColumn.append(fullTextColumn);
  }

  panel.append(visualColumn, textColumn);
  return panel;
}

/** Replaces the article content with slide panels built from its sections. */
function buildSlidePanels(content) {
  const sections = getContentSections(content);
  if (sections.length < 2) return [];
  const panels = sections.map((section, index) => buildSlidePanel(section, index));
  content.replaceChildren(...panels);
  return panels;
}

/** Updates every slide counter to the current panel position. */
function syncSlideCounters() {
  const counterText = `${currentPanelIndex + 1} / ${slidePanels.length}`;
  if (slideCounterElement) slideCounterElement.textContent = counterText;
  if (presentCounterElement) presentCounterElement.textContent = counterText;
}

/** Shows one panel in Present mode and pins the exact commit of the view in the hash. */
function showPresentPanel(panelIndex) {
  currentPanelIndex = Math.max(0, Math.min(slidePanels.length - 1, panelIndex));
  for (const [index, panel] of slidePanels.entries()) {
    panel.classList.toggle(ACTIVE_PANEL_CLASS, index === currentPanelIndex);
  }
  syncSlideCounters();
  history.replaceState(null, "", `#panel-${currentPanelIndex + 1}`);
}

/** Enters Present mode at the given panel, forcing the compact slide view. */
function enterPresentMode(panelIndex) {
  setFullTextEnabled(false);
  document.body.classList.add(PRESENTING_BODY_CLASS);
  document.querySelector("[data-present-bar]").hidden = false;
  showPresentPanel(panelIndex);
  window.scrollTo(0, 0);
}

/** Leaves Present mode and scrolls the current panel back into the reading flow. */
function exitPresentMode() {
  if (!document.body.classList.contains(PRESENTING_BODY_CLASS)) return;
  document.body.classList.remove(PRESENTING_BODY_CLASS);
  document.querySelector("[data-present-bar]").hidden = true;
  slidePanels[currentPanelIndex]?.scrollIntoView({ behavior: "auto" });
}

/** Toggles the full text beside the visuals; Off is the default on every load. */
function setFullTextEnabled(enabled) {
  if (enabled) exitPresentMode();
  for (const fullText of document.querySelectorAll(".full-text")) fullText.hidden = !enabled;
  if (fullTextToggleElement) {
    fullTextToggleElement.textContent = enabled ? "Side by side" : "Off";
    fullTextToggleElement.setAttribute("aria-pressed", String(enabled));
  }
}

/** Returns the panel index named by the URL hash, or -1 when there is none. */
function getPanelIndexFromHash() {
  const match = location.hash.match(PANEL_HASH_PATTERN);
  if (!match) return -1;
  return Math.min(Number(match[1]) - 1, slidePanels.length - 1);
}

/** Scrolls a panel into view, instantly when the reader prefers reduced motion. */
function scrollToPanel(panelIndex) {
  const behavior = matchMedia(REDUCED_MOTION_QUERY).matches ? "auto" : "smooth";
  slidePanels[panelIndex]?.scrollIntoView({ behavior });
}

/** Handles Present-mode keys; ordinary scrolling keeps the browser's keys. */
function onSlideKeyDown(event) {
  if (!document.body.classList.contains(PRESENTING_BODY_CLASS)) return;
  const actions = {
    ArrowRight: () => showPresentPanel(currentPanelIndex + 1),
    ArrowLeft: () => showPresentPanel(currentPanelIndex - 1),
    PageDown: () => showPresentPanel(currentPanelIndex + 1),
    PageUp: () => showPresentPanel(currentPanelIndex - 1),
    " ": () => showPresentPanel(currentPanelIndex + 1),
    Home: () => showPresentPanel(0),
    End: () => showPresentPanel(slidePanels.length - 1),
    Escape: () => exitPresentMode(),
  };
  const action = actions[event.key];
  if (!action) return;
  event.preventDefault();
  action();
}

/** Wires the slide controls, Present bar, keyboard, and hash navigation. */
function addSlideListeners() {
  document.querySelector("[data-present-toggle]").addEventListener("click", () => enterPresentMode(currentPanelIndex));
  document.querySelector("[data-present-prev]").addEventListener("click", () => showPresentPanel(currentPanelIndex - 1));
  document.querySelector("[data-present-next]").addEventListener("click", () => showPresentPanel(currentPanelIndex + 1));
  document.querySelector("[data-present-exit]").addEventListener("click", () => exitPresentMode());
  fullTextToggleElement.addEventListener("click", () => {
    setFullTextEnabled(fullTextToggleElement.getAttribute("aria-pressed") !== "true");
  });
  document.addEventListener("keydown", onSlideKeyDown);
  // Mermaid renders after panelizing and grows its panels, so a deep link
  // scrolled on script run lands above its panel; re-align once loading settles.
  addEventListener("load", () => {
    const panelIndex = getPanelIndexFromHash();
    if (panelIndex >= 0) slidePanels[panelIndex]?.scrollIntoView();
  });
  addEventListener("hashchange", () => {
    if (location.hash === FULL_TEXT_HASH) { setFullTextEnabled(true); return; }
    const panelIndex = getPanelIndexFromHash();
    if (panelIndex >= 0 && !document.body.classList.contains(PRESENTING_BODY_CLASS)) scrollToPanel(panelIndex);
  });
}

/** Panelizes the post when the layout rendered slide controls, then applies the hash. */
function buildSlidesIfContentExists() {
  const content = document.querySelector(".post-content");
  const controls = document.querySelector("[data-slide-controls]");
  if (!content || !controls) return;
  slidePanels = buildSlidePanels(content);
  if (slidePanels.length < 2) return;
  document.body.classList.add(SLIDES_BODY_CLASS);
  slideCounterElement = document.querySelector("[data-slide-counter]");
  presentCounterElement = document.querySelector("[data-present-counter]");
  fullTextToggleElement = document.querySelector("[data-fulltext-toggle]");
  controls.hidden = false;
  addSlideListeners();
  syncSlideCounters();
  if (location.hash === FULL_TEXT_HASH) setFullTextEnabled(true);
  const panelIndex = getPanelIndexFromHash();
  if (panelIndex >= 0) slidePanels[panelIndex]?.scrollIntoView();
}

buildSlidesIfContentExists();
