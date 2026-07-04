/* ============================================================
   service/LoginService.js — mirrors service/LoginService.java
   ============================================================ */

const LOCKOUT_THRESHOLD = 3;
const LOCKOUT_MS = 30 * 1000; // 30 seconds, long enough to feel real, short enough to demo

const LoginService = {
  register({ name, email, username, password, phone, dob, pin, accountType, openingBalance, accountNickname }) {
    if (!Validation.isValidName(name)) throw new InvalidAmountException("Enter a full name (at least 2 characters).");
    if (!Validation.isValidEmail(email)) throw new InvalidAmountException("Enter a valid email address.");
    if (!Validation.isValidUsername(username)) throw new InvalidAmountException("Username must be 4-20 letters, numbers or underscores.");
    if (!Validation.isValidPassword(password)) throw new InvalidAmountException("Password must be at least 6 characters.");
    if (!Validation.isValidPhone(phone)) throw new InvalidAmountException("Enter a valid 10-digit phone number.");
    if (!Validation.isValidDob(dob)) throw new InvalidAmountException("You must be 18 or older to open an account.");
    if (!Validation.isValidPin(pin)) throw new InvalidAmountException("Set a 4-digit transaction PIN.");

    const users = DataStore.getUsers();
    if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      throw new InvalidAmountException("That username is already taken.");
    }
    if (users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) {
      throw new InvalidAmountException("An account with that email already exists.");
    }

    const deposit = Number(openingBalance) || 0;
    if (deposit < 0) throw new InvalidAmountException("Opening balance cannot be negative.");

    const customer = new Customer(AccountGenerator.generateUserId(), name.trim(), email.trim(), username.trim(), password);
    customer.phone = phone.trim();
    customer.dob = dob;
    customer.pinHash = pin; // demo only — a real system would hash + salt this

    const account = BankService.openAccount(customer.username, accountType, deposit, (accountNickname || "").trim());
    customer.accountNumbers.push(account.accountNumber);

    users.push(customer);
    DataStore.saveUsers(users);

    return { user: customer, account };
  },

  /* ---------- login with a simple lockout simulation ---------- */

  lockoutStatus(username) {
    const attempts = DataStore.getLoginAttempts();
    const record = attempts[username.toLowerCase()];
    if (!record || !record.lockedUntil) return { locked: false };
    const remaining = record.lockedUntil - Date.now();
    if (remaining <= 0) return { locked: false };
    return { locked: true, remainingMs: remaining };
  },

  _registerFailedAttempt(username) {
    const key = username.toLowerCase();
    const attempts = DataStore.getLoginAttempts();
    const record = attempts[key] || { count: 0, lockedUntil: null };
    record.count += 1;
    if (record.count >= LOCKOUT_THRESHOLD) {
      record.lockedUntil = Date.now() + LOCKOUT_MS;
      record.count = 0;
    }
    attempts[key] = record;
    DataStore.saveLoginAttempts(attempts);
  },

  _clearFailedAttempts(username) {
    const attempts = DataStore.getLoginAttempts();
    delete attempts[username.toLowerCase()];
    DataStore.saveLoginAttempts(attempts);
  },

  login(username, password) {
    const status = this.lockoutStatus(username);
    if (status.locked) {
      const secs = Math.ceil(status.remainingMs / 1000);
      throw new AccountLockedException(`Too many failed attempts. Try again in ${secs}s.`);
    }

    const users = DataStore.getUsers();
    const user = users.find((u) => u.username.toLowerCase() === username.trim().toLowerCase());
    if (!user || user.password !== password) {
      this._registerFailedAttempt(username);
      throw new AuthException("Invalid username or password.");
    }

    this._clearFailedAttempts(username);
    const previousLoginAt = user.lastLoginAt;
    user.lastLoginAt = new Date().toISOString();
    this._saveUser(user);
    DataStore.setSession(user.username);
    return { ...user, previousLoginAt };
  },

  logout() {
    DataStore.clearSession();
  },

  currentUser() {
    const session = DataStore.getSession();
    if (!session) return null;
    const users = DataStore.getUsers();
    return users.find((u) => u.username === session.username) || null;
  },

  _saveUser(updated) {
    const users = DataStore.getUsers();
    const idx = users.findIndex((u) => u.username === updated.username);
    if (idx !== -1) {
      users[idx] = updated;
      DataStore.saveUsers(users);
    }
  },

  /* ---------- PIN verification for sensitive actions ---------- */

  verifyPin(username, pin) {
    const users = DataStore.getUsers();
    const user = users.find((u) => u.username === username);
    if (!user || user.pinHash !== pin) throw new InvalidPinException("Incorrect PIN. Please try again.");
    return true;
  },

  setPin(username, currentPassword, newPin) {
    if (!Validation.isValidPin(newPin)) throw new InvalidAmountException("PIN must be exactly 4 digits.");
    const user = this._requireUser(username);
    if (user.password !== currentPassword) throw new AuthException("Current password is incorrect.");
    user.pinHash = newPin;
    this._saveUser(user);
  },

  /* ---------- profile & security ---------- */

  _requireUser(username) {
    const user = DataStore.getUsers().find((u) => u.username === username);
    if (!user) throw new AuthException("User not found.");
    return user;
  },

  updateProfile(username, { name, email, phone }) {
    if (!Validation.isValidName(name)) throw new InvalidAmountException("Enter a full name (at least 2 characters).");
    if (!Validation.isValidEmail(email)) throw new InvalidAmountException("Enter a valid email address.");
    if (!Validation.isValidPhone(phone)) throw new InvalidAmountException("Enter a valid 10-digit phone number.");

    const users = DataStore.getUsers();
    if (users.some((u) => u.username !== username && u.email.toLowerCase() === email.trim().toLowerCase())) {
      throw new InvalidAmountException("Another account already uses that email.");
    }
    const user = this._requireUser(username);
    user.name = name.trim();
    user.email = email.trim();
    user.phone = phone.trim();
    this._saveUser(user);
    return user;
  },

  changePassword(username, currentPassword, newPassword) {
    if (!Validation.isValidPassword(newPassword)) throw new InvalidAmountException("New password must be at least 6 characters.");
    const user = this._requireUser(username);
    if (user.password !== currentPassword) throw new AuthException("Current password is incorrect.");
    user.password = newPassword;
    this._saveUser(user);
  },

  /* Simulated "forgot password" — a real bank would email/SMS a reset link or OTP.
     Here we simply verify the username + email pair match before allowing a reset. */
  resetPassword(username, email, newPassword) {
    if (!Validation.isValidPassword(newPassword)) throw new InvalidAmountException("New password must be at least 6 characters.");
    const user = DataStore.getUsers().find(
      (u) => u.username.toLowerCase() === username.trim().toLowerCase() && u.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (!user) throw new AuthException("No account matches that username and email.");
    user.password = newPassword;
    this._saveUser(user);
    return user;
  },
};
