import { QueryTypes } from "sequelize";
import sequelize from "../../config/database";
import { dispatchJob } from "../../../worker/job.queue";
import { QueuedJob } from "../../../worker/job.types";

interface AccountReconciliationRow {
    account_id: string;
    account_code: string;
    currency: string;
    account_type: string;
    ledger_balance: string;
    reserved_balance: string;
    calculated_balance: string;
    discrepancy: string;
}

interface TransactionReconciliationRow {
    transaction_id: string;
    reference: string;
    type: string;
    amount: string;
    currency: string;
    status: string;
    debit_total: string;
    credit_total: string;
    entry_count: string;
    account_currency_mismatches: string;
}

interface LedgerBalanceRow {
    currency: string;
    debit_total: string;
    credit_total: string;
    difference: string;
}

interface PendingTransactionRow {
    id: string;
    reference: string;
    type: string;
    amount: string;
    currency: string;
    status: string;
    created_at: Date;
}

export interface ReconciliationReport {
    generatedAt: Date;
    accountSnapshotChecks: {
        totalAccounts: number;
        mismatchedAccounts: AccountReconciliationRow[];
    };
    transactionChecks: {
        totalTransactions: number;
        invalidTransactions: TransactionReconciliationRow[];
    };
    ledgerChecks: {
        balancesByCurrency: LedgerBalanceRow[];
        unbalancedCurrencies: LedgerBalanceRow[];
    };
    pendingTransactions: PendingTransactionRow[];
}

class ReconciliationService {
    public runReconciliation = async (): Promise<ReconciliationReport> => {
    const [
        mismatchedAccounts,
        invalidTransactions,
        ledgerBalances,
        pendingTransactions,
    ] = await Promise.all([
        this.reconcileAccountBalances(),
        this.reconcileTransactions(),
        this.reconcileLedgerTotals(),
        this.findPendingTransactions(),
    ]);

    return {
        generatedAt: new Date(),

        accountSnapshotChecks: {
            totalAccounts: mismatchedAccounts.length,
            mismatchedAccounts,
        },

        transactionChecks: {
            totalTransactions: invalidTransactions.length,
            invalidTransactions,
        },

        ledgerChecks: {
            balancesByCurrency: ledgerBalances,
            unbalancedCurrencies: ledgerBalances.filter(
                (row) => BigInt(row.difference) !== 0n
            ),
        },

        pendingTransactions,
    };
    };

    public async queueReconciliation(): Promise<QueuedJob> {
        return dispatchJob({
            queue: "reconciliation",
            name: "reconciliationJob",
            payload: {},
        });
    }

    private reconcileAccountBalances = async () => {
    return sequelize.query<AccountReconciliationRow>(
        `
        SELECT
            a.id AS account_id,
            a.code AS account_code,
            a.currency,
            a.account_type,
            a.ledger_balance::text AS ledger_balance,
            a.reserved_balance::text AS reserved_balance,

            COALESCE(
                SUM(
                    CASE
                        WHEN le.entry_type = 'CREDIT'
                            THEN le.amount::numeric
                        WHEN le.entry_type = 'DEBIT'
                            THEN -le.amount::numeric
                        ELSE 0
                    END
                ),
                0
            )::text AS calculated_balance,

            (
                a.ledger_balance::numeric -
                COALESCE(
                    SUM(
                        CASE
                            WHEN le.entry_type = 'CREDIT'
                                THEN le.amount::numeric
                            WHEN le.entry_type = 'DEBIT'
                                THEN -le.amount::numeric
                            ELSE 0
                        END
                    ),
                    0
                )
            )::text AS discrepancy

        FROM accounts a

        LEFT JOIN ledger_entries le
            ON le.account_id = a.id

        GROUP BY
            a.id,
            a.code,
            a.currency,
            a.account_type,
            a.ledger_balance,
            a.reserved_balance

        HAVING
            a.ledger_balance::numeric <>
            COALESCE(
                SUM(
                    CASE
                        WHEN le.entry_type = 'CREDIT'
                            THEN le.amount::numeric
                        WHEN le.entry_type = 'DEBIT'
                            THEN -le.amount::numeric
                        ELSE 0
                    END
                ),
                0
            )

        ORDER BY a.code
        `,
        {
            type: QueryTypes.SELECT,
        }
    );
    };

    private reconcileTransactions = async () => {
    return sequelize.query<TransactionReconciliationRow>(
        `
        SELECT
            t.id AS transaction_id,
            t.reference,
            t.type,
            t.amount::text AS amount,
            t.currency,
            t.status,

            COALESCE(
                SUM(
                    CASE
                        WHEN le.entry_type = 'DEBIT'
                            THEN le.amount::numeric
                        ELSE 0
                    END
                ),
                0
            )::text AS debit_total,

            COALESCE(
                SUM(
                    CASE
                        WHEN le.entry_type = 'CREDIT'
                            THEN le.amount::numeric
                        ELSE 0
                    END
                ),
                0
            )::text AS credit_total,

            COUNT(le.id)::text AS entry_count,

            COUNT(
                CASE
                    WHEN le.currency <> t.currency
                        THEN 1
                END
            )::text AS account_currency_mismatches

        FROM transactions t

        LEFT JOIN ledger_entries le
            ON le.transaction_id = t.id

        GROUP BY
            t.id,
            t.reference,
            t.type,
            t.amount,
            t.currency,
            t.status

        HAVING

            (
                t.status = 'SUCCESSFUL'
                AND (
                    COUNT(le.id) < 2
                    OR COALESCE(
                        SUM(
                            CASE
                                WHEN le.entry_type = 'DEBIT'
                                    THEN le.amount::numeric
                                ELSE 0
                            END
                        ),
                        0
                    ) <>
                    COALESCE(
                        SUM(
                            CASE
                                WHEN le.entry_type = 'CREDIT'
                                    THEN le.amount::numeric
                                ELSE 0
                            END
                        ),
                        0
                    )
                    OR COUNT(
                        CASE
                            WHEN le.currency <> t.currency
                                THEN 1
                        END
                    ) > 0
                )
            )

            OR (
                t.status <> 'SUCCESSFUL'
                AND COUNT(le.id) > 0
            )

        ORDER BY t.created_at DESC
        `,
        {
            type: QueryTypes.SELECT,
        }
    );
    };

    private reconcileLedgerTotals = async () => {
    const rows = await sequelize.query<LedgerBalanceRow>(
        `
        SELECT
            currency,

            COALESCE(
                SUM(
                    CASE
                        WHEN entry_type = 'DEBIT'
                            THEN amount::numeric
                        ELSE 0
                    END
                ),
                0
            )::text AS debit_total,

            COALESCE(
                SUM(
                    CASE
                        WHEN entry_type = 'CREDIT'
                            THEN amount::numeric
                        ELSE 0
                    END
                ),
                0
            )::text AS credit_total,

            (
                COALESCE(
                    SUM(
                        CASE
                            WHEN entry_type = 'DEBIT'
                                THEN amount::numeric
                            ELSE 0
                        END
                    ),
                    0
                ) -
                COALESCE(
                    SUM(
                        CASE
                            WHEN entry_type = 'CREDIT'
                                THEN amount::numeric
                            ELSE 0
                        END
                    ),
                    0
                )
            )::text AS difference

        FROM ledger_entries

        GROUP BY currency

        ORDER BY currency
        `,
        {
            type: QueryTypes.SELECT,
        }
    );

    return rows;
    };

    private findPendingTransactions = async () => {
    return sequelize.query<PendingTransactionRow>(
        `
        SELECT
            id,
            reference,
            type,
            amount::text AS amount,
            currency,
            status,
            created_at

        FROM transactions

        WHERE status = 'PENDING'

        ORDER BY created_at ASC
        `,
        {
            type: QueryTypes.SELECT,
        }
    );
    };

}

const reconciliationService = new ReconciliationService();

export default reconciliationService;