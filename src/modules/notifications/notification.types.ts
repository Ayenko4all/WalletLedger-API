export type NotifiableTransactionStatus = "SUCCESSFUL" | "FAILED";
export type NotificationTransactionType =
    | "DEPOSIT"
    | "WITHDRAWAL"
    | "TRANSFER"
    | "REVERSAL";

export interface TransactionStatusNotification {
    recipient: string;
    recipientName: string;
    transactionType: NotificationTransactionType;
    reference: string;
    amount: string;
    currency: string;
    status: NotifiableTransactionStatus;
}

export interface EmailMessage {
    to: string;
    subject: string;
    html: string;
    text: string;
}

export interface EmailTemplate {
    subject: string;
    html: string;
    text: string;
}
