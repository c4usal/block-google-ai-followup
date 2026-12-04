(() => {
  const BANNER_ID = "bgaf-followup-banner";
  const LOCKED_ATTR = "data-bgaf-locked";
  let enabled = true;
  let locked = false;
  let observer = null;

  function isAiModePage() {
    const params = new URLSearchParams(location.search);
    if (params.get("udm") === "50") return true;
    if (/\/ai\/?$/i.test(location.pathname) || location.pathname.startsWith("/ai/")) {
      return true;
    }
    // AI Mode tab selected
    const aiTab = document.querySelector(
      'a[href*="udm=50"][aria-current="page"], a[aria-current="page"][href*="udm=50"]'
    );
    if (aiTab) return true;
    // Conversation chrome present
    if (document.querySelector('[data-subtree="aimc"]')) return true;
    if (document.querySelector('textarea[aria-label="Ask anything"], textarea[placeholder="Ask anything"]')) {
      return Boolean(
        document.querySelector('[aria-label*="AI Mode"], [href*="udm=50"]') ||
          document.querySelector('h1, h2, [role="heading"]')
      );
    }
    return false;
  }

  function hasCompletedFirstAnswer() {
    const turns = document.querySelectorAll('[data-subtree="aimc"]');
    if (!turns.length) return false;
    // Prefer explicit completion marker on a turn
    for (const turn of turns) {
      if (turn.getAttribute("data-complete") === "true") return true;
      if (turn.querySelector('[data-complete="true"]')) return true;
    }
    // Fallback: turn has substantial answer text
    for (const turn of turns) {
      const text = (turn.innerText || "").trim();
      if (text.length > 80) return true;
    }
    return false;
  }

  function findAskInputs() {
    return Array.from(
      document.querySelectorAll(
        'textarea[aria-label="Ask anything"], textarea[placeholder="Ask anything"], textarea[aria-label*="Ask anything" i]'
      )
    );
  }

  function findFollowUpChips() {
    return Array.from(
      document.querySelectorAll(
        '[aria-label="Ask about"], [role="button"][aria-label*="Ask about" i], .qK3bcf'
      )
    );
  }

  function findComposerButtons() {
    const inputs = findAskInputs();
    const buttons = new Set();
    for (const input of inputs) {
      const root =
        input.closest(".UAbVe, .y4VEUd, form, [jscontroller]") ||
        input.parentElement?.parentElement?.parentElement?.parentElement;
      if (!root) continue;
      root
        .querySelectorAll(
          'button[aria-label="Microphone"], button[aria-label*="Microphone" i], button[aria-label*="Add files" i], button[aria-label*="Send" i], button[aria-label*="Submit" i]'
        )
        .forEach((btn) => buttons.add(btn));
    }
    return Array.from(buttons);
  }

  function ensureBanner() {
    let banner = document.getElementById(BANNER_ID);
    if (banner) return banner;
    banner = document.createElement("div");
    banner.id = BANNER_ID;
    banner.setAttribute("role", "status");
    banner.innerHTML =
      '<strong>Follow-ups blocked</strong> — You already got one AI Mode answer. Start a <em>New thread</em> for a fresh one-shot question.';
    document.documentElement.appendChild(banner);
    return banner;
  }

  function removeBanner() {
    document.getElementById(BANNER_ID)?.remove();
  }

  function lockElement(el) {
    if (!el || el.getAttribute(LOCKED_ATTR) === "1") return;
    el.setAttribute(LOCKED_ATTR, "1");
    if ("disabled" in el) {
      el.dataset.bgafWasDisabled = el.disabled ? "1" : "0";
      el.disabled = true;
    }
    if (el.isContentEditable) {
      el.dataset.bgafWasEditable = "1";
      el.contentEditable = "false";
    }
    el.setAttribute("aria-disabled", "true");
    el.tabIndex = -1;
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      el.blur();
      el.value = "";
      el.placeholder = "Follow-ups blocked — start a New thread instead";
      el.setAttribute("readonly", "readonly");
    }
  }

  function unlockElement(el) {
    if (!el || el.getAttribute(LOCKED_ATTR) !== "1") return;
    el.removeAttribute(LOCKED_ATTR);
    if ("disabled" in el && el.dataset.bgafWasDisabled !== undefined) {
      el.disabled = el.dataset.bgafWasDisabled === "1";
      delete el.dataset.bgafWasDisabled;
    }
    if (el.dataset.bgafWasEditable === "1") {
      el.contentEditable = "true";
      delete el.dataset.bgafWasEditable;
    }
    el.removeAttribute("aria-disabled");
    el.removeAttribute("tabindex");
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      el.removeAttribute("readonly");
      if (el.getAttribute("aria-label") === "Ask anything" || el.placeholder?.includes("Follow-ups blocked")) {
        el.placeholder = "Ask anything";
      }
    }
  }

  function applyLock() {
    locked = true;
    ensureBanner();
    findAskInputs().forEach(lockElement);
    findComposerButtons().forEach(lockElement);
    findFollowUpChips().forEach((chip) => {
      lockElement(chip);
      chip.classList.add("bgaf-hidden-chip");
    });
  }

  function clearLock() {
    locked = false;
    removeBanner();
    document.querySelectorAll(`[${LOCKED_ATTR}="1"]`).forEach(unlockElement);
    document.querySelectorAll(".bgaf-hidden-chip").forEach((el) => el.classList.remove("bgaf-hidden-chip"));
  }

  function syncLockState() {
    if (!enabled || !isAiModePage()) {
      if (locked) clearLock();
      return;
    }
    if (hasCompletedFirstAnswer()) {
      applyLock();
    } else if (locked) {
      clearLock();
    }
  }

  function blockEvent(event) {
    if (!enabled || !locked) return;
    const target = event.target;
    if (!(target instanceof Element)) return;

    const inAsk =
      target.closest('textarea[aria-label="Ask anything"], textarea[placeholder*="Ask anything"], textarea[placeholder*="Follow-ups blocked"]') ||
      target.closest('[aria-label="Ask about"], .qK3bcf, .bgaf-hidden-chip');
    const micOrSend = target.closest(
      'button[aria-label="Microphone"], button[aria-label*="Microphone" i], button[aria-label*="Send" i]'
    );

    if (!inAsk && !micOrSend) return;

    // Allow New thread / navigation controls
    if (target.closest('button[aria-label*="New thread" i], a[href*="udm=50"]')) return;

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    ensureBanner();
  }

  function postEnabledToPage() {
    window.postMessage({ source: "bgaf-extension", type: "setEnabled", enabled }, "*");
  }

  function injectPageGuard() {
    if (document.documentElement?.dataset.bgafGuard === "1") {
      postEnabledToPage();
      return;
    }
    const script = document.createElement("script");
    script.src = chrome.runtime.getURL("page-guard.js");
    script.async = false;
    script.onload = () => {
      script.remove();
      postEnabledToPage();
    };
    const root = document.documentElement || document.head || document.documentElement;
    if (!root) return;
    root.appendChild(script);
    if (document.documentElement) {
      document.documentElement.dataset.bgafGuard = "1";
    }
  }

  function startObserver() {
    if (observer) return;
    observer = new MutationObserver(() => {
      syncLockState();
    });
    const start = () => {
      if (!document.documentElement) return;
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["data-complete", "data-subtree", "aria-label", "placeholder"]
      });
      syncLockState();
    };
    if (document.documentElement) start();
    else document.addEventListener("DOMContentLoaded", start, { once: true });
  }

  function onKeyDown(event) {
    if (!enabled || !locked) return;
    if (event.key !== "Enter") return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (
      target.matches(
        'textarea[aria-label="Ask anything"], textarea[placeholder*="Ask anything"], textarea[placeholder*="Follow-ups blocked"]'
      )
    ) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      ensureBanner();
    }
  }

  async function loadEnabled() {
    try {
      const response = await chrome.runtime.sendMessage({ type: "getEnabled" });
      enabled = response?.enabled !== false;
    } catch {
      enabled = true;
    }
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync" || !changes.enabled) return;
    enabled = changes.enabled.newValue !== false;
    postEnabledToPage();
    syncLockState();
  });

  injectPageGuard();
  loadEnabled().then(() => {
    postEnabledToPage();
    startObserver();
    syncLockState();
  });

  document.addEventListener("click", blockEvent, true);
  document.addEventListener("pointerdown", blockEvent, true);
  document.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("submit", blockEvent, true);

  // SPA navigations inside Google Search
  let lastHref = location.href;
  setInterval(() => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      syncLockState();
    } else if (enabled) {
      syncLockState();
    }
  }, 800);
})();
