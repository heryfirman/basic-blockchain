// index.js
const express = require("express");
const db = require("./db");
const crypto = require("crypto");
const { getBalance, decodePublicKeyFromBase64 } = require("./helpers/index.js");

const app = express();
const PORT = 3000;
const INITIAL_BALANCE = 100;

app.use(express.json()); // built-in body parser

// health
app.get("/", (req, res) => res.send("Mini blockchain node is up"));

// POST /transaction
app.post("/transaction", (req, res) => {
  const { sender, receiver, amount, signature, publicKey } = req.body;

  console.log("Incoming request body:", { sender, receiver, amount, hasSignature: !!signature, hasPubKey: !!publicKey });

  // validation
  if (!sender || !receiver || amount == null || !signature || !publicKey) {
    return res.status(400).json({ error: "Invalid request body" });
  }
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ error: "Invalid amount" });
  }

  let publicKeyPem;
  try {
    publicKeyPem = decodePublicKeyFromBase64(publicKey);
  } catch (err) {
    return res.status(400).json({ error: "Invalid publicKey encoding" });
  }

  // payload must exactly match what client signed
  const payload = JSON.stringify({ sender, receiver, amount: numericAmount });

  try {
    const verify = crypto.createVerify("SHA256");
    verify.update(payload);
    verify.end();

    // verify.verify returns boolean; it may throw if key invalid
    const isValid = verify.verify(publicKeyPem, signature, "hex");

    if (!isValid) {
      return res.status(400).json({ error: "Invalid signature" });
    }
  } catch (err) {
    console.error("Signature verification exception:", err && err.message);
    return res.status(400).json({ error: "Signature verification error" });
  }

  // Check balance and insert atomically via callback style
  db.all("SELECT * FROM transactions", [], (err, rows) => {
    if (err) {
      console.error("DB read error:", err);
      return res.status(500).json({ error: "Database Error" });
    }

    let balance = getBalance(rows, sender);

    // If no history for sender, give initial balance (virtually)
    const senderHasHistory = rows.some(tx => tx.sender === sender || tx.receiver === sender);
    if (!senderHasHistory) {
      balance += INITIAL_BALANCE;
      console.log(`Giving initial balance ${INITIAL_BALANCE} to new wallet ${sender}`);
    }

    if (balance < numericAmount) {
      return res.status(400).json({ error: "Insufficient balance", balance, attempted: numericAmount });
    }

    const stmt = db.prepare("INSERT INTO transactions (sender, receiver, amount, signature) VALUES (?, ?, ?, ?)");
    stmt.run(sender, receiver, numericAmount, signature, function (runErr) {
      if (runErr) {
        console.error("DB insert error:", runErr);
        return res.status(500).json({ error: "Database Error" });
      }
      return res.json({ message: "Transaction accepted", txId: this.lastID, senderBalance: balance - numericAmount });
    });
  });
});

// GET list transactions
app.get("/transactions", (req, res) => {
  db.all("SELECT * FROM transactions ORDER BY id ASC", [], (err, rows) => {
    if (err) return res.status(500).json({ error: "Database Error" });
    res.json(rows);
  });
});

// GET balance
app.get("/balance/:address", (req, res) => {
  const { address } = req.params;
  db.all("SELECT * FROM transactions", [], (err, rows) => {
    if (err) return res.status(500).json({ error: "Database Error" });
    let balance = getBalance(rows, address);
    const hasHistory = rows.some(tx => tx.sender === address || tx.receiver === address);
    if (!hasHistory) balance += INITIAL_BALANCE;
    res.json({ address, balance });
  });
});

// global error handler to avoid crash on unexpected exceptions
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});