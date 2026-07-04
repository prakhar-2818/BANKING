# Meridian — Banking System (HTML/CSS/JS)

A self-contained, front-end-only banking app. No server, no build step —
open `index.html` in a browser and it runs. Data is kept in the browser's
`localStorage`, so it persists across refreshes but stays local to your machine.

## Run it

Just double-click `index.html`, or serve the folder locally:

```bash
cd banking-system
python3 -m http.server 8000
# then open http://localhost:8000
```

## Demo login

- **Admin:** `admin` / `admin123`
- **Customer:** register a new account from the "Open an account" tab.

## Features

- Register as a Customer with a **Savings** (4% p.a., no minimum balance)
  or **Current** (₹5,000 overdraft) account, with phone/DOB and a 4-digit
  transaction PIN captured at sign-up
- **PIN-verified transfers and withdrawals** — every money-out action opens a
  review screen (amount, recipient, note) that you confirm with your PIN
- **Masked account numbers** on the account card, with a Show/Hide toggle
- **Saved payees (beneficiaries)** — save an account as a payee while
  transferring, or add one directly; reuse them with one click
- **Multiple accounts per customer** — open a second Savings/Current account
  from the dashboard, give each one a nickname (e.g. "Salary Account",
  "Travel Fund") to tell them apart, and switch between them with an
  account-chip switcher
- **Statement tools** — filter the ledger by type/date/keyword, export to
  CSV, or print a receipt for any single transaction
- **Profile & security** — edit name/email/phone, change your password, or
  change your transaction PIN
- **Login security simulation** — 3 failed logins triggers a temporary
  lockout, a "last login" banner appears after signing in, "Forgot password"
  lets you reset via username + email, and idle sessions auto-log-out after
  5 minutes
- Deposit / withdraw with balance-rule validation, full transaction history
- Admin dashboard: bank-wide stats, every customer/account, freeze/unfreeze
  accounts, full transaction feed

## How this maps to the original Java package layout

The original `Banking-System/` folder was designed for a Java console app.
This JS version keeps the same separation of concerns, just in the browser:

| Java package/file            | JS equivalent                  | Notes |
|-------------------------------|----------------------------------|-------|
| `model/User.java` etc.        | `js/models.js`                  | `User`, `Customer`, `Admin`, `BankAccount`, `SavingsAccount`, `CurrentAccount`, `Transaction` classes |
| `interfaces/Transferable.java`| `TransactionService.transfer()` | JS has no formal interfaces, so the contract is implemented by convention |
| `interfaces/Printable.java`   | `BankAccount.statementLine()`   | same idea, method-by-convention |
| `service/BankService.java`    | `js/bankService.js`             | accounts, deposit/withdraw, freeze, stats |
| `service/LoginService.java`   | `js/loginService.js`            | register / login / session |
| `service/TransactionService.java` | `js/transactionService.js`  | transfers, filtering, CSV export |
| *(new)* Beneficiary service       | `js/beneficiaryService.js`  | saved payees, not in the original layout but a natural extension |
| `util/AccountGenerator.java`  | `js/accountGenerator.js`        | generates `SB########` / `CA########` account numbers |
| `util/Validation.java`        | `js/validation.js`              | input validation |
| `exception/*.java`            | `js/exceptions.js`              | `InsufficientBalanceException`, `InvalidAmountException`, etc. as `Error` subclasses |
| `database/DataStore.java`     | `js/dataStore.js`               | reads/writes `localStorage` instead of `accounts.txt` / `transactions.txt` |
| `main/Main.java`              | `js/app.js` (`App` object)      | wires everything to the UI and handles all DOM events |

## Folder structure

```
banking-system/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── models.js
│   ├── exceptions.js
│   ├── validation.js
│   ├── accountGenerator.js
│   ├── dataStore.js
│   ├── bankService.js
│   ├── transactionService.js
│   ├── beneficiaryService.js
│   ├── loginService.js
│   └── app.js
└── README.md
```

## If you later want the real Java backend

This static app is a complete, working simulation. If you want to wire it up
to an actual Java backend later, the cleanest path is to expose the same
service methods (`register`, `login`, `deposit`, `withdraw`, `transfer`,
`getAccountByNumber`, `stats`, …) as REST endpoints (e.g. with Spark Java or
Spring Boot) and swap the bodies of the JS service files to call `fetch()`
against those endpoints instead of `DataStore`. The model classes, validation
rules, and UI wouldn't need to change.
