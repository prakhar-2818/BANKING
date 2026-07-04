/* ============================================================
   model/  — plain-data classes, mirrors the Java model package
   ============================================================ */

class User {
  constructor(id, name, email, username, password) {
    this.id = id;
    this.name = name;
    this.email = email;
    this.username = username;
    this.password = password; // demo only — never store plaintext in a real system
    this.role = "USER";
    this.createdAt = new Date().toISOString();
    this.lastLoginAt = null;
  }
}

class Customer extends User {
  constructor(id, name, email, username, password) {
    super(id, name, email, username, password);
    this.role = "CUSTOMER";
    this.accountNumbers = []; // a customer can hold more than one account
    this.phone = "";
    this.dob = "";
    this.pinHash = null; // 4-digit transaction PIN, set at registration
  }
}

/* A saved payee — lets a customer transfer without retyping account numbers */
class Beneficiary {
  constructor(id, ownerUsername, nickname, accountNumber) {
    this.id = id;
    this.ownerUsername = ownerUsername;
    this.nickname = nickname;
    this.accountNumber = accountNumber;
    this.addedAt = new Date().toISOString();
  }
}

class Admin extends User {
  constructor(id, name, email, username, password) {
    super(id, name, email, username, password);
    this.role = "ADMIN";
  }
}

/* interfaces/Transferable, interfaces/Printable
   JS has no formal interfaces — every BankAccount below implements
   both contracts by convention: .transferTo(other, amount) and .statementLine() */

class BankAccount {
  constructor(accountNumber, ownerUsername, type, openingBalance = 0, nickname = "") {
    this.accountNumber = accountNumber;
    this.ownerUsername = ownerUsername;
    this.type = type; // "SAVINGS" | "CURRENT"
    this.balance = openingBalance;
    this.status = "ACTIVE"; // ACTIVE | FROZEN
    this.createdAt = new Date().toISOString();
    this.nickname = nickname;
  }

  // Printable
  statementLine() {
    return `${this.accountNumber} · ${this.type} · ₹${this.balance.toFixed(2)} · ${this.status}`;
  }

  minBalanceAllowed() {
    return 0;
  }
}

class SavingsAccount extends BankAccount {
  constructor(accountNumber, ownerUsername, openingBalance = 0, nickname = "") {
    super(accountNumber, ownerUsername, "SAVINGS", openingBalance, nickname);
    this.interestRate = 4.0; // % per annum, informational only
  }

  minBalanceAllowed() {
    return 0; // savings accounts simply can't go negative — no minimum balance requirement
  }
}

class CurrentAccount extends BankAccount {
  constructor(accountNumber, ownerUsername, openingBalance = 0, nickname = "") {
    super(accountNumber, ownerUsername, "CURRENT", openingBalance, nickname);
    this.overdraftLimit = 5000; // current accounts may dip below zero, up to this limit
  }

  minBalanceAllowed() {
    return -this.overdraftLimit;
  }
}

class Transaction {
  constructor(id, accountNumber, txType, amount, balanceAfter, note = "", relatedAccount = null) {
    this.id = id;
    this.accountNumber = accountNumber;
    this.txType = txType; // DEPOSIT | WITHDRAW | TRANSFER_IN | TRANSFER_OUT
    this.amount = amount;
    this.balanceAfter = balanceAfter;
    this.note = note;
    this.relatedAccount = relatedAccount;
    this.timestamp = new Date().toISOString();
  }
}
