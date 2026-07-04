/* ============================================================
   database/DataStore.js — mirrors database/DataStore.java
   In the Java version this reads/writes data/accounts.txt and
   data/transactions.txt. In the browser there is no filesystem,
   so localStorage plays the same role: a durable key/value store
   that survives a page refresh.
   ============================================================ */

const DataStore = {
  KEYS: {
    USERS: "bank_users",
    ACCOUNTS: "bank_accounts",
    TRANSACTIONS: "bank_transactions",
    SESSION: "bank_session",
    BENEFICIARIES: "bank_beneficiaries",
    LOGIN_ATTEMPTS: "bank_login_attempts",
  },

  _read(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error("DataStore read failed for", key, e);
      return [];
    }
  },

  _write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },

  getUsers() {
    return this._read(this.KEYS.USERS);
  },
  saveUsers(users) {
    this._write(this.KEYS.USERS, users);
  },

  getAccounts() {
    return this._read(this.KEYS.ACCOUNTS);
  },
  saveAccounts(accounts) {
    this._write(this.KEYS.ACCOUNTS, accounts);
  },

  getTransactions() {
    return this._read(this.KEYS.TRANSACTIONS);
  },
  saveTransactions(transactions) {
    this._write(this.KEYS.TRANSACTIONS, transactions);
  },

  getBeneficiaries() {
    return this._read(this.KEYS.BENEFICIARIES);
  },
  saveBeneficiaries(list) {
    this._write(this.KEYS.BENEFICIARIES, list);
  },

  getLoginAttempts() {
    try {
      const raw = localStorage.getItem(this.KEYS.LOGIN_ATTEMPTS);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  },
  saveLoginAttempts(map) {
    localStorage.setItem(this.KEYS.LOGIN_ATTEMPTS, JSON.stringify(map));
  },

  getSession() {
    const raw = localStorage.getItem(this.KEYS.SESSION);
    return raw ? JSON.parse(raw) : null;
  },
  setSession(username) {
    localStorage.setItem(this.KEYS.SESSION, JSON.stringify({ username }));
  },
  clearSession() {
    localStorage.removeItem(this.KEYS.SESSION);
  },

  /* Seed a default admin + demo customer once, the first time the app runs,
     so there is something to log in with immediately. */
  seedIfEmpty() {
    const users = this.getUsers();
    if (users.length > 0) return;

    const admin = new Admin("U-ADMIN", "Bank Administrator", "admin@meridian.bank", "admin", "admin123");
    this.saveUsers([admin]);
    this.saveAccounts([]);
    this.saveTransactions([]);
  },
};
