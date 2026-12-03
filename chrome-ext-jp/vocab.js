const listEl = document.getElementById("list");
const searchEl = document.getElementById("search");
const toggleReadingBtn = document.getElementById("toggle-reading");
const toggleMeaningBtn = document.getElementById("toggle-meaning");

let vocabList = [];
let hideReading = false;
let hideMeaning = false;

function render() {
  const q = searchEl.value.trim().toLowerCase();
  const filtered = vocabList.filter(
    (item) =>
      (item.word || "").toLowerCase().includes(q) ||
      (item.lemma || "").toLowerCase().includes(q) ||
      (item.reading || "").toLowerCase().includes(q) ||
      (item.meaning || "").toLowerCase().includes(q) ||
      (item.translation || "").toLowerCase().includes(q)
  );

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="empty">저장된 단어가 없습니다. 팝업에서 단어를 더블클릭해 저장해 보세요.</div>`;
    return;
  }

  listEl.innerHTML = "";
  filtered.forEach((item) => {
    const card = document.createElement("div");
    card.className = `card ${hideReading ? "hide-reading" : ""} ${hideMeaning ? "hide-meaning" : ""}`;
    const posBadge = item.pos
      ? `<span style="font-size:12px; padding:2px 8px; border-radius:999px; background:#e2e8f0; color:#334155; font-weight:600;">${item.pos}</span>`
      : "";
    const lemmaBadge = item.lemma
      ? `<span style="font-size:14px; color:#64748b; font-weight:600;">(원형: ${item.lemma})</span>`
      : "";

    card.innerHTML = `
      <div>
        <div class="word-row">
          <span class="word">${item.word}</span>
          ${lemmaBadge}
          <span class="reading">${item.reading || ""}</span>
          ${posBadge}
        </div>
        <div class="meaning">${item.meaning || "(뜻 없음)"}</div>
        <div class="sentence">${item.sentence || ""}</div>
        <div class="translation">${item.translation || ""}</div>
        <div class="meta">저장일: ${item.savedAt || ""}</div>
      </div>
      <button class="del-btn" data-id="${item.id}">삭제</button>
    `;
    card.querySelector(".del-btn").addEventListener("click", () => deleteItem(item.id));
    listEl.appendChild(card);
  });
}

function deleteItem(id) {
  vocabList = vocabList.filter((item) => item.id !== id);
  chrome.storage.local.set({ jp_vocab_list: vocabList }, render);
}

toggleReadingBtn.addEventListener("click", () => {
  hideReading = !hideReading;
  toggleReadingBtn.textContent = hideReading ? "요미가나 보이기" : "요미가나 가리기";
  toggleReadingBtn.classList.toggle("primary", hideReading);
  render();
});

toggleMeaningBtn.addEventListener("click", () => {
  hideMeaning = !hideMeaning;
  toggleMeaningBtn.textContent = hideMeaning ? "뜻 보이기" : "뜻 가리기";
  toggleMeaningBtn.classList.toggle("primary", hideMeaning);
  render();
});

searchEl.addEventListener("input", render);

chrome.storage.local.get({ jp_vocab_list: [] }, (res) => {
  vocabList = res.jp_vocab_list;
  render();
});