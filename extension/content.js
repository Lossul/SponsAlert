(() => {
  console.info("[SponsAlert] content script loaded", window.location.href);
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

  const STORAGE_KEY = "sponsalert_settings";
  const SITE = window.location.hostname.includes("linkedin") ? "linkedin" : "indeed";

  const state = {
    enabled: true,
    keywords: DEFAULT_KEYWORDS,
    matchMode: "phrase",
    matchers: [],
    initialized: false
  };

  const SELECTORS = {
    linkedin: [
      "li.jobs-search-results__list-item",
      ".jobs-search-results__list-item",
      "li.scaffold-layout__list-item",
      ".job-card-container",
      ".job-card-container--clickable"
    ],
    indeed: [
      "#mosaic-provider-jobcards .job_seen_beacon",
      ".job_seen_beacon",
      "a.tapItem",
      ".tapItem",
      ".slider_item",
      "div.jobsearch-ResultsList > li",
      ".resultContent"
    ]
  };

  const DETAIL_SELECTORS = {
    linkedin: [
      ".jobs-description-content__text",
      ".jobs-description__content",
      ".jobs-box__html-content",
      ".jobs-details-top-card",
      ".jobs-unified-top-card",
      ".jobs-details__main-content",
      ".jobs-search__job-details"
    ],
    indeed: [
      "#jobsearch-ViewjobPaneWrapper",
      "#jobsearch-ViewJobPane",
      ".jobsearch-JobComponent",
      "#jobDescriptionText"
    ]
  };

  const ACTIVE_SELECTORS = {
    linkedin: [
      "li.jobs-search-results__list-item--active",
      ".job-card-container--active",
      ".jobs-search-results__list-item.active"
    ],
    indeed: [
      ".job_seen_beacon[data-jk].tapItem",
      ".jobsearch-SerpJobCard.selected"
    ]
  };

  const EXPAND_SELECTORS = {
    linkedin: [
      "button.inline-show-more-text__button",
      "button.show-more-less-html__button",
      "button[aria-expanded='false']",
      "[role='button'][aria-expanded='false']"
    ],
    indeed: [
      "button[aria-expanded='false'][data-testid='view-more']",
      "button[aria-expanded='false']",
      "[role='button'][aria-expanded='false']"
    ]
  };
  function getDefaultSettings() {
    return {
      keywords: DEFAULT_KEYWORDS,
      enableLinkedIn: true,
      enableIndeed: true,
      matchMode: "phrase"
    };
  }

  function normalizeKeywords(list) {
    return list
      .map((k) => k.trim())
      .filter((k) => k.length > 0);
  }

  function hydrateSettings(settings) {
    const keywords = Array.isArray(settings.keywords)
      ? settings.keywords
      : DEFAULT_KEYWORDS;

    const enabled = SITE === "linkedin" ? settings.enableLinkedIn : settings.enableIndeed;

    state.keywords = normalizeKeywords(keywords);
    state.enabled = Boolean(enabled);
    state.matchMode = settings.matchMode === "regex" ? "regex" : "phrase";
    state.matchers = buildMatchers(state.matchMode, state.keywords);
    state.initialized = true;
  }

  function buildMatchers(mode, keywords) {
    if (mode === "regex") {
      return keywords
        .map((pattern) => {
          try {
            return new RegExp(pattern, "i");
          } catch (error) {
            return null;
          }
        })
        .filter(Boolean);
    }

    return keywords.map((keyword) => keyword.toLowerCase());
  }

  function ensureStyles() {
    if (document.getElementById("sponsalert-styles")) return;

    const style = document.createElement("style");
    style.id = "sponsalert-styles";
    style.textContent = `
      .sponsalert-flagged {
        opacity: 0.55 !important;
        transition: opacity 0.2s ease;
      }
      .sponsalert-badge {
        position: absolute;
        top: 8px;
        right: 8px;
        z-index: 9999;
        background: #b91c1c;
        color: #fff;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.2px;
        padding: 2px 8px;
        border-radius: 999px;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
        text-transform: uppercase;
      }
    `;
    document.head.appendChild(style);
  }

  function keywordHit(text) {
    if (!state.matchers.length) return false;

    if (state.matchMode === "regex") {
      return state.matchers.some((regex) => regex.test(text));
    }

    const normalized = text.toLowerCase().replace(/\s+/g, " ");
    return state.matchers.some((kw) => normalized.includes(kw));
  }

  function decorateCard(card) {
    if (card.dataset.sponsalertFlagged === "true") return;

    const computed = window.getComputedStyle(card);
    if (computed.position === "static") {
      card.style.position = "relative";
    }

    const badge = document.createElement("span");
    badge.className = "sponsalert-badge";
    badge.textContent = "Spons Alert";
    badge.style.pointerEvents = "none";

    card.classList.add("sponsalert-flagged");
    card.dataset.sponsalertFlagged = "true";

    card.appendChild(badge);
  }

  function clearCard(card) {
    if (!card.dataset.sponsalertFlagged) return;
    card.classList.remove("sponsalert-flagged");
    delete card.dataset.sponsalertFlagged;
    const badge = card.querySelector(".sponsalert-badge");
    if (badge) badge.remove();
  }

  function scanCard(card) {
    if (!card || !(card instanceof HTMLElement)) return;

    const text = card.innerText || "";
    if (text.trim().length === 0) return;

    if (keywordHit(text)) {
      decorateCard(card);
    } else {
      clearCard(card);
    }
  }

  function getCards() {
    const selectors = SELECTORS[SITE] || [];
    const cards = new Set();

    selectors.forEach((selector) => {
      document.querySelectorAll(selector).forEach((el) => cards.add(el));
    });

    if (cards.size === 0) {
      document.querySelectorAll("[role='listitem']").forEach((el) => cards.add(el));
    }

    return Array.from(cards);
  }

  function getDetailNodes() {
    const detailSelectors = DETAIL_SELECTORS[SITE] || [];
    const nodes = new Set();

    detailSelectors.forEach((selector) => {
      document.querySelectorAll(selector).forEach((el) => nodes.add(el));
    });

    return Array.from(nodes);
  }

  function getActiveCard() {
    const selectors = ACTIVE_SELECTORS[SITE] || [];
    for (const selector of selectors) {
      const match = document.querySelector(selector);
      if (match) return match;
    }
    return null;
  }

  function getExpandButtons() {
    const selectors = EXPAND_SELECTORS[SITE] || [];
    const detailNodes = getDetailNodes();
    const roots = detailNodes.length > 0 ? detailNodes : [];
    const buttons = new Set();

    roots.forEach((root) => {
      selectors.forEach((selector) => {
        if (root.matches && root.matches(selector)) {
          buttons.add(root);
        }
        root.querySelectorAll(selector).forEach((el) => buttons.add(el));
      });
    });

    return Array.from(buttons);
  }

  function shouldExpand(button) {
    if (!button || !button.getAttribute) return false;
    if (button.dataset.sponsalertClicked === "true") return false;

    const ariaExpanded = button.getAttribute("aria-expanded");
    if (ariaExpanded === "true") return false;

    const className = button.className || "";
    if (/show-more|inline-show-more|more-less/i.test(className)) return true;

    const text = (button.textContent || "").toLowerCase().replace(/\s+/g, " ");
    const label = (button.getAttribute("aria-label") || "").toLowerCase();
    return (
      text.includes("more") ||
      text.includes("show more") ||
      text.includes("see more") ||
      text.includes("read more") ||
      label.includes("more")
    );
  }

  function expandDescription() {
    const buttons = getExpandButtons();
    buttons.forEach((button) => {
      if (shouldExpand(button)) {
        button.dataset.sponsalertClicked = "true";
        button.click();
      }
    });
  }

  function scanAll() {
    const cards = getCards();
    const detailNodes = getDetailNodes();

    if (!state.enabled) {
      cards.forEach(clearCard);
      detailNodes.forEach(clearCard);
      return;
    }

    ensureStyles();
    if (detailNodes.length > 0) {
      expandDescription();
    }
    cards.forEach(scanCard);

    if (detailNodes.length > 0) {
      const detailText = detailNodes.map((node) => node.innerText || "").join(" ");
      if (detailText.trim().length > 0 && keywordHit(detailText)) {
        detailNodes.forEach(decorateCard);
        const activeCard = getActiveCard();
        if (activeCard) decorateCard(activeCard);
      } else {
        detailNodes.forEach(clearCard);
      }
    }
  }

  function debounce(fn, delay) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  const debouncedScan = debounce(scanAll, 300);

  function startObserver() {
    const observer = new MutationObserver(() => debouncedScan());
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function init() {
    chrome.storage.sync.get([STORAGE_KEY], (result) => {
      const settings = result[STORAGE_KEY] || getDefaultSettings();
      hydrateSettings(settings);
      scanAll();
      startObserver();
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync") return;
      if (!changes[STORAGE_KEY]) return;

      hydrateSettings(changes[STORAGE_KEY].newValue || getDefaultSettings());
      scanAll();
    });
  }

  init();
})();
