const FOLIF_RULE_ID = 1;

const DEFAULT_ENABLED = true;

function followUpBlockRule() {
  return {
    id: FOLIF_RULE_ID,
    priority: 1,
    action: { type: "block" },
    condition: {
      // Google serves follow-up answers through /async/folif
      regexFilter: "^https://([^/]*\\.)?google\\.[^/:]+/async/folif",
      resourceTypes: ["xmlhttprequest", "other", "ping"]
    }
  };
}

async function applyRules(enabled) {
  try {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [FOLIF_RULE_ID],
      addRules: enabled ? [followUpBlockRule()] : []
    });
  } catch (err) {
    console.warn("[Block Google AI Follow-ups] Failed to update DNR rules:", err);
  }
}

async function getEnabled() {
  const { enabled } = await chrome.storage.sync.get({ enabled: DEFAULT_ENABLED });
  return enabled !== false;
}

chrome.runtime.onInstalled.addListener(async () => {
  const enabled = await getEnabled();
  await chrome.storage.sync.set({ enabled });
  await applyRules(enabled);
});

chrome.runtime.onStartup.addListener(async () => {
  await applyRules(await getEnabled());
});

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== "sync" || !changes.enabled) return;
  await applyRules(changes.enabled.newValue !== false);
});

// Keep popup / content scripts in sync
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "getEnabled") {
    getEnabled().then((enabled) => sendResponse({ enabled }));
    return true;
  }
  if (message?.type === "setEnabled") {
    const enabled = message.enabled !== false;
    chrome.storage.sync.set({ enabled }).then(async () => {
      await applyRules(enabled);
      sendResponse({ enabled });
    });
    return true;
  }
  return false;
});
