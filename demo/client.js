// demo/client.js
const crypto = require("crypto");
const axios = require("axios");
const { getAddress } = require("../helpers/index.js");

// generate keypair
function generateKeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", {
    namedCurve: "secp256k1",
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  const address = getAddress(publicKey);
  return { publicKey, privateKey, address };
}

// sign payload
function signTransaction(privateKey, payload) {
  const sign = crypto.createSign("SHA256");
  sign.update(JSON.stringify(payload));
  sign.end();
  return sign.sign(privateKey, "hex");
}

// send transaction
async function sendTransaction(sender, privateKey, receiver, amount, publicKey) {
  const payload = { sender, receiver, amount };
  const signature = signTransaction(privateKey, payload);

  // IMPORTANT: encode the PEM as-is to base64 (keep newlines)
  const encodedPublicKey = Buffer.from(publicKey, "utf8").toString("base64");

  try {
    const res = await axios.post("http://localhost:3000/transaction", {
      ...payload,
      signature,
      publicKey: encodedPublicKey,
    }, { timeout: 5000 });
    return res.data;
  } catch (err) {
    // better error output
    if (err.response) {
      // server returned a response
      throw new Error(JSON.stringify(err.response.data));
    } else if (err.request) {
      // no response received
      throw new Error("No response from server (network error / server down)");
    } else {
      throw new Error("Axios error: " + err.message);
    }
  }
}

// main demo wrapped in try/catch to prevent unhandled rejection
(async () => {
  try {
    const firman = generateKeyPair();
    const iping = generateKeyPair();

    console.log("Firman address: ", firman.address);
    console.log("Iping address: ", iping.address);

    try {
      const r = await sendTransaction(firman.address, firman.privateKey, iping.address, 50, firman.publicKey);
      console.log("✅ Server response:", r);
    } catch (e) {
      console.error("❌ Error:", e.message);
    }

    // read balances
    try {
      const bf = await axios.get(`http://localhost:3000/balance/${firman.address}`, { timeout: 3000 });
      const bi = await axios.get(`http://localhost:3000/balance/${iping.address}`, { timeout: 3000 });
      console.log("Firman balance:", bf.data);
      console.log("Iping balance:", bi.data);
    } catch (e) {
      console.error("❌ Balance fetch error:", e.message);
    }
  } catch (e) {
    console.error("Fatal demo error:", e);
  }
})();