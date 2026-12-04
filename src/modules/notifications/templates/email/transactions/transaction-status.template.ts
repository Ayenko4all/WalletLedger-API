import {
    EmailTemplate,
    TransactionStatusNotification,
} from "../../../notification.types";

const escapeHtml = (value: string): string =>
    value.replace(/[&<>"']/g, (character) => {
        switch (character) {
            case "&":
                return "&amp;";
            case "<":
                return "&lt;";
            case ">":
                return "&gt;";
            case "\"":
                return "&quot;";
            default:
                return "&#39;";
        }
    });

export const renderTransactionStatusTemplate = (
    notification: TransactionStatusNotification
): EmailTemplate => {
    const statusLabel =
        notification.status === "SUCCESSFUL" ? "successful" : "failed";
    const subject = `Your ${notification.transactionType.toLowerCase()} ${statusLabel}`;
    const text = [
        `Hello ${notification.recipientName},`,
        `Your ${notification.transactionType.toLowerCase()} of ${notification.amount} ${notification.currency} was ${statusLabel}.`,
        `Reference: ${notification.reference}`,
    ].join("\n\n");

    return {
        subject,
        text,
        html: `
            <h1>Transaction ${escapeHtml(statusLabel)}</h1>
            <p>Hello ${escapeHtml(notification.recipientName)},</p>
            <p>Your ${escapeHtml(notification.transactionType.toLowerCase())}
            of ${escapeHtml(notification.amount)} ${escapeHtml(notification.currency)}
            was ${escapeHtml(statusLabel)}.</p>
            <p>Reference: ${escapeHtml(notification.reference)}</p>
        `.trim(),
    };
};
