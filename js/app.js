/* ============================================================
   main/App.js — mirrors main/Main.java, the entry point that
   wires services to the (here, HTML) presentation layer.
   ============================================================ */

const SESSION_TIMEOUT_MS = 5 * 60 * 1000; // auto-logout after 5 minutes idle

const App = {
  currentUser: null,
  currentAccount: null,
  _revealAccountNumber: false,
  _idleTimer: null,

  init() {
    DataStore.seedIfEmpty();
    this.bindAuthEvents();
    this.bindAppEvents();
    this.bindModalEvents();
    this.bindIdleTimer();

    const user = LoginService.currentUser();
    if (user) {
      this.enterApp(user, null);
    } else {
      this.showAuth();
    }
  },

  /* ---------- AUTH SCREEN ---------- */

  bindAuthEvents() {
    document.querySelectorAll(".tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const isLogin = btn.dataset.tab === "login";
        document.getElementById("loginForm").hidden = !isLogin;
        document.getElementById("registerForm").hidden = isLogin;
        this.clearAuthError();
      });
    });

    document.getElementById("loginForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const username = document.getElementById("loginUsername").value;
      const password = document.getElementById("loginPassword").value;
      try {
        const user = LoginService.login(username, password);
        const previousLoginAt = user.previousLoginAt;
        this.enterApp(user, previousLoginAt);
        e.target.reset();
      } catch (err) {
        this.showAuthError(err.message);
      }
    });

    document.getElementById("registerForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const accountType = document.querySelector('input[name="accountType"]:checked').value;
      try {
        const { user } = LoginService.register({
          name: document.getElementById("regName").value,
          email: document.getElementById("regEmail").value,
          phone: document.getElementById("regPhone").value,
          dob: document.getElementById("regDob").value,
          username: document.getElementById("regUsername").value,
          password: document.getElementById("regPassword").value,
          pin: document.getElementById("regPin").value,
          accountType,
          openingBalance: document.getElementById("regOpening").value,
          accountNickname: document.getElementById("regNickname").value,
        });
        DataStore.setSession(user.username);
        this.toast(`Welcome, ${user.name.split(" ")[0]} — your account is open.`, "credit");
        this.enterApp(user, null);
        e.target.reset();
      } catch (err) {
        this.showAuthError(err.message);
      }
    });

    document.getElementById("forgotPasswordLink").addEventListener("click", () => {
      this.showModal(`
        <h2>Reset your password</h2>
        <p class="modal-sub">Confirm your username and the email on file. In a real bank this step would be a verified OTP or email link.</p>
        <form id="resetPasswordForm" class="stack-form">
          <label class="field"><span>Username</span><input type="text" id="resetUsername" required /></label>
          <label class="field"><span>Email on file</span><input type="email" id="resetEmail" required /></label>
          <label class="field"><span>New password</span><input type="password" id="resetNewPassword" required /></label>
          <p id="resetError" class="error-text" hidden></p>
          <div class="modal-actions">
            <button type="button" class="btn-ghost" data-close-modal>Cancel</button>
            <button type="submit" class="btn-primary">Reset password</button>
          </div>
        </form>
      `);
      document.getElementById("resetPasswordForm").addEventListener("submit", (e) => {
        e.preventDefault();
        try {
          LoginService.resetPassword(
            document.getElementById("resetUsername").value,
            document.getElementById("resetEmail").value,
            document.getElementById("resetNewPassword").value
          );
          this.closeModal();
          this.toast("Password reset. Log in with your new password.", "credit");
        } catch (err) {
          const el = document.getElementById("resetError");
          el.textContent = err.message;
          el.hidden = false;
        }
      });
    });
  },

  showAuthError(msg) {
    const el = document.getElementById("authError");
    el.textContent = msg;
    el.hidden = false;
  },
  clearAuthError() {
    document.getElementById("authError").hidden = true;
  },

  showAuth() {
    document.getElementById("authScreen").hidden = false;
    document.getElementById("appShell").hidden = true;
  },

  /* ---------- MODAL SYSTEM ---------- */

  bindModalEvents() {
    document.getElementById("modalOverlay").addEventListener("click", (e) => {
      if (e.target.id === "modalOverlay") this.closeModal();
    });
    document.addEventListener("click", (e) => {
      if (e.target.matches("[data-close-modal]")) this.closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.closeModal();
    });
  },

  showModal(innerHtml) {
    document.getElementById("modalBox").innerHTML = innerHtml;
    document.getElementById("modalOverlay").hidden = false;
  },
  closeModal() {
    document.getElementById("modalOverlay").hidden = true;
    document.getElementById("modalBox").innerHTML = "";
  },

  /* A reusable PIN-confirmation step for sensitive money movements. */
  requestPinConfirmation({ title, summaryHtml, onConfirm }) {
    this.showModal(`
      <h2>${title}</h2>
      <div class="review-summary">${summaryHtml}</div>
      <form id="pinConfirmForm" class="stack-form">
        <label class="field"><span>Enter your 4-digit PIN to confirm</span>
          <input type="password" inputmode="numeric" maxlength="4" id="pinConfirmInput" required autofocus />
        </label>
        <p id="pinConfirmError" class="error-text" hidden></p>
        <div class="modal-actions">
          <button type="button" class="btn-ghost" data-close-modal>Cancel</button>
          <button type="submit" class="btn-primary">Confirm</button>
        </div>
      </form>
    `);
    document.getElementById("pinConfirmForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const pin = document.getElementById("pinConfirmInput").value;
      try {
        LoginService.verifyPin(this.currentUser.username, pin);
        this.closeModal();
        onConfirm();
      } catch (err) {
        const el = document.getElementById("pinConfirmError");
        el.textContent = err.message;
        el.hidden = false;
      }
    });
  },

  /* ---------- IDLE / SESSION TIMEOUT ---------- */

  bindIdleTimer() {
    ["click", "keydown", "mousemove", "scroll"].forEach((evt) => {
      document.addEventListener(evt, () => this.resetIdleTimer(), { passive: true });
    });
  },
  resetIdleTimer() {
    if (!this.currentUser) return;
    clearTimeout(this._idleTimer);
    this._idleTimer = setTimeout(() => {
      LoginService.logout();
      this.currentUser = null;
      this.currentAccount = null;
      this.showAuth();
      this.toast("You were signed out after 5 minutes of inactivity.", "debit");
    }, SESSION_TIMEOUT_MS);
  },

  /* ---------- APP SHELL ---------- */

  bindAppEvents() {
    document.getElementById("logoutBtn").addEventListener("click", () => {
      LoginService.logout();
      this.currentUser = null;
      this.currentAccount = null;
      clearTimeout(this._idleTimer);
      this.showAuth();
    });

    document.querySelectorAll(".tabbar-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.switchView(btn.dataset.view));
    });

    document.getElementById("depositForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("depositAmount");
      try {
        BankService.deposit(this.currentAccount.accountNumber, Number(input.value));
        this.toast("Deposit successful.", "credit");
        input.value = "";
        this.refreshCustomerViews();
      } catch (err) {
        this.toast(err.message, "debit");
      }
    });

    document.getElementById("withdrawForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const amount = Number(document.getElementById("withdrawAmount").value);
      if (!Validation.isValidAmount(amount)) return this.toast("Enter a valid amount.", "debit");
      this.requestPinConfirmation({
        title: "Confirm withdrawal",
        summaryHtml: `<div class="review-row"><span>From</span><strong class="mono">${this.currentAccount.accountNumber}</strong></div>
                      <div class="review-row"><span>Amount</span><strong>₹${amount.toFixed(2)}</strong></div>`,
        onConfirm: () => {
          try {
            BankService.withdraw(this.currentAccount.accountNumber, amount);
            this.toast("Withdrawal successful.", "credit");
            document.getElementById("withdrawAmount").value = "";
            this.refreshCustomerViews();
          } catch (err) {
            this.toast(err.message, "debit");
          }
        },
      });
    });

    document.getElementById("transferForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const to = document.getElementById("transferTo").value.trim().toUpperCase();
      const amount = Number(document.getElementById("transferAmount").value);
      const note = document.getElementById("transferNote").value.trim();
      const saveAsPayee = document.getElementById("saveBeneficiary").checked;

      if (!Validation.isValidAmount(amount)) return this.toast("Enter a valid amount.", "debit");
      let recipient;
      try {
        recipient = BankService.getAccountByNumber(to);
      } catch (err) {
        return this.toast(err.message, "debit");
      }

      this.requestPinConfirmation({
        title: "Review transfer",
        summaryHtml: `<div class="review-row"><span>From</span><strong class="mono">${this.currentAccount.accountNumber}</strong></div>
                      <div class="review-row"><span>To</span><strong class="mono">${recipient.accountNumber}</strong></div>
                      <div class="review-row"><span>Amount</span><strong>₹${amount.toFixed(2)}</strong></div>
                      ${note ? `<div class="review-row"><span>Note</span><strong>${escapeHtml(note)}</strong></div>` : ""}`,
        onConfirm: () => {
          try {
            TransactionService.transfer(this.currentAccount.accountNumber, to, amount, note);
            if (saveAsPayee) {
              try {
                BeneficiaryService.add(this.currentUser.username, note || to, to);
              } catch (_) { /* silently skip if already saved */ }
            }
            this.toast(`₹${amount.toFixed(2)} sent to ${to}.`, "credit");
            document.getElementById("transferForm").reset();
            this.refreshCustomerViews();
          } catch (err) {
            this.toast(err.message, "debit");
          }
        },
      });
    });

    document.getElementById("addBeneficiaryForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const nameInput = document.getElementById("newBeneficiaryName");
      const accInput = document.getElementById("newBeneficiaryAccount");
      try {
        BeneficiaryService.add(this.currentUser.username, nameInput.value, accInput.value);
        nameInput.value = "";
        accInput.value = "";
        this.toast("Payee saved.", "credit");
        this.renderBeneficiaries();
      } catch (err) {
        this.toast(err.message, "debit");
      }
    });

    document.getElementById("openNewAccountBtn").addEventListener("click", () => {
      this.showModal(`
        <h2>Open another account</h2>
        <form id="newAccountForm" class="stack-form">
          <span class="field-label">Account type</span>
          <div class="radio-row">
            <label class="radio-card"><input type="radio" name="newAccountType" value="SAVINGS" checked />
              <span class="radio-title">Savings</span><span class="radio-sub">4.0% p.a. · no minimum balance</span></label>
            <label class="radio-card"><input type="radio" name="newAccountType" value="CURRENT" />
              <span class="radio-title">Current</span><span class="radio-sub">₹5,000 overdraft</span></label>
          </div>
          <label class="field"><span>Opening deposit (optional)</span><input type="number" id="newAccountOpening" min="0" step="0.01" placeholder="0.00" /></label>
          <label class="field"><span>Account nickname (optional)</span><input type="text" id="newAccountNickname" maxlength="24" placeholder="e.g. Travel Fund" /></label>
          <div class="modal-actions">
            <button type="button" class="btn-ghost" data-close-modal>Cancel</button>
            <button type="submit" class="btn-primary">Open account</button>
          </div>
        </form>
      `);
      document.getElementById("newAccountForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const type = document.querySelector('input[name="newAccountType"]:checked').value;
        const opening = Number(document.getElementById("newAccountOpening").value) || 0;
        const nickname = document.getElementById("newAccountNickname").value;
        try {
          const account = BankService.openAdditionalAccount(this.currentUser.username, type, opening, nickname);
          this.currentUser = LoginService.currentUser();
          this.currentAccount = account;
          this.closeModal();
          this.toast(`New ${type === "SAVINGS" ? "Savings" : "Current"} account opened.`, "credit");
          this.switchView("overview");
        } catch (err) {
          this.toast(err.message, "debit");
        }
      });
    });

    ["filterType", "filterFrom", "filterTo", "filterQuery"].forEach((id) => {
      document.getElementById(id).addEventListener("input", () => this.renderLedger());
      document.getElementById(id).addEventListener("change", () => this.renderLedger());
    });
    document.getElementById("exportCsvBtn").addEventListener("click", () => this.exportLedgerCsv());

    document.getElementById("profileForm").addEventListener("submit", (e) => {
      e.preventDefault();
      try {
        const updated = LoginService.updateProfile(this.currentUser.username, {
          name: document.getElementById("profileName").value,
          email: document.getElementById("profileEmail").value,
          phone: document.getElementById("profilePhone").value,
        });
        this.currentUser = updated;
        document.getElementById("userName").textContent = `${updated.name} · Customer`;
        this.toast("Profile updated.", "credit");
      } catch (err) {
        this.toast(err.message, "debit");
      }
    });

    document.getElementById("passwordForm").addEventListener("submit", (e) => {
      e.preventDefault();
      try {
        LoginService.changePassword(this.currentUser.username, document.getElementById("currentPassword").value, document.getElementById("newPassword").value);
        e.target.reset();
        this.toast("Password updated.", "credit");
      } catch (err) {
        this.toast(err.message, "debit");
      }
    });

    document.getElementById("pinForm").addEventListener("submit", (e) => {
      e.preventDefault();
      try {
        LoginService.setPin(this.currentUser.username, document.getElementById("pinCurrentPassword").value, document.getElementById("newPin").value);
        e.target.reset();
        this.toast("Transaction PIN updated.", "credit");
      } catch (err) {
        this.toast(err.message, "debit");
      }
    });
  },

  enterApp(user, previousLoginAt) {
    this.currentUser = user;
    document.getElementById("authScreen").hidden = true;
    document.getElementById("appShell").hidden = false;
    document.getElementById("userName").textContent = `${user.name} · ${user.role === "ADMIN" ? "Admin" : "Customer"}`;

    const isAdmin = user.role === "ADMIN";
    document.getElementById("navAdmin").hidden = !isAdmin;
    document.getElementById("navOverview").hidden = isAdmin;
    document.getElementById("navTransfer").hidden = isAdmin;
    document.getElementById("navLedger").hidden = isAdmin;
    document.getElementById("navProfile").hidden = isAdmin;

    const banner = document.getElementById("lastLoginBanner");
    if (!isAdmin && previousLoginAt) {
      banner.textContent = `Last login: ${formatDate(previousLoginAt)}`;
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }

    if (!isAdmin) {
      const accounts = BankService.getAccountsForUser(user.username);
      this.currentAccount = accounts[0] || null;
    }

    this.resetIdleTimer();
    this.switchView(isAdmin ? "admin" : "overview");
  },

  switchView(view) {
    document.querySelectorAll(".tabbar-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${view}`));

    if (view === "overview") this.renderOverview();
    if (view === "transfer") { this.renderTransfer(); this.renderBeneficiaries(); }
    if (view === "ledger") this.renderLedger();
    if (view === "profile") this.renderProfile();
    if (view === "admin") this.renderAdmin();
  },

  refreshCustomerViews() {
    this.currentAccount = BankService.getAccountByNumber(this.currentAccount.accountNumber);
    const activeView = document.querySelector(".view.active").id.replace("view-", "");
    this.switchView(activeView);
  },

  /* ---------- RENDERERS ---------- */

  renderAccountSwitcher() {
    const wrap = document.getElementById("accountSwitcher");
    const accounts = BankService.getAccountsForUser(this.currentUser.username);
    if (accounts.length <= 1) {
      wrap.innerHTML = "";
      return;
    }
    wrap.innerHTML = accounts
      .map((a) => {
        const active = this.currentAccount && a.accountNumber === this.currentAccount.accountNumber;
        const label = a.nickname ? escapeHtml(a.nickname) : (a.type === "SAVINGS" ? "Savings" : "Current");
        return `<button class="account-chip ${active ? "active" : ""}" data-account="${a.accountNumber}">
          ${label} · ····${a.accountNumber.slice(-4)}
        </button>`;
      })
      .join("");
    wrap.querySelectorAll(".account-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        this.currentAccount = BankService.getAccountByNumber(chip.dataset.account);
        this._revealAccountNumber = false;
        this.switchView(document.querySelector(".view.active").id.replace("view-", ""));
      });
    });
  },

  renderOverview() {
    this.renderAccountSwitcher();
    const wrap = document.getElementById("accountCardWrap");
    if (!this.currentAccount) {
      wrap.innerHTML = `<p class="empty-state">No account on file yet.</p>`;
      return;
    }
    const a = this.currentAccount;
    const grouped = a.accountNumber.replace(/(.{4})/g, "$1 ").trim();
    const masked = "•••• •••• " + a.accountNumber.slice(-4);
    const frozen = a.status === "FROZEN";

    wrap.innerHTML = `
      <div class="account-card ${a.type === "SAVINGS" ? "savings" : "current"} ${frozen ? "frozen" : ""}">
        <div class="account-card-top">
          <span class="account-type-badge">${a.type === "SAVINGS" ? "Savings" : "Current"}</span>
          <span class="account-status ${frozen ? "is-frozen" : "is-active"}">${frozen ? "Frozen" : "Active"}</span>
        </div>
        <div class="account-nickname-row">
          <span class="account-nickname">${a.nickname ? escapeHtml(a.nickname) : "Unnamed account"}</span>
          <button type="button" class="edit-name-btn" id="editNicknameBtn" aria-label="Rename this account">Rename</button>
        </div>
        <div class="account-number-row">
          <span class="account-number mono">${this._revealAccountNumber ? grouped : masked}</span>
          <button type="button" class="reveal-btn" id="revealAccountBtn" aria-label="Toggle account number visibility">
            ${this._revealAccountNumber ? "Hide" : "Show"}
          </button>
        </div>
        <div class="account-holder">${this.currentUser.name}</div>
        <div class="account-balance">
          <span class="currency">₹</span><span id="balanceFigure">0.00</span>
        </div>
        <div class="account-card-foot">
          ${a.type === "SAVINGS" ? `${a.interestRate.toFixed(1)}% p.a. interest` : `₹${a.overdraftLimit.toLocaleString()} overdraft limit`}
        </div>
      </div>`;

    document.getElementById("editNicknameBtn").addEventListener("click", () => this.openRenameModal());
    document.getElementById("revealAccountBtn").addEventListener("click", () => {
      this._revealAccountNumber = !this._revealAccountNumber;
      this.renderOverview();
    });

    animateNumber(document.getElementById("balanceFigure"), 0, a.balance, 700);

    const recent = TransactionService.historyFor(a.accountNumber).slice(0, 5);
    document.getElementById("recentActivity").innerHTML = recent.length
      ? recent.map((t) => miniLedgerRow(t)).join("")
      : `<p class="empty-state">No activity yet — make your first deposit.</p>`;
  },

  openRenameModal() {
    const a = this.currentAccount;
    this.showModal(`
      <h2>Rename account</h2>
      <p class="modal-sub">Give ${a.accountNumber} a name you'll recognize — this only changes what you see, not the account itself.</p>
      <form id="renameForm" class="stack-form">
        <label class="field"><span>Account name</span>
          <input type="text" id="renameInput" maxlength="24" placeholder="e.g. Salary Account" value="${a.nickname ? escapeHtml(a.nickname) : ""}" />
        </label>
        <div class="modal-actions">
          <button type="button" class="btn-ghost" data-close-modal>Cancel</button>
          <button type="submit" class="btn-primary">Save name</button>
        </div>
      </form>
    `);
    document.getElementById("renameInput").focus();
    document.getElementById("renameForm").addEventListener("submit", (e) => {
      e.preventDefault();
      try {
        BankService.renameAccount(a.accountNumber, document.getElementById("renameInput").value);
        this.closeModal();
        this.toast("Account renamed.", "credit");
        this.refreshCustomerViews();
      } catch (err) {
        this.toast(err.message, "debit");
      }
    });
  },

  renderTransfer() {
    this.renderAccountSwitcher();
    if (!this.currentAccount) return;
    document.querySelector("#view-transfer .view-sub").textContent =
      `Sending from ${this.currentAccount.accountNumber} · Balance ₹${this.currentAccount.balance.toFixed(2)}`;
  },

  renderBeneficiaries() {
    const list = BeneficiaryService.listFor(this.currentUser.username);
    const el = document.getElementById("beneficiaryList");
    el.innerHTML = list.length
      ? list
          .map(
            (b) => `<div class="beneficiary-row">
              <div>
                <div class="beneficiary-name">${escapeHtml(b.nickname)}</div>
                <div class="beneficiary-account mono">${b.accountNumber}</div>
              </div>
              <div class="beneficiary-actions">
                <button type="button" class="btn-ghost small" data-use-beneficiary="${b.accountNumber}">Use</button>
                <button type="button" class="btn-ghost small" data-remove-beneficiary="${b.id}">Remove</button>
              </div>
            </div>`
          )
          .join("")
      : `<p class="empty-state">No saved payees yet.</p>`;

    el.querySelectorAll("[data-use-beneficiary]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("transferTo").value = btn.dataset.useBeneficiary;
        document.getElementById("transferAmount").focus();
      });
    });
    el.querySelectorAll("[data-remove-beneficiary]").forEach((btn) => {
      btn.addEventListener("click", () => {
        BeneficiaryService.remove(this.currentUser.username, btn.dataset.removeBeneficiary);
        this.renderBeneficiaries();
      });
    });
  },

  renderLedger() {
    this.renderAccountSwitcher();
    if (!this.currentAccount) return;
    const filters = {
      type: document.getElementById("filterType").value,
      from: document.getElementById("filterFrom").value,
      to: document.getElementById("filterTo").value,
      query: document.getElementById("filterQuery").value,
    };
    const rows = TransactionService.filter(this.currentAccount.accountNumber, filters);
    const tbody = document.querySelector("#ledgerTable tbody");
    tbody.innerHTML = rows.length
      ? rows.map((t) => ledgerRow(t)).join("")
      : `<tr><td colspan="6" class="empty-state">No matching transactions.</td></tr>`;

    tbody.querySelectorAll("[data-receipt]").forEach((btn) => {
      btn.addEventListener("click", () => this.openReceipt(btn.dataset.receipt));
    });
  },

  exportLedgerCsv() {
    if (!this.currentAccount) return;
    const filters = {
      type: document.getElementById("filterType").value,
      from: document.getElementById("filterFrom").value,
      to: document.getElementById("filterTo").value,
      query: document.getElementById("filterQuery").value,
    };
    const rows = TransactionService.filter(this.currentAccount.accountNumber, filters);
    if (!rows.length) return this.toast("Nothing to export for these filters.", "debit");
    const csv = TransactionService.toCsv(this.currentAccount.accountNumber, rows);
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${this.currentAccount.accountNumber}-statement.csv`;
    link.click();
    URL.revokeObjectURL(url);
  },

  openReceipt(txId) {
    const t = TransactionService.all().find((x) => x.id === txId);
    if (!t) return;
    const html = `
      <html><head><title>Receipt · ${t.id}</title>
      <style>
        body { font-family: 'IBM Plex Mono', monospace; padding: 2.5rem; color: #14232b; }
        h1 { font-size: 1.1rem; letter-spacing: 0.08em; text-transform: uppercase; }
        table { width: 100%; border-collapse: collapse; margin-top: 1.5rem; }
        td { padding: 0.5rem 0; border-bottom: 1px dashed #ccc; }
        td:last-child { text-align: right; font-weight: 600; }
        .brand { color: #c9a227; font-weight: 700; }
      </style></head>
      <body>
        <h1><span class="brand">Meridian</span> — Transaction receipt</h1>
        <table>
          <tr><td>Reference</td><td>${t.id}</td></tr>
          <tr><td>Date</td><td>${formatDate(t.timestamp)}</td></tr>
          <tr><td>Account</td><td>${t.accountNumber}</td></tr>
          <tr><td>Type</td><td>${t.txType.replace("_", " ")}</td></tr>
          <tr><td>Note</td><td>${escapeHtml(t.note || "—")}</td></tr>
          <tr><td>Amount</td><td>${txSign(t.txType)}₹${t.amount.toFixed(2)}</td></tr>
          <tr><td>Balance after</td><td>₹${t.balanceAfter.toFixed(2)}</td></tr>
        </table>
      </body></html>`;
    const win = window.open("", "_blank", "width=420,height=560");
    if (!win) return this.toast("Allow pop-ups to view the receipt.", "debit");
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  },

  renderProfile() {
    const u = this.currentUser;
    document.getElementById("profileName").value = u.name;
    document.getElementById("profileEmail").value = u.email;
    document.getElementById("profilePhone").value = u.phone || "";
  },

  renderAdmin() {
    const stats = BankService.stats();
    document.getElementById("statsRow").innerHTML = `
      ${statCard("Customers", stats.totalCustomers)}
      ${statCard("Accounts", stats.totalAccounts)}
      ${statCard("Total balance", `₹${stats.totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}`)}
      ${statCard("Transactions", stats.totalTransactions)}
      ${statCard("Frozen", stats.frozenAccounts)}
    `;

    const users = BankService.getAllUsers();
    const accounts = BankService.getAllAccounts();
    const accBody = document.querySelector("#adminAccountsTable tbody");
    accBody.innerHTML = accounts.length
      ? accounts
          .map((a) => {
            const owner = users.find((u) => u.username === a.ownerUsername);
            const frozen = a.status === "FROZEN";
            return `<tr>
              <td>${owner ? owner.name : "—"}</td>
              <td>${a.ownerUsername}</td>
              <td class="mono">${a.accountNumber}${a.nickname ? `<br><span class="table-subtext">${escapeHtml(a.nickname)}</span>` : ""}</td>
              <td>${a.type === "SAVINGS" ? "Savings" : "Current"}</td>
              <td class="num mono">₹${a.balance.toFixed(2)}</td>
              <td><span class="account-status ${frozen ? "is-frozen" : "is-active"}">${frozen ? "Frozen" : "Active"}</span></td>
              <td><button class="btn-ghost small" data-toggle-freeze="${a.accountNumber}">${frozen ? "Unfreeze" : "Freeze"}</button></td>
            </tr>`;
          })
          .join("")
      : `<tr><td colspan="7" class="empty-state">No customer accounts yet.</td></tr>`;

    accBody.querySelectorAll("[data-toggle-freeze]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const accNum = btn.dataset.toggleFreeze;
        const acc = BankService.getAccountByNumber(accNum);
        BankService.setFrozen(accNum, acc.status !== "FROZEN");
        this.toast(`${accNum} ${acc.status !== "FROZEN" ? "frozen" : "unfrozen"}.`, "credit");
        this.renderAdmin();
      });
    });

    const txBody = document.querySelector("#adminTxTable tbody");
    const allTx = TransactionService.all().slice(0, 50);
    txBody.innerHTML = allTx.length
      ? allTx.map((t) => `<tr>
          <td class="mono">${formatDate(t.timestamp)}</td>
          <td class="mono">${t.accountNumber}</td>
          <td><span class="tx-badge ${txClass(t.txType)}">${t.txType.replace("_", " ")}</span></td>
          <td>${t.note || "—"}</td>
          <td class="num mono ${txClass(t.txType)}">${txSign(t.txType)}₹${t.amount.toFixed(2)}</td>
        </tr>`).join("")
      : `<tr><td colspan="5" class="empty-state">No transactions yet.</td></tr>`;
  },

  /* ---------- TOAST ---------- */

  toast(message, kind = "credit") {
    const el = document.getElementById("toast");
    el.textContent = message;
    el.className = `toast show ${kind}`;
    el.hidden = false;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => (el.hidden = true), 250);
    }, 3200);
  },
};

/* ---------- helpers (util-style free functions) ---------- */

function statCard(label, value) {
  return `<div class="stat-card"><div class="stat-value">${value}</div><div class="stat-label">${label}</div></div>`;
}

function txClass(txType) {
  return txType === "WITHDRAW" || txType === "TRANSFER_OUT" ? "debit" : "credit";
}
function txSign(txType) {
  return txType === "WITHDRAW" || txType === "TRANSFER_OUT" ? "−" : "+";
}

function ledgerRow(t) {
  return `<tr>
    <td class="mono">${formatDate(t.timestamp)}</td>
    <td><span class="tx-badge ${txClass(t.txType)}">${t.txType.replace("_", " ")}</span></td>
    <td>${t.note || "—"}</td>
    <td class="num mono ${txClass(t.txType)}">${txSign(t.txType)}₹${t.amount.toFixed(2)}</td>
    <td class="num mono">₹${t.balanceAfter.toFixed(2)}</td>
    <td><button class="link-btn small" data-receipt="${t.id}">Receipt</button></td>
  </tr>`;
}

function miniLedgerRow(t) {
  return `<div class="mini-row">
    <span class="tx-badge ${txClass(t.txType)}">${t.txType.replace("_", " ")}</span>
    <span class="mini-note">${t.note || "—"}</span>
    <span class="mono ${txClass(t.txType)}">${txSign(t.txType)}₹${t.amount.toFixed(2)}</span>
  </div>`;
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function animateNumber(el, from, to, duration) {
  const start = performance.now();
  function step(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const value = from + (to - from) * eased;
    el.textContent = value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

document.addEventListener("DOMContentLoaded", () => App.init());
