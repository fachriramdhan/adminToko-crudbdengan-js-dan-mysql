document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".cancel-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = btn.getAttribute("data-id");
      if (!confirm("Yakin batalkan pembelian #" + id + " ?")) return;
      try {
        const res = await fetch("/admin/dashboard/" + id + "/cancel", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        });
        const data = await res.json();
        if (data.success) {
          // update UI: ubah status dan hapus tombol
          const row = document.getElementById("row-" + id);
          if (row) {
            row.querySelector("[data-status]").textContent = "cancelled";
            const tdAksi = row.querySelector("td:last-child");
            tdAksi.innerHTML =
              '<span class="text-sm text-gray-500">Cancelled</span>';
          }
          alert(data.message);
        } else {
          alert(data.message || "Gagal");
        }
      } catch (err) {
        console.error(err);
        alert("Error saat membatalkan");
      }
    });
  });
});
