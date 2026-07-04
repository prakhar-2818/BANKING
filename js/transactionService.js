/* ============================================================
   service/TransactionService.js — mirrors service/TransactionService.java
   Implements the conceptual "Transferable" contract: transfer()
   moves money between two accounts as a single atomic operation.
   ============================================================ */

const TransactionService = {
  record(accountNumber, txType, amount, balanceAfter, note = "", relatedAccount = null) {
    const transactions = DataStore.getTransactions();
    const tx = new Transaction(AccountGenerator.generateTxId(), accountNumber, txType, amount, balanceAfter, note, relatedAccount);
    transactions.unshift(tx); // newest first
    DataStore.saveTransactions(transactions);
    return tx;
  },

  // Transferable.transfer(from, to, amount)
  transfer(fromAccountNumber, toAccountNumber, amount, note = "") {
    if (!Validation.isValidAmount(amount)) throw new InvalidAmountException();
    if (fromAccountNumber === toAccountNumber) throw new InvalidAmountException("You can't transfer to the same account.");

    const from = BankService.getAccountByNumber(fromAccountNumber);
    const to = BankService.getAccountByNumber(toAccountNumber); // throws AccountNotFoundException if missing
    BankService._assertActive(from);
    BankService._assertActive(to);

    const minAllowed = from.type === "SAVINGS" ? new SavingsAccount("x", "x").minBalanceAllowed() : new CurrentAccount("x", "x").minBalanceAllowed();
    if (from.balance - amount < minAllowed) {
      throw new InsufficientBalanceException("Insufficient balance to complete this transfer.");
    }

    from.balance = round2(from.balance - amount);
    to.balance = round2(to.balance + amount);
    BankService._saveAccount(from);
    BankService._saveAccount(to);

    const outNote = note ? `To ${to.accountNumber} · ${note}` : `To ${to.accountNumber}`;
    const inNote = note ? `From ${from.accountNumber} · ${note}` : `From ${from.accountNumber}`;
    this.record(from.accountNumber, "TRANSFER_OUT", amount, from.balance, outNote, to.accountNumber);
    this.record(to.accountNumber, "TRANSFER_IN", amount, to.balance, inNote, from.accountNumber);

    return { from, to };
  },

  historyFor(accountNumber) {
    return DataStore.getTransactions().filter((t) => t.accountNumber === accountNumber);
  },

  /* filters: { type: "ALL"|"DEPOSIT"|"WITHDRAW"|"TRANSFER_IN"|"TRANSFER_OUT",
                from: "yyyy-mm-dd", to: "yyyy-mm-dd", query: string } */
  filter(accountNumber, filters = {}) {
    let rows = this.historyFor(accountNumber);
    const { type, from, to, query } = filters;

    if (type && type !== "ALL") rows = rows.filter((t) => t.txType === type);
    if (from) {
      const fromTs = new Date(from + "T00:00:00").getTime();
      rows = rows.filter((t) => new Date(t.timestamp).getTime() >= fromTs);
    }
    if (to) {
      const toTs = new Date(to + "T23:59:59").getTime();
      rows = rows.filter((t) => new Date(t.timestamp).getTime() <= toTs);
    }
    if (query && query.trim()) {
      const q = query.trim().toLowerCase();
      rows = rows.filter(
        (t) => (t.note || "").toLowerCase().includes(q) || (t.relatedAccount || "").toLowerCase().includes(q) || t.id.toLowerCase().includes(q)
      );
    }
    return rows;
  },

  toCsv(accountNumber, rows) {
    const header = "Date,Type,Note,Amount,Balance After,Reference\n";
    const lines = rows.map((t) =>
      [formatDate(t.timestamp), t.txType, `"${(t.note || "").replace(/"/g, '""')}"`, t.amount.toFixed(2), t.balanceAfter.toFixed(2), t.id].join(",")
    );
    return header + lines.join("\n");
  },

  all() {
    return DataStore.getTransactions();
  },
};
