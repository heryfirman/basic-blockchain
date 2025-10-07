const crypto = require("crypto");

function getAddress(publicKeyPem) {
  return crypto
    .createHash("sha256")
    .update(publicKeyPem, "utf8")
    .digest("hex")
    .slice(0, 40);
}

function getBalance(transactions, address) {
    let balance = 0;
    for (const tx of transactions) {
        if (tx.sender === address ) balance -= tx.amount;
        if (tx.receiver === address ) balance += tx.amount;
    }
    return balance;
}

function decodePublicKeyFromBase64(b64) {
    try {
        const pem = Buffer.from(b64, "base64").toString("utf8");
        if (!pem.includes("BEGIN PUBLIC KEY") || !pem.includes("END PUBLIC KEY")) {
            throw new Error("Decoded public key missing PEM headers");
        }
        return pem;
    } catch (e) {
        throw new Error("Invalid base64 publicKey");
    }
}

module.exports = { getAddress, getBalance, decodePublicKeyFromBase64 };
