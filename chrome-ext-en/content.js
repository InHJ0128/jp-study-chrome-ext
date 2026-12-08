(() => {
  if (window.__EN_STUDY_LOADED__) return;
  window.__EN_STUDY_LOADED__ = true;

  let studyMode = false;
  let isMinimized = false;
  let showTranslation = true;
  let popupEl = null;
  let hoveredImg = null;
  let imgHoverBtn = null;
  const activeOverlays = new Map();
  const wordMeaningCache = new Map();

  const style = document.createElement("style");
  style.textContent = `
    #en-study-dock {
      position: fixed; bottom: 20px; left: 20px; z-index: 2147483647;
      display: flex; flex-direction: column; gap: 8px; align-items: flex-start;
      font-family: system-ui, -apple-system, sans-serif;
      transition: bottom 0.15s, left 0.15s;
    }
    #en-study-dock.minimized { bottom: 6px; left: 6px; gap: 0; }
    #en-study-dock.minimized #en-vocab-open-btn,
    #en-study-dock.minimized #en-study-toggle-btn { display: none; }
    .en-dock-btn {
      padding: 10px 16px; border: none; border-radius: 999px; cursor: pointer;
      font-size: 14px; font-weight: 600; box-shadow: 0 4px 12px rgba(0,0,0,0.2);
      transition: transform 0.1s;
    }
    .en-dock-btn:active { transform: scale(0.96); }
    #en-vocab-open-btn { background: #1e293b; color: #f8fafc; }
    #en-study-toggle-btn { background: #475569; color: #fff; }
    #en-study-toggle-btn.on { background: #2563eb; }

    #en-min-btn {
      width: 24px; height: 24px; padding: 0; border: 1px solid #cbd5e1;
      border-radius: 50%; background: rgba(255,255,255,0.85); color: #475569;
      font-size: 12px; font-weight: 700; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 2px 6px rgba(0,0,0,0.18); opacity: 0.65;
      transition: opacity 0.15s, transform 0.1s;
    }
    #en-min-btn:hover { opacity: 1; transform: scale(1.08); }
    #en-study-dock.minimized #en-min-btn { width: 26px; height: 26px; opacity: 0.45; font-size: 13px; }
    #en-study-dock.minimized #en-min-btn:hover { opacity: 1; }
    #en-study-dock.minimized #en-min-btn.on { border: 2px solid #2563eb; opacity: 0.75; }

    /* 사진 호버 번역 버튼 */
    #en-img-hover-btn {
      position: absolute; z-index: 2147483645; display: none;
      padding: 6px 11px; border: none; border-radius: 8px; cursor: pointer;
      background: rgba(15, 23, 42, 0.85); color: #fff;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 12px; font-weight: 700; box-shadow: 0 4px 12px rgba(0,0,0,0.28);
      backdrop-filter: blur(4px); transition: background 0.15s;
    }
    #en-img-hover-btn:hover { background: #2563eb; }

    /* 이미지 위 OCR 오버레이 */
    .en-ocr-overlay {
      position: absolute; z-index: 2147483644; pointer-events: none;
      font-family: system-ui, -apple-system, sans-serif;
    }
    .en-ocr-controls {
      position: absolute; top: 6px; right: 6px; pointer-events: auto;
      display: flex; gap: 4px; align-items: center; z-index: 20;
    }
    .en-ocr-ctrl-btn {
      border: none; border-radius: 6px; padding: 4px 8px; cursor: pointer;
      background: rgba(15, 23, 42, 0.82); color: #fff; font-size: 12px; font-weight: 700;
      box-shadow: 0 2px 6px rgba(0,0,0,0.25); transition: background 0.15s, opacity 0.15s;
    }
    .en-ocr-ctrl-btn:hover { background: #334155; }
    .en-ocr-ctrl-btn.close:hover { background: #dc2626; }

    .en-ocr-overlay.minimized .en-ocr-box { display: none; }
    .en-ocr-overlay.minimized .en-ocr-ctrl-btn.close { display: none; }
    .en-ocr-overlay.minimized .en-ocr-ctrl-btn.min {
      padding: 4px 7px; border-radius: 999px; opacity: 0.65;
    }
    .en-ocr-overlay.minimized .en-ocr-ctrl-btn.min:hover { opacity: 1; background: #2563eb; }

    .en-ocr-box {
      position: absolute; pointer-events: auto; cursor: pointer;
      background: rgba(37, 99, 235, 0.08);
      border: 2px solid rgba(37, 99, 235, 0.85);
      border-radius: 6px; box-sizing: border-box;
      box-shadow: 0 0 0 1px rgba(0,0,0,0.25);
      transition: background 0.15s, border-color 0.15s, box-shadow 0.15s;
    }
    .en-ocr-box:hover { background: rgba(37, 99, 235, 0.2); border-color: #1d4ed8; }
    .en-ocr-box.selected {
      background: rgba(37, 99, 235, 0.26);
      border: 2.5px solid #2563eb;
      box-shadow: 0 0 0 2px rgba(255,255,255,0.85), 0 4px 12px rgba(37,99,235,0.35);
    }
    .en-ocr-box.selected::after {
      content: "✓";
      position: absolute; top: -9px; left: -9px;
      width: 18px; height: 18px; border-radius: 50%;
      background: #2563eb; color: #fff; font-size: 11px; font-weight: 800;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 1px 4px rgba(0,0,0,0.3);
    }

    #en-study-popup {
      position: absolute; z-index: 2147483646; max-width: 520px; min-width: 320px;
      background: #ffffff; color: #0f172a; border: 1px solid #cbd5e1;
      border-radius: 14px; padding: 14px 18px; box-shadow: 0 12px 28px rgba(0,0,0,0.2);
      font-family: system-ui, -apple-system, sans-serif;
    }
    .en-popup-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0;
      gap: 8px;
    }
    .en-popup-title { font-size: 11.5px; font-weight: 700; color: #64748b; }
    .en-popup-actions { display: flex; gap: 6px; align-items: center; }
    .en-mini-btn {
      border: 1px solid #cbd5e1; background: #f8fafc; color: #334155;
      border-radius: 6px; padding: 3px 9px; font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .en-mini-btn.active { background: #2563eb; color: #fff; border-color: #2563eb; }

    .en-reading {
      font-size: 19px; line-height: 1.85; margin-bottom: 10px;
      word-break: break-word; user-select: none; -webkit-user-select: none;
    }
    .en-word {
      display: inline-block; border-radius: 5px; padding: 0 2px;
      cursor: pointer; transition: background 0.15s, transform 0.15s;
    }
    .en-word:hover { background: #f1f5f9; }
    .en-word.active-lookup { background: #fef08a; color: #854d0e; }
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

    /* 원클릭 단어 뜻 미리보기 바 */
    .en-word-peek {
      display: none; align-items: center; justify-content: space-between; gap: 8px;
      background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 9px;
      padding: 8px 12px; margin-bottom: 10px; font-size: 14px; color: #1e3a8a;
    }
    .en-word-peek.show { display: flex; }
    .en-peek-word { font-weight: 800; margin-right: 6px; color: #1d4ed8; }
    .en-peek-speak {
      border: none; background: #dbeafe; color: #1d4ed8; border-radius: 6px;
      padding: 3px 7px; font-size: 12px; font-weight: 700; cursor: pointer; flex-shrink: 0;
    }
    .en-peek-speak:hover { background: #bfdbfe; }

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

  function speakEnglish(text) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-US";
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  }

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

  const minBtn = document.createElement("button");
  minBtn.id = "en-min-btn";
  minBtn.textContent = "−";
  minBtn.title = "최소화";

  imgHoverBtn = document.createElement("button");
  imgHoverBtn.id = "en-img-hover-btn";
  imgHoverBtn.textContent = "🔍 사진 번역";
  document.body.appendChild(imgHoverBtn);

  function clearAllOverlays() {
    activeOverlays.forEach((ov) => ov.remove());
    activeOverlays.clear();
  }

  function setEnStudyMode(on) {
    studyMode = on;
    toggleBtn.textContent = studyMode ? "🇺🇸 영어 공부: ON" : "🇺🇸 영어 공부: OFF";
    toggleBtn.classList.toggle("on", studyMode);
    minBtn.classList.toggle("on", studyMode);
    if (!studyMode) {
      removePopup();
      imgHoverBtn.style.display = "none";
      clearAllOverlays();
    }
  }

  toggleBtn.addEventListener("click", () => {
    if (!chrome.runtime?.id) return alert("확장 프로그램이 업데이트되었습니다. 페이지를 새로고침(F5) 해주세요.");
    setEnStudyMode(!studyMode);
    if (studyMode) {
      window.dispatchEvent(new CustomEvent("LANG_STUDY_MODE_ON", { detail: "en" }));
    }
  });

  minBtn.addEventListener("click", () => {
    isMinimized = !isMinimized;
    dock.classList.toggle("minimized", isMinimized);
    minBtn.textContent = isMinimized ? "🇺🇸" : "−";
    minBtn.title = isMinimized ? "EN 공부 버튼 펼치기" : "최소화";
  });

  window.addEventListener("LANG_STUDY_MODE_ON", (e) => {
    if (e.detail !== "en" && studyMode) setEnStudyMode(false);
  });

  dock.appendChild(vocabBtn);
  dock.appendChild(toggleBtn);
  dock.appendChild(minBtn);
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

  function lookupWordMeaning(tokenEl) {
    if (!popupEl || !chrome.runtime?.id) return;
    const surface = tokenEl.dataset.surface;
    const lemma = tokenEl.dataset.lemma;
    const peekBox = popupEl.querySelector("#en-word-peek");
    if (!peekBox) return;

    popupEl.querySelectorAll(".en-word.active-lookup").forEach((el) => el.classList.remove("active-lookup"));
    tokenEl.classList.add("active-lookup");

    const renderPeek = (meaning) => {
      peekBox.classList.add("show");
      peekBox.innerHTML = `
        <div><span class="en-peek-word">${surface}</span><span>${meaning}</span></div>
        <button class="en-peek-speak" id="en-peek-speak-btn" title="단어 발음 듣기">🔊</button>
      `;
      peekBox.querySelector("#en-peek-speak-btn").addEventListener("click", (ev) => {
        ev.stopPropagation();
        speakEnglish(surface);
      });
    };

    if (wordMeaningCache.has(lemma)) {
      renderPeek(wordMeaningCache.get(lemma));
      return;
    }

    renderPeek("뜻 조회 중...");
    chrome.runtime.sendMessage({ type: "DEFINE_EN", text: lemma }, (res) => {
      const meaning = res && res.ok ? res.data.meaning : "조회 실패";
      if (res && res.ok) wordMeaningCache.set(lemma, meaning);
      renderPeek(meaning);
    });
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

      const saveWithMeaning = (meaning) => {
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
      };

      if (wordMeaningCache.has(lemma)) {
        saveWithMeaning(wordMeaningCache.get(lemma));
      } else {
        chrome.runtime.sendMessage({ type: "DEFINE_EN", text: lemma }, (res) => {
          const meaning = res && res.ok ? res.data.meaning : "";
          if (meaning) wordMeaningCache.set(lemma, meaning);
          saveWithMeaning(meaning);
        });
      }
    });
  }

  function renderPopupContent(originalText, tokens, translation) {
    if (!popupEl) return;
    chrome.storage.local.get({ en_vocab_list: [] }, (store) => {
      const savedList = store.en_vocab_list;

      popupEl.innerHTML = `
        <div class="en-popup-header">
          <span class="en-popup-title">클릭: 뜻 보기 · 더블클릭: 저장</span>
          <div class="en-popup-actions">
            <button class="en-mini-btn" id="en-speak-btn" title="문장 발음 듣기">🔊</button>
            <button class="en-mini-btn ${showTranslation ? "active" : ""}" id="en-trans-toggle">
              뜻 ${showTranslation ? "ON" : "OFF"}
            </button>
            <button class="en-mini-btn" id="en-popup-close">✕</button>
          </div>
        </div>
        <div class="en-reading" id="en-reading-box"></div>
        <div class="en-word-peek" id="en-word-peek"></div>
        <div class="en-translation ${showTranslation ? "" : "hide-trans"}" id="en-trans-box">${translation}</div>
        <div class="en-toast" id="en-toast-msg"></div>
      `;

      const readingBox = popupEl.querySelector("#en-reading-box");
      const transBox = popupEl.querySelector("#en-trans-box");
      const speakBtn = popupEl.querySelector("#en-speak-btn");
      const transBtn = popupEl.querySelector("#en-trans-toggle");
      const closeBtn = popupEl.querySelector("#en-popup-close");

      tokens.forEach((t) => {
        if (t.selectable) {
          const span = document.createElement("span");
          span.className = "en-word";
          span.dataset.surface = t.surface;
          span.dataset.lemma = t.lemma;
          span.textContent = t.surface;
          span.title = "클릭: 뜻 보기 / 더블클릭: 단어장 저장";

          if (savedList.some((item) => item.lemma === t.lemma)) {
            span.classList.add("saved");
          }

          span.addEventListener("click", (e) => {
            e.stopPropagation();
            lookupWordMeaning(span);
          });

          span.addEventListener("dblclick", (e) => {
            e.stopPropagation();
            toggleSaveWord(span, originalText, translation);
          });
          readingBox.appendChild(span);
        } else {
          readingBox.appendChild(document.createTextNode(t.surface));
        }
      });

      speakBtn.addEventListener("click", () => speakEnglish(originalText));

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
  }

  function showPopup(rect, originalText, preloadedData = null) {
    if (!chrome.runtime?.id) return;
    removePopup();
    popupEl = document.createElement("div");
    popupEl.id = "en-study-popup";

    const top = rect.bottom + window.scrollY + 8;
    const left = Math.min(
      Math.max(10, rect.left + window.scrollX),
      window.scrollX + window.innerWidth - 540
    );
    popupEl.style.top = `${top}px`;
    popupEl.style.left = `${left}px`;
    document.body.appendChild(popupEl);

    if (preloadedData) {
      renderPopupContent(originalText, preloadedData.tokens, preloadedData.translation);
      return;
    }

    popupEl.innerHTML = `<div style="font-size:15px; color:#64748b;">번역 중...</div>`;
    chrome.runtime.sendMessage({ type: "TRANSLATE_EN", text: originalText }, (res) => {
      if (!popupEl) return;
      if (!res || !res.ok) {
        popupEl.innerHTML = `<div style="color:#dc2626; font-size:14px;">서버 오류: ${res?.error || "연결 실패"}</div>`;
        return;
      }
      renderPopupContent(originalText, res.data.tokens, res.data.translation);
    });
  }

  // --- 이미지 호버 & 파파고식 하이라이트 OCR ---
  document.addEventListener("mouseover", (e) => {
    if (!studyMode) return;
    const target = e.target;
    if (target === imgHoverBtn) return;

    if (target.tagName === "IMG") {
      if (activeOverlays.has(target)) {
        imgHoverBtn.style.display = "none";
        return;
      }
      const rect = target.getBoundingClientRect();
      if (rect.width >= 120 && rect.height >= 80) {
        hoveredImg = target;
        imgHoverBtn.style.top = `${rect.top + window.scrollY + 8}px`;
        imgHoverBtn.style.left = `${rect.right + window.scrollX - 96}px`;
        imgHoverBtn.textContent = "🔍 사진 번역";
        imgHoverBtn.disabled = false;
        imgHoverBtn.style.display = "block";
      }
    }
  });

  imgHoverBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!hoveredImg || !chrome.runtime?.id) return;

    const targetImg = hoveredImg;
    const rect = targetImg.getBoundingClientRect();
    imgHoverBtn.style.display = "none";

    setTimeout(() => {
      chrome.runtime.sendMessage({ type: "CAPTURE_TAB" }, (capRes) => {
        if (!capRes || !capRes.ok) {
          alert("화면 캡처 실패: " + (capRes?.error || "권한 오류"));
          return;
        }

        const fullImg = new Image();
        fullImg.onload = () => {
          const dpr = window.devicePixelRatio || 1;
          const sx = Math.max(0, rect.left * dpr);
          const sy = Math.max(0, rect.top * dpr);
          const sw = Math.min(fullImg.width - sx, rect.width * dpr);
          const sh = Math.min(fullImg.height - sy, rect.height * dpr);

          if (sw <= 10 || sh <= 10) return;

          const canvas = document.createElement("canvas");
          canvas.width = sw;
          canvas.height = sh;
          canvas.getContext("2d").drawImage(fullImg, sx, sy, sw, sh, 0, 0, sw, sh);
          const croppedDataUrl = canvas.toDataURL("image/jpeg", 0.9);

          if (activeOverlays.has(targetImg)) activeOverlays.get(targetImg).remove();
          const overlay = document.createElement("div");
          overlay.className = "en-ocr-overlay";
          overlay.style.top = `${rect.top + window.scrollY}px`;
          overlay.style.left = `${rect.left + window.scrollX}px`;
          overlay.style.width = `${rect.width}px`;
          overlay.style.height = `${rect.height}px`;
          overlay.innerHTML = `<div class="en-ocr-controls"><span class="en-ocr-ctrl-btn" style="background:#2563eb;">글자 인식 중...</span></div>`;
          document.body.appendChild(overlay);
          activeOverlays.set(targetImg, overlay);

          chrome.runtime.sendMessage({ type: "OCR_EN", image: croppedDataUrl }, (ocrRes) => {
            overlay.innerHTML = "";

            const controls = document.createElement("div");
            controls.className = "en-ocr-controls";

            const minOcrBtn = document.createElement("button");
            minOcrBtn.className = "en-ocr-ctrl-btn min";
            minOcrBtn.textContent = "−";
            minOcrBtn.title = "사진 번역 최소화";
            minOcrBtn.addEventListener("click", (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              const minimized = overlay.classList.toggle("minimized");
              minOcrBtn.textContent = minimized ? "🔍" : "−";
              minOcrBtn.title = minimized ? "사진 번역 펼치기" : "사진 번역 최소화";
              if (minimized) removePopup();
            });

            const closeBtn = document.createElement("button");
            closeBtn.className = "en-ocr-ctrl-btn close";
            closeBtn.textContent = "✕";
            closeBtn.title = "사진 번역 닫기";
            closeBtn.addEventListener("click", (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              overlay.remove();
              activeOverlays.delete(targetImg);
              removePopup();
            });

            controls.appendChild(minOcrBtn);
            controls.appendChild(closeBtn);
            overlay.appendChild(controls);

            if (!ocrRes || !ocrRes.ok) {
              closeBtn.textContent = "✕ 인식 실패";
              return;
            }

            const items = ocrRes.data.items || [];
            if (items.length === 0) {
              closeBtn.textContent = "✕ 글자 없음";
              setTimeout(() => {
                overlay.remove();
                activeOverlays.delete(targetImg);
              }, 1500);
              return;
            }

            const selectedSet = new Set();

            function updateSelectionPopup() {
              if (selectedSet.size === 0) {
                removePopup();
                return;
              }
              const imgRect = overlay.getBoundingClientRect();
              const selectedIndices = Array.from(selectedSet).sort((a, b) => a - b);

              if (selectedIndices.length === 1) {
                const item = items[selectedIndices[0]];
                showPopup(imgRect, item.text, {
                  tokens: item.tokens,
                  translation: item.translation,
                });
              } else {
                const combinedText = selectedIndices.map((idx) => items[idx].text).join(" ");
                showPopup(imgRect, combinedText);
              }
            }

            items.forEach((item, idx) => {
              const [x1, y1, x2, y2] = item.box;
              const boxEl = document.createElement("div");
              boxEl.className = "en-ocr-box";
              boxEl.style.left = `${x1 * 100}%`;
              boxEl.style.top = `${y1 * 100}%`;
              boxEl.style.width = `${(x2 - x1) * 100}%`;
              boxEl.style.height = `${(y2 - y1) * 100}%`;
              boxEl.title = `${item.text} (클릭하여 선택 / 다중 선택 가능)`;

              boxEl.addEventListener("click", (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                if (selectedSet.has(idx)) {
                  selectedSet.delete(idx);
                  boxEl.classList.remove("selected");
                } else {
                  selectedSet.add(idx);
                  boxEl.classList.add("selected");
                }
                updateSelectionPopup();
              });

              overlay.appendChild(boxEl);
            });
          });
        };
        fullImg.src = capRes.dataUrl;
      });
    }, 60);
  });

  document.addEventListener("mouseup", (e) => {
    if (!studyMode) return;
    if (popupEl && popupEl.contains(e.target)) return;
    if (dock.contains(e.target)) return;
    if (e.target.closest(".en-ocr-overlay")) return;

    const selection = window.getSelection();
    const text = selection.toString().trim();
    if (!text || text.length > 500) return;

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    showPopup(rect, text);
  });

  document.addEventListener("mousedown", (e) => {
    if (popupEl && !popupEl.contains(e.target) && !dock.contains(e.target) && !e.target.closest(".en-ocr-overlay")) {
      removePopup();
    }
  });
})();