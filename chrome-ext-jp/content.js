(() => {
  if (window.__JP_STUDY_LOADED__) return;
  window.__JP_STUDY_LOADED__ = true;

  const JP_KANA_RE = /[\u3040-\u309F\u30A0-\u30FF]/g;

  function hasJapaneseContent() {
    const lang = (document.documentElement.lang || "").toLowerCase();
    if (lang.startsWith("ja")) return true;

    const text = document.body?.innerText || "";
    const matches = text.match(JP_KANA_RE);
    return matches !== null && matches.length >= 5;
  }

  function initJpStudy() {
    if (window.__JP_STUDY_INITIALIZED__) return;
    window.__JP_STUDY_INITIALIZED__ = true;

    let studyMode = false;
    let showFurigana = true;
    let showTranslation = true;
    let popupEl = null;

    const style = document.createElement("style");
    style.textContent = `
      #jp-study-dock {
        position: fixed; bottom: 20px; right: 20px; z-index: 2147483647;
        display: flex; flex-direction: column; gap: 8px; align-items: flex-end;
        font-family: system-ui, -apple-system, sans-serif;
      }
      .jp-dock-btn {
        padding: 10px 16px; border: none; border-radius: 999px; cursor: pointer;
        font-size: 14px; font-weight: 600; box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        transition: transform 0.1s;
      }
      .jp-dock-btn:active { transform: scale(0.96); }
      #jp-vocab-open-btn { background: #1e293b; color: #f8fafc; }
      #jp-study-toggle-btn { background: #475569; color: #fff; }
      #jp-study-toggle-btn.on { background: #16a34a; }

      #jp-study-popup {
        position: absolute; z-index: 2147483646; max-width: 500px; min-width: 300px;
        background: #ffffff; color: #0f172a; border: 1px solid #cbd5e1;
        border-radius: 14px; padding: 14px 18px; box-shadow: 0 12px 28px rgba(0,0,0,0.2);
        font-family: system-ui, -apple-system, sans-serif;
      }
      .jp-popup-header {
        display: flex; justify-content: space-between; align-items: center;
        margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0;
        gap: 8px;
      }
      .jp-popup-title { font-size: 12px; font-weight: 700; color: #64748b; }
      .jp-popup-actions { display: flex; gap: 6px; align-items: center; }
      .jp-mini-btn {
        border: 1px solid #cbd5e1; background: #f8fafc; color: #334155;
        border-radius: 6px; padding: 3px 9px; font-size: 12px; font-weight: 600; cursor: pointer;
      }
      .jp-mini-btn.active { background: #2563eb; color: #fff; border-color: #2563eb; }

      .jp-reading {
        font-size: 20px; line-height: 2.45; margin-bottom: 12px;
        word-break: break-word; user-select: none; -webkit-user-select: none;
      }
      .jp-word {
        display: inline-block; border-radius: 5px; padding: 0 2px;
        cursor: pointer; transition: background 0.15s, transform 0.15s;
        line-height: 1.4;
      }
      .jp-word:hover { background: #f1f5f9; }
      .jp-word.saved {
        background: #dcfce7; color: #166534;
        box-shadow: inset 0 -2px 0 #16a34a;
      }
      .jp-word.saved::after {
        content: "✓"; font-size: 11px; font-weight: 800; color: #16a34a;
        margin-left: 2px; vertical-align: super;
      }
      @keyframes jpPopAnim {
        0% { transform: scale(1); }
        45% { transform: scale(1.16); }
        100% { transform: scale(1); }
      }
      .jp-word.pop-anim { animation: jpPopAnim 0.25s ease-out; }

      .jp-reading ruby rt { font-size: 11px; color: #475569; }
      .jp-reading.hide-rt ruby { border-bottom: 1px dashed #94a3b8; }
      .jp-reading.hide-rt ruby rt { visibility: hidden; }
      .jp-reading.hide-rt ruby.reveal-rt rt { visibility: visible; color: #2563eb; font-weight: 600; }

      .jp-translation {
        font-size: 16px; line-height: 1.6; color: #1e293b; background: #f1f5f9;
        padding: 10px 12px; border-radius: 10px; transition: filter 0.15s;
      }
      .jp-translation.hide-trans {
        color: transparent; text-shadow: 0 0 10px rgba(30, 41, 59, 0.55);
        cursor: pointer; user-select: none;
      }
      .jp-translation.hide-trans.reveal-trans { color: #1e293b; text-shadow: none; }

      .jp-toast {
        font-size: 12px; color: #16a34a; font-weight: 600; margin-top: 8px; min-height: 16px;
      }
    `;
    document.head.appendChild(style);

    const dock = document.createElement("div");
    dock.id = "jp-study-dock";

    const vocabBtn = document.createElement("button");
    vocabBtn.id = "jp-vocab-open-btn";
    vocabBtn.className = "jp-dock-btn";
    vocabBtn.textContent = "📖 단어장";
    vocabBtn.addEventListener("click", () => {
      if (!chrome.runtime?.id) return alert("확장 프로그램이 업데이트되었습니다. 페이지를 새로고침(F5) 해주세요.");
      chrome.runtime.sendMessage({ type: "OPEN_VOCAB" });
    });

    const toggleBtn = document.createElement("button");
    toggleBtn.id = "jp-study-toggle-btn";
    toggleBtn.className = "jp-dock-btn";
    toggleBtn.textContent = "🇯🇵 공부 모드: OFF";

    function setJpStudyMode(on) {
      studyMode = on;
      toggleBtn.textContent = studyMode ? "🇯🇵 공부 모드: ON" : "🇯🇵 공부 모드: OFF";
      toggleBtn.classList.toggle("on", studyMode);
      if (!studyMode) removePopup();
    }

    toggleBtn.addEventListener("click", () => {
      if (!chrome.runtime?.id) return alert("확장 프로그램이 업데이트되었습니다. 페이지를 새로고침(F5) 해주세요.");
      setJpStudyMode(!studyMode);
      if (studyMode) {
        window.dispatchEvent(new CustomEvent("LANG_STUDY_MODE_ON", { detail: "jp" }));
      }
    });

    window.addEventListener("LANG_STUDY_MODE_ON", (e) => {
      if (e.detail !== "jp" && studyMode) setJpStudyMode(false);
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
      const toast = popupEl.querySelector("#jp-toast-msg");
      if (!toast) return;
      toast.style.color = isRemove ? "#dc2626" : "#16a34a";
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
      const reading = tokenEl.dataset.reading;
      const pos = tokenEl.dataset.pos;

      triggerPopAnim(tokenEl);

      chrome.storage.local.get({ jp_vocab_list: [] }, (store) => {
        const list = store.jp_vocab_list;
        const idx = list.findIndex((item) => item.word === surface || (lemma && item.lemma === lemma));

        if (idx !== -1) {
          list.splice(idx, 1);
          chrome.storage.local.set({ jp_vocab_list: list }, () => {
            tokenEl.classList.remove("saved");
            showToast(`✕ '${surface}' 단어장에서 제거됨`, true);
          });
          return;
        }

        tokenEl.classList.add("saved");
        const queryWord = lemma || surface;
        showToast(`'${surface}' 저장 중...`);

        chrome.runtime.sendMessage({ type: "DEFINE", text: queryWord }, (res) => {
          const meaning = res && res.ok ? res.data.meaning : "";
          chrome.storage.local.get({ jp_vocab_list: [] }, (latest) => {
            const updated = latest.jp_vocab_list;
            updated.unshift({
              id: Date.now().toString(),
              word: surface,
              lemma: lemma !== surface ? lemma : "",
              reading,
              pos,
              meaning,
              sentence,
              translation,
              savedAt: new Date().toLocaleDateString("ko-KR"),
            });
            chrome.storage.local.set({ jp_vocab_list: updated }, () => {
              const lemmaInfo = lemma !== surface ? ` (원형: ${lemma})` : "";
              showToast(`✓ '${surface}'${lemmaInfo} 저장 완료!`);
            });
          });
        });
      });
    }

    function showPopup(rect, originalText) {
      if (!chrome.runtime?.id) return;
      removePopup();
      popupEl = document.createElement("div");
      popupEl.id = "jp-study-popup";

      const top = rect.bottom + window.scrollY + 8;
      const left = Math.min(
        Math.max(10, rect.left + window.scrollX),
        window.scrollX + window.innerWidth - 520
      );
      popupEl.style.top = `${top}px`;
      popupEl.style.left = `${left}px`;

      popupEl.innerHTML = `<div style="font-size:15px; color:#64748b;">번역 및 형태소 분석 중...</div>`;
      document.body.appendChild(popupEl);

      chrome.runtime.sendMessage({ type: "TRANSLATE", text: originalText }, (res) => {
        if (!popupEl) return;
        if (!res || !res.ok) {
          popupEl.innerHTML = `<div style="color:#dc2626; font-size:14px;">서버 오류: ${res?.error || "연결 실패"}</div>`;
          return;
        }

        const { tokens, translation } = res.data;

        chrome.storage.local.get({ jp_vocab_list: [] }, (store) => {
          const savedList = store.jp_vocab_list;

          popupEl.innerHTML = `
            <div class="jp-popup-header">
              <span class="jp-popup-title">단어 더블클릭: 저장 / 제거</span>
              <div class="jp-popup-actions">
                <button class="jp-mini-btn ${showFurigana ? "active" : ""}" id="jp-furi-toggle">
                  요미가나 ${showFurigana ? "ON" : "OFF"}
                </button>
                <button class="jp-mini-btn ${showTranslation ? "active" : ""}" id="jp-trans-toggle">
                  뜻 ${showTranslation ? "ON" : "OFF"}
                </button>
                <button class="jp-mini-btn" id="jp-popup-close">✕</button>
              </div>
            </div>
            <div class="jp-reading ${showFurigana ? "" : "hide-rt"}" id="jp-reading-box"></div>
            <div class="jp-translation ${showTranslation ? "" : "hide-trans"}" id="jp-trans-box">${translation}</div>
            <div class="jp-toast" id="jp-toast-msg"></div>
          `;

          const readingBox = popupEl.querySelector("#jp-reading-box");
          const transBox = popupEl.querySelector("#jp-trans-box");
          const furiBtn = popupEl.querySelector("#jp-furi-toggle");
          const transBtn = popupEl.querySelector("#jp-trans-toggle");
          const closeBtn = popupEl.querySelector("#jp-popup-close");

          tokens.forEach((t) => {
            const innerHtml =
              t.has_kanji && t.reading
                ? `<ruby>${t.surface}<rt>${t.reading}</rt></ruby>`
                : t.surface;

            if (t.selectable) {
              const span = document.createElement("span");
              span.className = "jp-word";
              span.dataset.surface = t.surface;
              span.dataset.lemma = t.lemma;
              span.dataset.reading = t.reading;
              span.dataset.pos = t.pos;
              span.title = `${t.pos}${t.lemma !== t.surface ? ` · 원형: ${t.lemma}` : ""} (더블클릭으로 저장/삭제)`;
              span.innerHTML = innerHtml;

              const isSaved = savedList.some(
                (item) => item.word === t.surface || (t.lemma && item.lemma === t.lemma)
              );
              if (isSaved) span.classList.add("saved");

              span.addEventListener("dblclick", (e) => {
                e.stopPropagation();
                toggleSaveWord(span, originalText, translation);
              });
              readingBox.appendChild(span);
            } else {
              const span = document.createElement("span");
              span.innerHTML = innerHtml;
              readingBox.appendChild(span);
            }
          });

          furiBtn.addEventListener("click", () => {
            showFurigana = !showFurigana;
            furiBtn.textContent = `요미가나 ${showFurigana ? "ON" : "OFF"}`;
            furiBtn.classList.toggle("active", showFurigana);
            readingBox.classList.toggle("hide-rt", !showFurigana);
            if (showFurigana) {
              readingBox.querySelectorAll("ruby.reveal-rt").forEach((el) => el.classList.remove("reveal-rt"));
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

          readingBox.addEventListener("click", (e) => {
            const ruby = e.target.closest("ruby");
            if (ruby && readingBox.classList.contains("hide-rt")) {
              ruby.classList.toggle("reveal-rt");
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
  }

  // 일본어가 있으면 즉시 실행, 없으면 동적 로딩 감지
  if (hasJapaneseContent()) {
    initJpStudy();
  } else {
    let timer = null;
    const observer = new MutationObserver(() => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        if (hasJapaneseContent()) {
          observer.disconnect();
          initJpStudy();
        }
      }, 600);
    });
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }
})();