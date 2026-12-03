import User from "./User";
import Account from "./Account";
import Transaction from "./Transaction";
import LedgerEntry from "./LedgerEntry";
import { IdempotencyKey } from "./IdempotencyKey";
import { WebhookEvent } from "./WebhookEvent";
import { Job } from "./Job";

// User relationships
User.hasMany(Account, {
    foreignKey: "userId",
    as: "accounts",
});

Account.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
});

// Account relationships
Account.hasMany(LedgerEntry, {
    foreignKey: "accountId",
    as: "ledgerEntries",
});

LedgerEntry.belongsTo(Account, {
    foreignKey: "accountId",
    as: "account",
});

// Transaction relationships
Transaction.hasMany(LedgerEntry, {
    foreignKey: "transactionId",
    as: "entries",
});

LedgerEntry.belongsTo(Transaction, {
    foreignKey: "transactionId",
    as: "transaction",
});

// Idempotency relationships
Transaction.hasMany(IdempotencyKey, {
    foreignKey: "transactionId",
    as: "idempotencyKeys",
});

IdempotencyKey.belongsTo(Transaction, {
    foreignKey: "transactionId",
    as: "transaction",
});

export {
    User,
    Account,
    Transaction,
    LedgerEntry,
    IdempotencyKey,
    WebhookEvent,
    Job,
};