const express = require("express");
const bodyParser = require("body-parser");
const path = require("path");
const db = require("./db");
db.query("SELECT DATABASE() AS db;")
  .then(([rows]) => console.log("✅ Terhubung ke database:", rows[0].db))
  .catch((err) => console.error("❌ Gagal konek:", err.message));

require("dotenv").config();
const fetch = (...args) =>
  import("node-fetch").then(({ default: f }) => f(...args));

const app = express();
const PORT = process.env.PORT || 3000;

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use("/public", express.static(path.join(__dirname, "public")));

/* ---------- ROUTES ---------- */

/* Home redirect to purchases */
app.get("/", (req, res) => res.redirect("/admin/dashboard"));

/* List produk (optional) */
app.get("/admin/produk", async (req, res) => {
  const [rows] = await db.query(
    "SELECT p.*, s.jumlah FROM produk p LEFT JOIN stock s ON s.produk_id = p.id"
  );
  res.render("produk", { products: rows });
});

/* Show purchases + form to create purchase */
app.get("/admin/dashboard", async (req, res) => {
  const [produk] = await db.query("SELECT id, nama, harga FROM produk");
  const [pembelian] = await db.query(
    `SELECT pb.*, p.nama, p.sku FROM pembelian pb JOIN produk p ON p.id = pb.produk_id ORDER BY pb.created_at DESC`
  );
  res.render("dashboard", { produk, pembelian });
});

/* Create purchase (admin input) */
app.post("/admin/dashboard", async (req, res) => {
  try {
    const { produk_id, qty, pembeli } = req.body;
    const [prod] = await db.query("SELECT harga FROM produk WHERE id = ?", [
      produk_id,
    ]);
    if (!prod.length) return res.status(400).send("Produk tidak ditemukan");
    const harga = prod[0].harga;
    const total = harga * parseInt(qty, 10);

    // check stock
    const [stRows] = await db.query(
      "SELECT jumlah FROM stock WHERE produk_id = ?",
      [produk_id]
    );
    if (stRows.length && stRows[0].jumlah < qty) {
      return res.status(400).send("Stock tidak cukup");
    }

    // insert pembelian
    const [ins] = await db.query(
      "INSERT INTO pembelian (produk_id, qty, total, pembeli, status) VALUES (?,?,?,?,?)",
      [produk_id, qty, total, pembeli || null, "completed"]
    );

    // decrement stock
    await db.query("UPDATE stock SET jumlah = jumlah - ? WHERE produk_id = ?", [
      qty,
      produk_id,
    ]);

    res.redirect("/admin/dashboard");
  } catch (err) {
    console.error(err);
    res.status(500).send("Server error");
  }
});

/* Cancel purchase (AJAX) */
app.post("/admin/dashboard/:id/cancel", async (req, res) => {
  const id = req.params.id;
  try {
    const [rows] = await db.query("SELECT * FROM pembelian WHERE id = ?", [id]);
    if (!rows.length)
      return res
        .status(404)
        .json({ success: false, message: "Pembelian tidak ditemukan" });

    const pemb = rows[0];
    if (pemb.status === "cancelled") {
      return res.json({ success: false, message: "Sudah dibatalkan" });
    }

    // set status cancelled and returned stock
    await db.query(
      "UPDATE pembelian SET status = ?, cancelled_at = NOW() WHERE id = ?",
      ["cancelled", id]
    );
    await db.query("UPDATE stock SET jumlah = jumlah + ? WHERE produk_id = ?", [
      pemb.qty,
      pemb.produk_id,
    ]);

    return res.json({ success: true, message: "Pembelian dibatalkan" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

/* Chatbot UI */
app.get("/chat", (req, res) => {
  res.render("chat");
});

/* Chatbot route - proxy ke Groq */
app.post("/chat", async (req, res) => {
  const { message } = req.body;
  const GROQ_API_KEY = process.env.GROQ_API_KEY;
  const MODEL = process.env.GROQ_MODEL || "llama-3.1-8b-instant";

  if (!GROQ_API_KEY)
    return res.status(500).json({ error: "GROQ_API_KEY belum diisi di .env" });

  try {
    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            {
              role: "system",
              content: "Kamu adalah chatbot toko yang membantu admin.",
            },
            { role: "user", content: message },
          ],
          max_tokens: 200,
        }),
      }
    );

    const data = await response.json();
    console.log("Groq response:", data); // Tambahkan ini
    const reply =
      data.choices?.[0]?.message?.content || "Tidak ada balasan dari model";
    res.json({ ok: true, reply });
  } catch (err) {
    console.error("Groq API error:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.listen(PORT, () =>
  console.log(`Server started at http://localhost:${PORT}`)
);
