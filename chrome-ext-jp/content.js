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
    let isMinimized = false;
    let showFurigana = true;
    let showTranslation = true;
    let popupEl = null;
    let hoveredImg = null;
    let imgHoverBtn = null;
    const activeOverlays = new Map();

    const style = document.createElement("style");
    style.textContent = `
      #jp-study-dock {
        position: fixed; bottom: 20px; right: 20px; z-index: 2147483647;
        display: flex; flex-direction: column; gap: 8px; align-items: flex-end;
        font-family: system-ui, -apple-system, sans-serif;
        transition: bottom 0.15s, right 0.15s;
      }
      #jp-study-dock.minimized { bottom: 6px; right: 6px; gap: 0; }
      #jp-study-dock.minimized #jp-vocab-open-btn,
      #jp-study-dock.minimized #jp-study-toggle-btn { display: none; }
      .jp-dock-btn {
        padding: 10px 16px; border: none; border-radius: 999px; cursor: pointer;
        font-size: 14px; font-weight: 600; box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        transition: transform 0.1s;
      }
      .jp-dock-btn:active { transform: scale(0.96); }
      #jp-vocab-open-btn { background: #1e293b; color: #f8fafc; }
      #jp-study-toggle-btn { background: #475569; color: #fff; }
      #jp-study-toggle-btn.on { background: #16a34a; }

      #jp-min-btn {
        width: 24px; height: 24px; padding: 0; border: 1px solid #cbd5e1;
        border-radius: 50%; background: rgba(255,255,255,0.85); color: #475569;
        font-size: 12px; font-weight: 700; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 2px 6px rgba(0,0,0,0.18); opacity: 0.65;
        transition: opacity 0.15s, transform 0.1s;
      }
      #jp-min-btn:hover { opacity: 1; transform: scale(1.08); }
      #jp-study-dock.minimized #jp-min-btn { width: 26px; height: 26px; opacity: 0.45; font-size: 13px; }
      #jp-study-dock.minimized #jp-min-btn:hover { opacity: 1; }
      #jp-study-dock.minimized #jp-min-btn.on { border: 2px solid #16a34a; opacity: 0.75; }

      /* 사진 호버 번역 버튼 */
      #jp-img-hover-btn {
        position: absolute; z-index: 2147483645; display: none;
        padding: 6px 11px; border: none; border-radius: 8px; cursor: pointer;
        background: rgba(15, 23, 42, 0.85); color: #fff;
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 12px; font-weight: 700; box-shadow: 0 4px 12px rgba(0,0,0,0.28);
        backdrop-filter: blur(4px); transition: background 0.15s;
      }
      #jp-img-hover-btn:hover { background: #16a34a; }

      /* 이미지 위 OCR 오버레이 (파파고식 테두리 하이라이트) */
      .jp-ocr-overlay {
        position: absolute; z-index: 2147483644; pointer-events: none;
        font-family: system-ui, -apple-system, sans-serif;
      }
      .jp-ocr-controls {
        position: absolute; top: 6px; right: 6px; pointer-events: auto;
        display: flex; gap: 4px; align-items: center; z-index: 20;
      }
      .jp-ocr-ctrl-btn {
        border: none; border-radius: 6px; padding: 4px 8px; cursor: pointer;
        background: rgba(15, 23, 42, 0.82); color: #fff; font-size: 12px; font-weight: 700;
        box-shadow: 0 2px 6px rgba(0,0,0,0.25); transition: background 0.15s, opacity 0.15s;
      }
      .jp-ocr-ctrl-btn:hover { background: #334155; }
      .jp-ocr-ctrl-btn.close:hover { background: #dc2626; }

      .jp-ocr-overlay.minimized .jp-ocr-box { display: none; }
      .jp-ocr-overlay.minimized .jp-ocr-ctrl-btn.close { display: none; }
      .jp-ocr-overlay.minimized .jp-ocr-ctrl-btn.min {
        padding: 4px 7px; border-radius: 999px; opacity: 0.65;
      }
      .jp-ocr-overlay.minimized .jp-ocr-ctrl-btn.min:hover { opacity: 1; background: #16a34a; }

      .jp-ocr-box {
        position: absolute; pointer-events: auto; cursor: pointer;
        background: rgba(34, 197, 94, 0.08);
        border: 2px solid rgba(34, 197, 94, 0.85);
        border-radius: 6px; box-sizing: border-box;
        box-shadow: 0 0 0 1px rgba(0,0,0,0.25);
        transition: background 0.15s, border-color 0.15s, box-shadow 0.15s;
      }
      .jp-ocr-box:hover {
        background: rgba(37, 99, 235, 0.18);
        border-color: #2563eb;
      }
      .jp-ocr-box.selected {
        background: rgba(37, 99, 235, 0.24);
        border: 2.5px solid #2563eb;
        box-shadow: 0 0 0 2px rgba(255,255,255,0.85), 0 4px 12px rgba(37,99,235,0.35);
      }
      .jp-ocr-box.selected::after {
        content: "✓";
        position: absolute; top: -9px; left: -9px;
        width: 18px; height: 18px; border-radius: 50%;
        background: #2563eb; color: #fff; font-size: 11px; font-weight: 800;
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 1px 4px rgba(0,0,0,0.3);
      }

      #jp-study-popup {
        position: absolute; z-index: 2147483646; max-width: 520px; min-width: 300px;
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

    const minBtn = document.createElement("button");
    minBtn.id = "jp-min-btn";
    minBtn.textContent = "−";
    minBtn.title = "최소화";

    imgHoverBtn = document.createElement("button");
    imgHoverBtn.id = "jp-img-hover-btn";
    imgHoverBtn.textContent = "🔍 사진 번역";
    document.body.appendChild(imgHoverBtn);

    function clearAllOverlays() {
      activeOverlays.forEach((ov) => ov.remove());
      activeOverlays.clear();
    }

    function setJpStudyMode(on) {
      studyMode = on;
      toggleBtn.textContent = studyMode ? "🇯🇵 공부 모드: ON" : "🇯🇵 공부 모드: OFF";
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
      setJpStudyMode(!studyMode);
      if (studyMode) {
        window.dispatchEvent(new CustomEvent("LANG_STUDY_MODE_ON", { detail: "jp" }));
      }
    });

    minBtn.addEventListener("click", () => {
      isMinimized = !isMinimized;
      dock.classList.toggle("minimized", isMinimized);
      minBtn.textContent = isMinimized ? "🇯🇵" : "−";
      minBtn.title = isMinimized ? "JP 공부 버튼 펼치기" : "최소화";
    });

    window.addEventListener("LANG_STUDY_MODE_ON", (e) => {
      if (e.detail !== "jp" && studyMode) setJpStudyMode(false);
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

    function renderPopupContent(originalText, tokens, translation) {
      if (!popupEl) return;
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
    }

    function showPopup(rect, originalText, preloadedData = null) {
      if (!chrome.runtime?.id) return;
      removePopup();
      popupEl = document.createElement("div");
      popupEl.id = "jp-study-popup";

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

      popupEl.innerHTML = `<div style="font-size:15px; color:#64748b;">번역 및 형태소 분석 중...</div>`;
      chrome.runtime.sendMessage({ type: "TRANSLATE", text: originalText }, (res) => {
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
        // 이미 OCR 오버레이가 띄워진 이미지에는 호버 버튼 숨김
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
            overlay.className = "jp-ocr-overlay";
            overlay.style.top = `${rect.top + window.scrollY}px`;
            overlay.style.left = `${rect.left + window.scrollX}px`;
            overlay.style.width = `${rect.width}px`;
            overlay.style.height = `${rect.height}px`;
            overlay.innerHTML = `<div class="jp-ocr-controls"><span class="jp-ocr-ctrl-btn" style="background:#2563eb;">글자 인식 중...</span></div>`;
            document.body.appendChild(overlay);
            activeOverlays.set(targetImg, overlay);

            chrome.runtime.sendMessage({ type: "OCR", image: croppedDataUrl }, (ocrRes) => {
              overlay.innerHTML = "";

              const controls = document.createElement("div");
              controls.className = "jp-ocr-controls";

              const minOcrBtn = document.createElement("button");
              minOcrBtn.className = "jp-ocr-ctrl-btn min";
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
              closeBtn.className = "jp-ocr-ctrl-btn close";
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
                  const combinedText = selectedIndices.map((idx) => items[idx].text).join("");
                  showPopup(imgRect, combinedText);
                }
              }

              items.forEach((item, idx) => {
                const [x1, y1, x2, y2] = item.box;
                const boxEl = document.createElement("div");
                boxEl.className = "jp-ocr-box";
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

    // 텍스트 드래그 감지
    document.addEventListener("mouseup", (e) => {
      if (!studyMode) return;
      if (popupEl && popupEl.contains(e.target)) return;
      if (dock.contains(e.target)) return;
      if (e.target.closest(".jp-ocr-overlay")) return;

      const selection = window.getSelection();
      const text = selection.toString().trim();
      if (!text || text.length > 500) return;

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      showPopup(rect, text);
    });

    document.addEventListener("mousedown", (e) => {
      if (popupEl && !popupEl.contains(e.target) && !dock.contains(e.target) && !e.target.closest(".jp-ocr-overlay")) {
        removePopup();
      }
    });
  }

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