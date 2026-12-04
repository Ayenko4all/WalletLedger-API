import { EmailProvider } from "./providers/email.provider";
import { TransactionStatusNotification } from "./notification.types";
import { NodemailerEmailProvider } from "./providers/nodemailer-email.provider";
import { renderTransactionStatusTemplate } from "./templates/email/transactions/transaction-status.template";

class NotificationService {
    constructor(private readonly emailProvider: EmailProvider) {}

    public async sendTransactionNotification(
        notification: TransactionStatusNotification
    ): Promise<void> {
        const template = renderTransactionStatusTemplate(notification);

        await this.emailProvider.send({
            to: notification.recipient,
            ...template,
        });
    }

    public async sendWelcomeNotification(
        notification: { recipient: string }
    ): Promise<void> {
        await this.emailProvider.send({
            to: notification.recipient,
            subject: "Welcome to WalletLedger",
            text: "Welcome to WalletLedger. Your account is ready to use.",
            html: `
                <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #222;">
                    <h1>Welcome to WalletLedger</h1>
                    <p>Your account is ready to use.</p>
                    <p>You can now sign in and start managing your wallet.</p>
                </div>
            `,
        });
    }
}

const notificationService = new NotificationService(
    new NodemailerEmailProvider()
);

export { NotificationService, notificationService };

export default notificationService;

