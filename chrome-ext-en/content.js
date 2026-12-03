(() => {
  if (window.__EN_STUDY_LOADED__) return;
  window.__EN_STUDY_LOADED__ = true;

  let studyMode = false;
  let showTranslation = true;
  let popupEl = null;

  const style = document.createElement("style");
  style.textContent = `
    #en-study-dock {
      position: fixed; bottom: 20px; left: 20px; z-index: 2147483647;
      display: flex; flex-direction: column; gap: 8px; align-items: flex-start;
      font-family: system-ui, -apple-system, sans-serif;
    }
    .en-dock-btn {
      padding: 10px 16px; border: none; border-radius: 999px; cursor: pointer;
      font-size: 14px; font-weight: 600; box-shadow: 0 4px 12px rgba(0,0,0,0.2);
      transition: transform 0.1s;
    }
    .en-dock-btn:active { transform: scale(0.96); }
    #en-vocab-open-btn { background: #1e293b; color: #f8fafc; }
    #en-study-toggle-btn { background: #475569; color: #fff; }
    #en-study-toggle-btn.on { background: #2563eb; }

    #en-study-popup {
      position: absolute; z-index: 2147483646; max-width: 500px; min-width: 300px;
      background: #ffffff; color: #0f172a; border: 1px solid #cbd5e1;
      border-radius: 14px; padding: 14px 18px; box-shadow: 0 12px 28px rgba(0,0,0,0.2);
      font-family: system-ui, -apple-system, sans-serif;
    }
    .en-popup-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0;
      gap: 8px;
    }
    .en-popup-title { font-size: 12px; font-weight: 700; color: #64748b; }
    .en-popup-actions { display: flex; gap: 6px; align-items: center; }
    .en-mini-btn {
      border: 1px solid #cbd5e1; background: #f8fafc; color: #334155;
      border-radius: 6px; padding: 3px 9px; font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .en-mini-btn.active { background: #2563eb; color: #fff; border-color: #2563eb; }

    .en-reading {
      font-size: 19px; line-height: 1.85; margin-bottom: 12px;
      word-break: break-word; user-select: none; -webkit-user-select: none;
    }
    .en-word {
      display: inline-block; border-radius: 5px; padding: 0 2px;
      cursor: pointer; transition: background 0.15s, transform 0.15s;
    }
    .en-word:hover { background: #f1f5f9; }
    .en-word.saved {
      background: #dbeafe; color: #1e40af;
      box-shadow: inset 0 -2px 0 #2563eb;
    }
    .en-word.saved::after {
      content: "✓"; font-size: 11px; font-weight: 800; color: #2563eb;
      margin-left: 2px; vertical-align: super;
    }
    @keyframes enPopAnim {
      0% { transform: scale(1); }
      45% { transform: scale(1.16); }
      100% { transform: scale(1); }
    }
    .en-word.pop-anim { animation: enPopAnim 0.25s ease-out; }

    .en-translation {
      font-size: 16px; line-height: 1.6; color: #1e293b; background: #f1f5f9;
      padding: 10px 12px; border-radius: 10px; transition: filter 0.15s;
    }
    .en-translation.hide-trans {
      color: transparent; text-shadow: 0 0 10px rgba(30, 41, 59, 0.55);
      cursor: pointer; user-select: none;
    }
    .en-translation.hide-trans.reveal-trans { color: #1e293b; text-shadow: none; }

    .en-toast {
      font-size: 12px; color: #2563eb; font-weight: 600; margin-top: 8px; min-height: 16px;
    }
  `;
  document.head.appendChild(style);

  const dock = document.createElement("div");
  dock.id = "en-study-dock";

  const vocabBtn = document.createElement("button");
  vocabBtn.id = "en-vocab-open-btn";
  vocabBtn.className = "en-dock-btn";
  vocabBtn.textContent = "📘 영어 단어장";
  vocabBtn.addEventListener("click", () => {
    if (!chrome.runtime?.id) return alert("확장 프로그램이 업데이트되었습니다. 페이지를 새로고침(F5) 해주세요.");
    chrome.runtime.sendMessage({ type: "OPEN_EN_VOCAB" });
  });

  const toggleBtn = document.createElement("button");
  toggleBtn.id = "en-study-toggle-btn";
  toggleBtn.className = "en-dock-btn";
  toggleBtn.textContent = "🇺🇸 영어 공부: OFF";

  function setEnStudyMode(on) {
    studyMode = on;
    toggleBtn.textContent = studyMode ? "🇺🇸 영어 공부: ON" : "🇺🇸 영어 공부: OFF";
    toggleBtn.classList.toggle("on", studyMode);
    if (!studyMode) removePopup();
  }

  toggleBtn.addEventListener("click", () => {
    if (!chrome.runtime?.id) return alert("확장 프로그램이 업데이트되었습니다. 페이지를 새로고침(F5) 해주세요.");
    setEnStudyMode(!studyMode);
    if (studyMode) {
      window.dispatchEvent(new CustomEvent("LANG_STUDY_MODE_ON", { detail: "en" }));
    }
  });

  // 일본어 모드가 켜지면 영어 모드는 자동 OFF
  window.addEventListener("LANG_STUDY_MODE_ON", (e) => {
    if (e.detail !== "en" && studyMode) setEnStudyMode(false);
  });

  dock.appendChild(vocabBtn);
  dock.appendChild(toggleBtn);
  document.body.appendChild(dock);

  function removePopup() {
    if (popupEl) {
      popupEl.remove();
      popupEl = null;
    }
  }

  function showToast(msg, isRemove = false) {
    if (!popupEl) return;
    const toast = popupEl.querySelector("#en-toast-msg");
    if (!toast) return;
    toast.style.color = isRemove ? "#dc2626" : "#2563eb";
    toast.textContent = msg;
    setTimeout(() => {
      if (toast.textContent === msg) toast.textContent = "";
    }, 2200);
  }

  function triggerPopAnim(el) {
    el.classList.remove("pop-anim");
    void el.offsetWidth;
    el.classList.add("pop-anim");
  }

  function toggleSaveWord(tokenEl, sentence, translation) {
    if (!chrome.runtime?.id) return alert("페이지를 새로고침(F5) 해주세요.");
    const surface = tokenEl.dataset.surface;
    const lemma = tokenEl.dataset.lemma;

    triggerPopAnim(tokenEl);

    chrome.storage.local.get({ en_vocab_list: [] }, (store) => {
      const list = store.en_vocab_list;
      const idx = list.findIndex((item) => item.lemma === lemma);

      if (idx !== -1) {
        list.splice(idx, 1);
        chrome.storage.local.set({ en_vocab_list: list }, () => {
          tokenEl.classList.remove("saved");
          showToast(`✕ '${surface}' 단어장에서 제거됨`, true);
        });
        return;
      }

      tokenEl.classList.add("saved");
      showToast(`'${surface}' 저장 중...`);

      chrome.runtime.sendMessage({ type: "DEFINE_EN", text: lemma }, (res) => {
        const meaning = res && res.ok ? res.data.meaning : "";
        chrome.storage.local.get({ en_vocab_list: [] }, (latest) => {
          const updated = latest.en_vocab_list;
          updated.unshift({
            id: Date.now().toString(),
            word: surface,
            lemma,
            meaning,
            sentence,
            translation,
            savedAt: new Date().toLocaleDateString("ko-KR"),
          });
          chrome.storage.local.set({ en_vocab_list: updated }, () => {
            showToast(`✓ '${surface}' (${meaning}) 저장 완료!`);
          });
        });
      });
    });
  }

  function showPopup(rect, originalText) {
    if (!chrome.runtime?.id) return;
    removePopup();
    popupEl = document.createElement("div");
    popupEl.id = "en-study-popup";

    const top = rect.bottom + window.scrollY + 8;
    const left = Math.min(
      Math.max(10, rect.left + window.scrollX),
      window.scrollX + window.innerWidth - 520
    );
    popupEl.style.top = `${top}px`;
    popupEl.style.left = `${left}px`;

    popupEl.innerHTML = `<div style="font-size:15px; color:#64748b;">번역 중...</div>`;
    document.body.appendChild(popupEl);

    chrome.runtime.sendMessage({ type: "TRANSLATE_EN", text: originalText }, (res) => {
      if (!popupEl) return;
      if (!res || !res.ok) {
        popupEl.innerHTML = `<div style="color:#dc2626; font-size:14px;">서버 오류: ${res?.error || "연결 실패"}</div>`;
        return;
      }

      const { tokens, translation } = res.data;

      chrome.storage.local.get({ en_vocab_list: [] }, (store) => {
        const savedList = store.en_vocab_list;

        popupEl.innerHTML = `
          <div class="en-popup-header">
            <span class="en-popup-title">단어 더블클릭: 저장 / 제거</span>
            <div class="en-popup-actions">
              <button class="en-mini-btn ${showTranslation ? "active" : ""}" id="en-trans-toggle">
                뜻 ${showTranslation ? "ON" : "OFF"}
              </button>
              <button class="en-mini-btn" id="en-popup-close">✕</button>
            </div>
          </div>
          <div class="en-reading" id="en-reading-box"></div>
          <div class="en-translation ${showTranslation ? "" : "hide-trans"}" id="en-trans-box">${translation}</div>
          <div class="en-toast" id="en-toast-msg"></div>
        `;

        const readingBox = popupEl.querySelector("#en-reading-box");
        const transBox = popupEl.querySelector("#en-trans-box");
        const transBtn = popupEl.querySelector("#en-trans-toggle");
        const closeBtn = popupEl.querySelector("#en-popup-close");

        tokens.forEach((t) => {
          if (t.selectable) {
            const span = document.createElement("span");
            span.className = "en-word";
            span.dataset.surface = t.surface;
            span.dataset.lemma = t.lemma;
            span.textContent = t.surface;
            span.title = "더블클릭으로 저장/삭제";

            if (savedList.some((item) => item.lemma === t.lemma)) {
              span.classList.add("saved");
            }

            span.addEventListener("dblclick", (e) => {
              e.stopPropagation();
              toggleSaveWord(span, originalText, translation);
            });
            readingBox.appendChild(span);
          } else {
            readingBox.appendChild(document.createTextNode(t.surface));
          }
        });

        transBtn.addEventListener("click", () => {
          showTranslation = !showTranslation;
          transBtn.textContent = `뜻 ${showTranslation ? "ON" : "OFF"}`;
          transBtn.classList.toggle("active", showTranslation);
          transBox.classList.toggle("hide-trans", !showTranslation);
          if (showTranslation) transBox.classList.remove("reveal-trans");
        });

        transBox.addEventListener("click", () => {
          if (transBox.classList.contains("hide-trans")) {
            transBox.classList.toggle("reveal-trans");
          }
        });

        closeBtn.addEventListener("click", removePopup);
      });
    });
  }

  document.addEventListener("mouseup", (e) => {
    if (!studyMode) return;
    if (popupEl && popupEl.contains(e.target)) return;
    if (dock.contains(e.target)) return;

    const selection = window.getSelection();
    const text = selection.toString().trim();
    if (!text || text.length > 500) return;

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    showPopup(rect, text);
  });

  document.addEventListener("mousedown", (e) => {
    if (popupEl && !popupEl.contains(e.target) && !dock.contains(e.target)) {
      removePopup();
    }
  });
})();