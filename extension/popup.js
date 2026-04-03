const STORAGE_KEY = "sponsalert_settings";

const DEFAULT_KEYWORDS = [
  "clearance",
  "citizen only",
  "citizens only",
  "us citizen",
  "u.s. citizen",
  "us citizenship",
  "u.s. citizenship",
  "citizenship required",
  "us person",
  "u.s. person",
  "us persons",
  "must be authorized",
  "authorized to work",
  "must have work authorization",
  "work authorization required",
  "permanent resident",
  "permanent residency required",
  "green card required",
  "gc required",
  "no sponsorship",
  "no sponsorship available",
  "sponsorship not available",
  "sponsorship unavailable",
  "does not sponsor",
  "will not sponsor",
  "cannot sponsor",
  "unable to sponsor",
  "no visa",
  "no visa sponsorship",
  "no h1b",
  "no h-1b",
  "h1b not available",
  "h-1b not available",
  "itar",
  "export control",
  "security clearance",
  "secret clearance",
  "top secret",
  "ts/sci",
  "public trust"
];

const elements = {
  toggleLinkedIn: document.getElementById("toggle-linkedin"),
  toggleIndeed: document.getElementById("toggle-indeed"),
  matchMode: document.getElementById("match-mode"),
  keywords: document.getElementById("keywords"),
  keywordCount: document.getElementById("keyword-count"),
  save: document.getElementById("save"),
  status: document.getElementById("status")
};

function getDefaultSettings() {
  return {
    keywords: DEFAULT_KEYWORDS,
    enableLinkedIn: true,
    enableIndeed: true,
    matchMode: "phrase"
  };
}

function normalizeKeywords(raw) {
  return raw
    .split(/\n|,/g)
    .map((keyword) => keyword.trim())
    .filter((keyword) => keyword.length > 0);
}

function renderKeywordCount(count) {
  elements.keywordCount.textContent = `${count} words`;
}

function loadSettings() {
  chrome.storage.sync.get([STORAGE_KEY], (result) => {
    const settings = result[STORAGE_KEY] || getDefaultSettings();

    elements.toggleLinkedIn.checked = settings.enableLinkedIn !== false;
    elements.toggleIndeed.checked = settings.enableIndeed !== false;
    elements.matchMode.value = settings.matchMode === "regex" ? "regex" : "phrase";
    elements.keywords.value = (settings.keywords || DEFAULT_KEYWORDS).join("\n");

    renderKeywordCount(normalizeKeywords(elements.keywords.value).length);
  });
}

function saveSettings() {
  const keywords = normalizeKeywords(elements.keywords.value);
  const settings = {
    keywords: keywords.length > 0 ? keywords : DEFAULT_KEYWORDS,
    enableLinkedIn: elements.toggleLinkedIn.checked,
    enableIndeed: elements.toggleIndeed.checked,
    matchMode: elements.matchMode.value === "regex" ? "regex" : "phrase"
  };

  chrome.storage.sync.set({ [STORAGE_KEY]: settings }, () => {
    elements.status.textContent = "Saved.";
    renderKeywordCount(settings.keywords.length);
    setTimeout(() => {
      elements.status.textContent = "";
    }, 1600);
  });
}

function init() {
  loadSettings();

  elements.keywords.addEventListener("input", () => {
    renderKeywordCount(normalizeKeywords(elements.keywords.value).length);
  });

  elements.save.addEventListener("click", saveSettings);
}

document.addEventListener("DOMContentLoaded", init);
