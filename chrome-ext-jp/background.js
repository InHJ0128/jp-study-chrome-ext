const SERVER_BASE = "https://jp-api.pansanpo.com";

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "TRANSLATE" || msg.type === "DEFINE" || msg.type === "OCR") {
    const endpoint =
      msg.type === "DEFINE" ? "/define" : msg.type === "OCR" ? "/ocr" : "/translate";
    const payload = msg.type === "OCR" ? { image: msg.image } : { text: msg.text };

    fetch(`${SERVER_BASE}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (msg.type === "CAPTURE_TAB") {
    chrome.tabs.captureVisibleTab(
      sender.tab.windowId,
      { format: "jpeg", quality: 88 },
      (dataUrl) => {
        if (chrome.runtime.lastError) {
          sendResponse({ ok: false, error: chrome.runtime.lastError.message });
        } else {
          sendResponse({ ok: true, dataUrl });
        }
      }
    );
    return true;
  }

  if (msg.type === "OPEN_VOCAB") {
    chrome.tabs.create({ url: chrome.runtime.getURL("vocab.html") });
  }
});