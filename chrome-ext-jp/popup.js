const statusEl = document.getElementById("status");

fetch("https://jp-api.pansanpo.com/health")
  .then((res) => res.json())
  .then((data) => {
    const mode = data.is_custom_finetuned ? "직접 학습한 모델" : "기본 NLLB 모델";
    statusEl.innerHTML = `
      🟢 <strong>로컬 서버 연결됨</strong><br>
      • 모델: ${mode}<br>
      • 장치: ${data.device.toUpperCase()}<br>
      • 외부 API: 사용 안 함 (0원)
    `;
  })
  .catch(() => {
    statusEl.innerHTML = `
      🔴 <strong>로컬 서버 꺼짐</strong><br>
      터미널의 local_server 폴더에서<br>
      <code>python server.py</code>를 실행하세요.
    `;
  });
