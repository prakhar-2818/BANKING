/* ============================================================
   util/Validation.js — mirrors util/Validation.java
   ============================================================ */

const Validation = {
  isValidName(name) {
    return typeof name === "string" && name.trim().length >= 2;
  },

  isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  },

  isValidUsername(username) {
    return /^[a-zA-Z0-9_]{4,20}$/.test(username);
  },

  isValidPassword(password) {
    return typeof password === "string" && password.length >= 6;
  },

  isValidAmount(amount) {
    return typeof amount === "number" && !Number.isNaN(amount) && amount > 0;
  },

  isValidAccountNumber(accountNumber) {
    return /^(SB|CA)\d{8}$/.test(accountNumber);
  },

  isValidPhone(phone) {
    return /^\d{10}$/.test(phone);
  },

  isValidPin(pin) {
    return /^\d{4}$/.test(pin);
  },

  isValidDob(dob) {
    if (!dob) return false;
    const d = new Date(dob);
    if (Number.isNaN(d.getTime())) return false;
    const age = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
    return age >= 18 && age < 120;
  },
};
