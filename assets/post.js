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
