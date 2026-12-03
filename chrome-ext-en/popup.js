const statusEl = document.getElementById("status");

fetch("https://jp-api.pansanpo.com/health")
  .then((res) => res.json())
  .then((data) => {
    statusEl.textContent = `🟢 서버 연결됨 (${data.model})`;
    statusEl.style.color = "#16a34a";
  })
  .catch(() => {
    statusEl.textContent = "🔴 서버 연결 실패";
    statusEl.style.color = "#dc2626";
  });