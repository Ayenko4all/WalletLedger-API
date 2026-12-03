import { Account } from "../../models";
import { AppError } from "../../shared/errors/AppError";
import { createAccountSchema } from "./account.validation";
import { randomUUID } from "crypto";
import { UniqueConstraintError } from "sequelize";

class AccountService {
    public async createAccount(userId: string, body: unknown) {
        const input = createAccountSchema.parse(body);
        const existingAccount = await Account.findOne({
            where: {
                userId,
                currency: input.currency,
            },
        });

        if (existingAccount) {
            throw new AppError(
                `You already have a ${input.currency} wallet`,
                409
            );
        }

        try {
            const account = await Account.create({
                userId,
                code: `WAL-${randomUUID()}`,
                currency: input.currency,
                accountType: "CUSTOMER",
                ledgerBalance: "0",
                reservedBalance: "0",
                status: "ACTIVE",
            });

            return account;
        } catch (error) {
            if (error instanceof UniqueConstraintError) {
                throw new AppError(
                    `You already have a ${input.currency} wallet`,
                    409
                );
            }

            throw error;
        }
    }

    public async getUserAccounts(userId: string) {
        return Account.findAll({
            where: {
                userId,
                accountType: "CUSTOMER",
            },
            order: [["createdAt", "DESC"]],
        });
    }

    public async getAccountById(userId: string, accountId: string) {
        const account = await Account.findOne({
            where: {
                id: accountId,
                userId,
                accountType: "CUSTOMER",
            },
        });

        if (!account) {
            throw new AppError("Wallet account not found", 404);
        }

        return account;
    }

    public async getAccountBalance(userId: string, accountId: string) {
        const account = await this.getAccountById(userId, accountId);

        const ledgerBalance = BigInt(account.ledgerBalance);
        const reservedBalance = BigInt(account.reservedBalance);
        const availableBalance = ledgerBalance - reservedBalance;

        return {
            accountId: account.id,
            currency: account.currency,
            ledgerBalance: ledgerBalance.toString(),
            reservedBalance: reservedBalance.toString(),
            availableBalance: availableBalance.toString(),
        };
    }
}

export const accountService = new AccountService();

export default accountService;