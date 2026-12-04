(() => {
  if (window.__bgafPageGuardInstalled) return;
  window.__bgafPageGuardInstalled = true;

  let enabled = true;

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== "bgaf-extension") return;
    if (data.type === "setEnabled") {
      enabled = data.enabled !== false;
    }
  });

  function isGoogleHost(hostname) {
    return /(^|\.)google\.[a-z.]+$/i.test(hostname);
  }

  function isFollowUpUrl(url) {
    try {
      const u = typeof url === "string" ? new URL(url, location.href) : new URL(String(url));
      return isGoogleHost(u.hostname) && u.pathname.includes("/async/folif");
    } catch {
      return false;
    }
  }

  const originalFetch = window.fetch.bind(window);
  window.fetch = function patchedFetch(input, init) {
    const url = typeof input === "string" ? input : input && input.url;
    if (enabled && isFollowUpUrl(url)) {
      return Promise.reject(new TypeError("Blocked Google AI follow-up request"));
    }
    return originalFetch(input, init);
  };

  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function patchedOpen(method, url, ...rest) {
    this.__bgafUrl = url;
    return originalOpen.call(this, method, url, ...rest);
  };

  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function patchedSend(body) {
    if (enabled && isFollowUpUrl(this.__bgafUrl)) {
      this.abort();
      return;
    }
    return originalSend.call(this, body);
  };
})();
