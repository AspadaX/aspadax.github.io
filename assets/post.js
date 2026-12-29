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
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const DIAGRAM_SETTLE_TIMEOUT_MS = 10000;
const CONTENT_SELECTOR = ".post-content";
const FULL_TEXT_CLASS = "full-text";
const FULL_TEXT_SELECTOR = `.${FULL_TEXT_CLASS}`;
const PRESENT_BAR_SELECTOR = "[data-present-bar]";
const PRESENT_TOGGLE_SELECTOR = "[data-present-toggle]";
const PRESENT_PREVIOUS_SELECTOR = "[data-present-prev]";
const PRESENT_NEXT_SELECTOR = "[data-present-next]";
const PRESENT_EXIT_SELECTOR = "[data-present-exit]";
const FULL_TEXT_TOGGLE_SELECTOR = "[data-fulltext-toggle]";

let slidePanels = [];
let currentPanelIndex = 0;
let diagramLayoutObserver = null;
let slideCounterElement = null;
let presentCounterElement = null;
let fullTextToggleElement = null;

/** Reports whether the body is currently in Present mode. */
function isPresenting() {
  return document.body.classList.contains(PRESENTING_BODY_CLASS);
}

/** Reports whether a node is a visual the slide media column should show. */
function isVisualNode(node) {
  if (node.matches("figure, pre, table, img, .diagram, .language-mermaid")) return true;
  // Rouge wraps code blocks in a div, so a block counts when it contains one.
  return Boolean(node.querySelector("pre, img, code.language-mermaid"));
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

/** Builds the sticky visual column: numbered eyebrow, title, then the media. */
function buildVisualColumn(section, panelIndex, visualNodes) {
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
  for (const node of visualNodes) mediaColumn.append(node);
  visualColumn.append(mediaColumn);
  return visualColumn;
}

/** Builds the text column: slide copy over the initially hidden full text. */
function buildTextColumn(parts) {
  const textColumn = document.createElement("div");
  textColumn.className = "slide-text";
  const copyColumn = document.createElement("div");
  copyColumn.className = "slide-copy";
  for (const node of parts.copyNodes) copyColumn.append(node);
  textColumn.append(copyColumn);
  if (parts.fullTextNodes.length > 0) {
    const fullTextColumn = document.createElement("div");
    fullTextColumn.className = FULL_TEXT_CLASS;
    fullTextColumn.hidden = true;
    const fullTextLabel = document.createElement("p");
    fullTextLabel.className = "full-text-label";
    fullTextLabel.textContent = "Full text";
    fullTextColumn.append(fullTextLabel);
    for (const node of parts.fullTextNodes) fullTextColumn.append(node);
    textColumn.append(fullTextColumn);
  }
  return textColumn;
}

/** Builds one slide panel from a section, moving its nodes into place. */
function buildSlidePanel(section, panelIndex) {
  const parts = splitSectionNodes(section.nodes);
  const panel = document.createElement("section");
  panel.className = "slide-panel";
  if (!section.heading) panel.classList.add(INTRO_PANEL_CLASS);
  panel.id = `panel-${panelIndex + 1}`;
  panel.append(buildVisualColumn(section, panelIndex, parts.visualNodes), buildTextColumn(parts));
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

/** Shows one panel in Present mode and pins the view in the hash. */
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
  document.querySelector(PRESENT_BAR_SELECTOR).hidden = false;
  showPresentPanel(panelIndex);
  window.scrollTo(0, 0);
  document.querySelector(PRESENT_NEXT_SELECTOR)?.focus({ preventScroll: true });
}

/** Leaves Present mode, restores focus to its trigger, and rejoins the flow. */
function exitPresentMode() {
  if (!isPresenting()) return;
  document.body.classList.remove(PRESENTING_BODY_CLASS);
  document.querySelector(PRESENT_BAR_SELECTOR).hidden = true;
  slidePanels[currentPanelIndex]?.scrollIntoView({ behavior: "auto" });
  document.querySelector(PRESENT_TOGGLE_SELECTOR)?.focus({ preventScroll: true });
}

/** Toggles the full text beside the visuals; Off is the default on every load. */
function setFullTextEnabled(enabled) {
  if (enabled) exitPresentMode();
  for (const fullText of document.querySelectorAll(FULL_TEXT_SELECTOR)) fullText.hidden = !enabled;
  if (fullTextToggleElement) {
    fullTextToggleElement.textContent = enabled ? "Side by side" : "Off";
    fullTextToggleElement.setAttribute("aria-pressed", String(enabled));
  }
}

/** Returns the hash-named element (panel or heading), or null when there is none. */
function getElementFromHash() {
  if (!location.hash || location.hash === FULL_TEXT_HASH) return null;
  return document.getElementById(decodeURIComponent(location.hash.slice(1)));
}

/** Scrolls the hash target into view, opening full text when it hides the target. */
function scrollToCurrentHash() {
  const target = getElementFromHash();
  if (!target) return;
  if (target.closest(FULL_TEXT_SELECTOR)) setFullTextEnabled(true);
  const panel = target.closest(".slide-panel");
  const panelIndex = panel ? slidePanels.indexOf(panel) : -1;
  if (panelIndex >= 0) currentPanelIndex = panelIndex;
  target.scrollIntoView();
  syncSlideCounters();
}

/** Keeps the counter and Present start synced with the panel being read. */
function onSlideScroll() {
  if (isPresenting()) return;
  const readingLine = window.scrollY + window.innerHeight / 2;
  let nextPanelIndex = currentPanelIndex;
  for (const [index, panel] of slidePanels.entries()) {
    if (panel.offsetTop <= readingLine) nextPanelIndex = index;
  }
  if (nextPanelIndex === currentPanelIndex) return;
  currentPanelIndex = nextPanelIndex;
  syncSlideCounters();
}

/** Reports whether every diagram Mermaid owns has rendered its SVG. */
function areDiagramsSettled() {
  const diagrams = document.querySelectorAll(".diagram.mermaid");
  if (diagrams.length === 0) return false;
  for (const diagram of diagrams) {
    if (!diagram.querySelector("svg") && !diagram.hasAttribute("data-processed")) return false;
  }
  return true;
}

/** Stops watching diagram renders; they will no longer shift the panels. */
function disconnectDiagramObserver() {
  diagramLayoutObserver?.disconnect();
  diagramLayoutObserver = null;
}

/** Re-aligns the hash target, then stops watching even if a diagram never settles. */
function onDiagramSettleTimeout() {
  if (!diagramLayoutObserver) return;
  scrollToCurrentHash();
  disconnectDiagramObserver();
}

/** Re-aligns the hash target after a diagram render shifts the panels. */
function onDiagramMutation() {
  scrollToCurrentHash();
  if (areDiagramsSettled()) disconnectDiagramObserver();
}

/** Watches for Mermaid renders, which grow panels after the initial scroll. */
function observeDiagramLayoutShift() {
  const content = document.querySelector(CONTENT_SELECTOR);
  if (!content || !content.querySelector("code.language-mermaid")) return;
  diagramLayoutObserver = new MutationObserver(onDiagramMutation);
  diagramLayoutObserver.observe(content, { childList: true, subtree: true });
  setTimeout(onDiagramSettleTimeout, DIAGRAM_SETTLE_TIMEOUT_MS);
}

/** Handles Present-mode keys; ordinary scrolling keeps the browser's keys. */
function onSlideKeyDown(event) {
  if (!isPresenting()) return;
  // A focused button already activates on Space; advancing here would double it.
  if (event.key === " " && event.target.closest("button, a")) return;
  switch (event.key) {
    case "ArrowRight":
    case "PageDown":
    case " ":
      showPresentPanel(currentPanelIndex + 1);
      break;
    case "ArrowLeft":
    case "PageUp":
      showPresentPanel(currentPanelIndex - 1);
      break;
    case "Home":
      showPresentPanel(0);
      break;
    case "End":
      showPresentPanel(slidePanels.length - 1);
      break;
    case "Escape":
      exitPresentMode();
      break;
    default:
      return;
  }
  event.preventDefault();
}

/** Enters Present mode at the panel the reader is currently on. */
function onPresentToggleClicked() {
  enterPresentMode(currentPanelIndex);
}

/** Shows the previous panel in Present mode. */
function onPresentPreviousClicked() {
  showPresentPanel(currentPanelIndex - 1);
}

/** Shows the next panel in Present mode. */
function onPresentNextClicked() {
  showPresentPanel(currentPanelIndex + 1);
}

/** Flips the full-text toggle between Off and Side by side. */
function onFullTextToggleClicked() {
  setFullTextEnabled(fullTextToggleElement.getAttribute("aria-pressed") !== "true");
}

/** Applies a new hash: full text on, or its target panel/heading in view. */
function onHashChange() {
  if (location.hash === FULL_TEXT_HASH) { setFullTextEnabled(true); return; }
  if (!isPresenting()) scrollToCurrentHash();
}

/** Re-aligns the hash target on load; diagram renders keep re-aligning until settled. */
function onSlidesLoad() {
  scrollToCurrentHash();
}

/** Wires the slide controls, Present bar, keyboard, and hash navigation. */
function addSlideListeners() {
  document.querySelector(PRESENT_TOGGLE_SELECTOR).addEventListener("click", onPresentToggleClicked);
  document.querySelector(PRESENT_PREVIOUS_SELECTOR).addEventListener("click", onPresentPreviousClicked);
  document.querySelector(PRESENT_NEXT_SELECTOR).addEventListener("click", onPresentNextClicked);
  document.querySelector(PRESENT_EXIT_SELECTOR).addEventListener("click", onPresentExitClicked);
  fullTextToggleElement.addEventListener("click", onFullTextToggleClicked);
  document.addEventListener("keydown", onSlideKeyDown);
  addEventListener("scroll", onSlideScroll, { passive: true });
  addEventListener("load", onSlidesLoad);
  addEventListener("hashchange", onHashChange);
}

/** Leaves Present mode from its Exit button. */
function onPresentExitClicked() {
  exitPresentMode();
}

/** Panelizes the post when the layout rendered slide controls, then applies the hash. */
function buildSlidesIfContentExists() {
  const content = document.querySelector(CONTENT_SELECTOR);
  const controls = document.querySelector("[data-slide-controls]");
  if (!content || !controls) return;
  slidePanels = buildSlidePanels(content);
  if (slidePanels.length < 2) return;
  document.body.classList.add(SLIDES_BODY_CLASS);
  slideCounterElement = document.querySelector("[data-slide-counter]");
  presentCounterElement = document.querySelector("[data-present-counter]");
  fullTextToggleElement = document.querySelector(FULL_TEXT_TOGGLE_SELECTOR);
  controls.hidden = false;
  addSlideListeners();
  observeDiagramLayoutShift();
  syncSlideCounters();
  if (location.hash === FULL_TEXT_HASH) setFullTextEnabled(true);
  scrollToCurrentHash();
}

buildSlidesIfContentExists();
