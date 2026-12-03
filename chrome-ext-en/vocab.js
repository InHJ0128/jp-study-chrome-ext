const listEl = document.getElementById("list");
const searchEl = document.getElementById("search");
const toggleMeaningBtn = document.getElementById("toggle-meaning");

let vocabList = [];
let hideMeaning = false;

function render() {
  const q = searchEl.value.trim().toLowerCase();
  const filtered = vocabList.filter(
    (item) =>
      (item.word || "").toLowerCase().includes(q) ||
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
    card.className = `card ${hideMeaning ? "hide-meaning" : ""}`;
    card.innerHTML = `
      <div>
        <div class="word">${item.word}</div>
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
  chrome.storage.local.set({ en_vocab_list: vocabList }, render);
}

toggleMeaningBtn.addEventListener("click", () => {
  hideMeaning = !hideMeaning;
  toggleMeaningBtn.textContent = hideMeaning ? "뜻 보이기" : "뜻 가리기";
  toggleMeaningBtn.classList.toggle("primary", hideMeaning);
  render();
});

searchEl.addEventListener("input", render);

chrome.storage.local.get({ en_vocab_list: [] }, (res) => {
  vocabList = res.en_vocab_list;
  render();
});