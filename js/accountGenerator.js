/* ============================================================
   util/AccountGenerator.js — mirrors util/AccountGenerator.java
   ============================================================ */

const AccountGenerator = {
  _random8() {
    let digits = "";
    for (let i = 0; i < 8; i++) digits += Math.floor(Math.random() * 10);
    return digits;
  },

  generate(accountType, existingNumbers) {
    const prefix = accountType === "SAVINGS" ? "SB" : "CA";
    let candidate;
    do {
      candidate = prefix + this._random8();
    } while (existingNumbers.has(candidate));
    return candidate;
  },

  generateTxId() {
    return "TX" + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1000);
  },

  generateUserId() {
    return "U" + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1000);
  },
};
