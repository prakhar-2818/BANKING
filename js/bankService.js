/* ============================================================
   service/BankService.js — mirrors service/BankService.java
   ============================================================ */

const BankService = {
  openAccount(ownerUsername, accountType, openingBalance = 0, nickname = "") {
    const accounts = DataStore.getAccounts();
    const existingNumbers = new Set(accounts.map((a) => a.accountNumber));
    const accountNumber = AccountGenerator.generate(accountType, existingNumbers);

    const account =
      accountType === "SAVINGS"
        ? new SavingsAccount(accountNumber, ownerUsername, openingBalance, nickname)
        : new CurrentAccount(accountNumber, ownerUsername, openingBalance, nickname);

    accounts.push(account);
    DataStore.saveAccounts(accounts);

    if (openingBalance > 0) {
      TransactionService.record(accountNumber, "DEPOSIT", openingBalance, openingBalance, "Opening deposit");
    }
    return account;
  },

  /* Lets an already-registered customer add a second (or third) account —
     mirrors walking into a branch and opening another product. */
  openAdditionalAccount(username, accountType, openingBalance = 0, nickname = "") {
    const deposit = Number(openingBalance) || 0;
    if (deposit < 0) throw new InvalidAmountException("Opening balance cannot be negative.");

    const account = this.openAccount(username, accountType, deposit, nickname);

    const users = DataStore.getUsers();
    const user = users.find((u) => u.username === username);
    if (user) {
      user.accountNumbers = user.accountNumbers || [];
      user.accountNumbers.push(account.accountNumber);
      DataStore.saveUsers(users);
    }
    return account;
  },

  getAllAccounts() {
    return DataStore.getAccounts();
  },

  getAccountsForUser(username) {
    return DataStore.getAccounts().filter((a) => a.ownerUsername === username);
  },

  getAccountByNumber(accountNumber) {
    const account = DataStore.getAccounts().find((a) => a.accountNumber === accountNumber);
    if (!account) throw new AccountNotFoundException(`No account found with number ${accountNumber}.`);
    return account;
  },

  _saveAccount(updated) {
    const accounts = DataStore.getAccounts();
    const idx = accounts.findIndex((a) => a.accountNumber === updated.accountNumber);
    if (idx === -1) throw new AccountNotFoundException();
    accounts[idx] = updated;
    DataStore.saveAccounts(accounts);
  },

  _assertActive(account) {
    if (account.status === "FROZEN") throw new AccountFrozenException(`Account ${account.accountNumber} is frozen.`);
  },

  deposit(accountNumber, amount) {
    if (!Validation.isValidAmount(amount)) throw new InvalidAmountException();
    const account = this.getAccountByNumber(accountNumber);
    this._assertActive(account);

    account.balance = round2(account.balance + amount);
    this._saveAccount(account);
    TransactionService.record(accountNumber, "DEPOSIT", amount, account.balance, "Cash deposit");
    return account;
  },

  withdraw(accountNumber, amount) {
    if (!Validation.isValidAmount(amount)) throw new InvalidAmountException();
    const account = this.getAccountByNumber(accountNumber);
    this._assertActive(account);

    const minAllowed = account.type === "SAVINGS" ? new SavingsAccount("x", "x").minBalanceAllowed() : new CurrentAccount("x", "x").minBalanceAllowed();
    if (account.balance - amount < minAllowed) {
      throw new InsufficientBalanceException(
        account.type === "SAVINGS"
          ? `Withdrawal declined — insufficient balance.`
          : `Withdrawal declined — this exceeds the ₹${Math.abs(minAllowed)} overdraft limit.`
      );
    }

    account.balance = round2(account.balance - amount);
    this._saveAccount(account);
    TransactionService.record(accountNumber, "WITHDRAW", amount, account.balance, "Cash withdrawal");
    return account;
  },

  setFrozen(accountNumber, frozen) {
    const account = this.getAccountByNumber(accountNumber);
    account.status = frozen ? "FROZEN" : "ACTIVE";
    this._saveAccount(account);
    return account;
  },

  renameAccount(accountNumber, nickname) {
    const trimmed = (nickname || "").trim();
    if (trimmed.length > 24) throw new InvalidAmountException("Account name must be 24 characters or fewer.");
    const account = this.getAccountByNumber(accountNumber);
    account.nickname = trimmed;
    this._saveAccount(account);
    return account;
  },

  getAllUsers() {
    return DataStore.getUsers();
  },

  getCustomers() {
    return DataStore.getUsers().filter((u) => u.role === "CUSTOMER");
  },

  stats() {
    const accounts = DataStore.getAccounts();
    const customers = this.getCustomers();
    const transactions = DataStore.getTransactions();
    const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
    return {
      totalCustomers: customers.length,
      totalAccounts: accounts.length,
      totalBalance: round2(totalBalance),
      totalTransactions: transactions.length,
      frozenAccounts: accounts.filter((a) => a.status === "FROZEN").length,
    };
  },
};

function round2(n) {
  return Math.round(n * 100) / 100;
}
