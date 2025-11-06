document.addEventListener("DOMContentLoaded", () => {
  const chatArea = document.getElementById("chat-area");
  const input = document.getElementById("chat-input");
  const send = document.getElementById("send-btn");

  function append(role, text) {
    const el = document.createElement("div");
    el.className = role === "user" ? "text-right mb-2" : "text-left mb-2";
    el.innerHTML = `<div class="inline-block p-2 rounded ${
      role === "user" ? "bg-blue-100" : "bg-gray-100"
    }">${text}</div>`;
    chatArea.appendChild(el);
    chatArea.scrollTop = chatArea.scrollHeight;
  }

  send.addEventListener("click", async () => {
    const msg = input.value.trim();
    if (!msg) return;
    append("user", msg);
    input.value = "";
    append("assistant", "...");
    try {
      const res = await fetch("/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg }),
      });
      const data = await res.json();
      const last = chatArea.lastElementChild;
      if (last) last.remove();
      append("assistant", data.reply || "Tidak ada balasan.");
    } catch (err) {
      console.error(err);
      append("assistant", "Error: " + err.message);
    }
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") send.click();
  });
});
