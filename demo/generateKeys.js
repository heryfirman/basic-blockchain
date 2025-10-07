const crypto = require("crypto");
const { getAddress } = require("../helpers");

function generateKeyPair() {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", {
        namedCurve: "secp256k1",
        publicKeyEncoding: { type: "spki", format: "pem" },
        privateKeyEncoding: { type: "pkcs8", format: "pem" },
    });

    const address = getAddress(publicKey);
    return { publicKey, privateKey, address };
}

(() => {
    const { publicKey, privateKey, address } = generateKeyPair();

    console.log("-------------------------");
    console.log("✅ Generate KEY PAIR");
    console.log("-------------------------");
    
    console.log("Address:");
    console.log(address);
    console.log("\n Public Key:\n", publicKey);
    console.log("\n Private Key:\n", privateKey);
    console.log("-------------------------");
})();