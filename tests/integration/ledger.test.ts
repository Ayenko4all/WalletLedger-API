import sequelize from "../../src/config/database";
import { Account, Transaction } from "../../src/models";
import ledgerService from "../../src/modules/ledger/ledger.service";

const testLedger = async (): Promise<void> => {
    try {
        await sequelize.authenticate();

        const customerAccount = await Account.findOne({
            where: {
                currency: "NGN",
                accountType: "CUSTOMER",
                status: "ACTIVE",
            },
        });

        const clearingAccount = await Account.findOne({
            where: {
                code: "PAYMENT_CLEARING_NGN",
            },
        });

        if (!customerAccount || !clearingAccount) {
            throw new Error(
                "Customer or clearing account not found"
            );
        }

        const transactionRecord = await Transaction.create({
            reference: `DEP-${Date.now()}`,
            type: "DEPOSIT",
            amount: "10000",
            currency: "NGN",
            status: "PENDING",
            metadata: {
                test: true,
            },
        });

        const result = await ledgerService.postLedgerEntries({
            transactionId: transactionRecord.id,
            entries: [
                {
                    accountId: clearingAccount.id,
                    entryType: "DEBIT",
                    amount: "10000",
                },
                {
                    accountId: customerAccount.id,
                    entryType: "CREDIT",
                    amount: "10000",
                },
            ],
        });

        console.log("Ledger posting result:");
        console.log(result);
    } catch (error) {
        console.error("Ledger test failed:", error);
    } finally {
        await sequelize.close();
    }
};

void testLedger();