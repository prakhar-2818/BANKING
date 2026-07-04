/* ============================================================
   exception/  — custom error types, mirrors the Java exception package
   ============================================================ */

class InsufficientBalanceException extends Error {
  constructor(message = "Insufficient balance for this transaction.") {
    super(message);
    this.name = "InsufficientBalanceException";
  }
}

class InvalidAmountException extends Error {
  constructor(message = "Amount must be greater than zero.") {
    super(message);
    this.name = "InvalidAmountException";
  }
}

class AccountNotFoundException extends Error {
  constructor(message = "No account found with that number.") {
    super(message);
    this.name = "AccountNotFoundException";
  }
}

class AccountFrozenException extends Error {
  constructor(message = "This account is frozen and cannot transact.") {
    super(message);
    this.name = "AccountFrozenException";
  }
}

class AuthException extends Error {
  constructor(message = "Invalid username or password.") {
    super(message);
    this.name = "AuthException";
  }
}

class InvalidPinException extends Error {
  constructor(message = "Incorrect PIN.") {
    super(message);
    this.name = "InvalidPinException";
  }
}

class AccountLockedException extends Error {
  constructor(message = "Too many failed attempts. Try again shortly.") {
    super(message);
    this.name = "AccountLockedException";
  }
}
