import { randomUUID } from "node:crypto";
import type { QueryInterface } from "sequelize";

const currencies = ["NGN", "USD", "GBP"] as const;

const systemAccountCodes = currencies.flatMap((currency) => [
    `PAYMENT_CLEARING_${currency}`,
    `PAYOUT_CLEARING_${currency}`,
]);

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        for (const currency of currencies) {
            for (const prefix of ["PAYMENT_CLEARING", "PAYOUT_CLEARING"]) {
                const code = `${prefix}_${currency}`;

                await queryInterface.sequelize.query(
                    `
                        INSERT INTO accounts (
                            id,
                            code,
                            currency,
                            account_type,
                            ledger_balance,
                            reserved_balance,
                            status,
                            created_at,
                            updated_at
                        )
                        VALUES (
                            :id,
                            :code,
                            :currency,
                            'SYSTEM',
                            0,
                            0,
                            'ACTIVE',
                            CURRENT_TIMESTAMP,
                            CURRENT_TIMESTAMP
                        )
                        ON CONFLICT (code) DO NOTHING
                    `,
                    {
                        replacements: {
                            id: randomUUID(),
                            code,
                            currency,
                        },
                        transaction,
                    }
                );
            }
        }
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.query(
        "DELETE FROM accounts WHERE code IN (:codes)",
        {
            replacements: {
                codes: systemAccountCodes,
            },
        }
    );
}