/* ============================================================
   service/BeneficiaryService.js — saved payees for faster transfers
   ============================================================ */

const BeneficiaryService = {
  listFor(username) {
    return DataStore.getBeneficiaries().filter((b) => b.ownerUsername === username);
  },

  add(username, nickname, accountNumber) {
    if (!nickname || !nickname.trim()) throw new InvalidAmountException("Give this payee a name.");
    if (!Validation.isValidAccountNumber(accountNumber)) throw new InvalidAmountException("That doesn't look like a valid account number.");
    BankService.getAccountByNumber(accountNumber); // throws AccountNotFoundException if missing

    const list = DataStore.getBeneficiaries();
    if (list.some((b) => b.ownerUsername === username && b.accountNumber === accountNumber)) {
      throw new InvalidAmountException("You've already saved this account.");
    }
    const beneficiary = new Beneficiary(AccountGenerator.generateUserId(), username, nickname.trim(), accountNumber.trim().toUpperCase());
    list.push(beneficiary);
    DataStore.saveBeneficiaries(list);
    return beneficiary;
  },

  remove(username, id) {
    const list = DataStore.getBeneficiaries().filter((b) => !(b.id === id && b.ownerUsername === username));
    DataStore.saveBeneficiaries(list);
  },
};
