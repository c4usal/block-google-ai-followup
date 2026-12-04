const checkbox = document.getElementById("enabled");
const status = document.getElementById("status");

function render(enabled) {
  checkbox.checked = enabled;
  status.textContent = enabled
    ? "Protecting AI Mode conversations"
    : "Paused — follow-ups are allowed";
}

async function init() {
  const { enabled } = await chrome.runtime.sendMessage({ type: "getEnabled" });
  render(enabled !== false);
}

checkbox.addEventListener("change", async () => {
  const enabled = checkbox.checked;
  const response = await chrome.runtime.sendMessage({
    type: "setEnabled",
    enabled
  });
  render(response?.enabled !== false);
});

init();
