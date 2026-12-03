const SERVER_BASE = "https://jp-api.pansanpo.com";

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "TRANSLATE_EN" || msg.type === "DEFINE_EN") {
    const endpoint = msg.type === "DEFINE_EN" ? "/define_en" : "/translate_en";
    fetch(`${SERVER_BASE}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: msg.text }),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (msg.type === "OPEN_EN_VOCAB") {
    chrome.tabs.create({ url: chrome.runtime.getURL("vocab.html") });
  }
});