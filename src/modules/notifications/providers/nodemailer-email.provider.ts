import nodemailer, { type Transporter } from "nodemailer";

import { env } from "../../../config/environment";
import { EmailMessage } from "../notification.types";
import { EmailProvider } from "./email.provider";

class NodemailerEmailProvider implements EmailProvider {
    private readonly transporter: Transporter;

    constructor() {
        if (env.mailMailer !== "smtp") {
            throw new Error(
                `Unsupported mailer "${env.mailMailer}". Expected "smtp".`
            );
        }

        if (!env.mailHost || !env.mailFromAddress) {
            throw new Error(
                "MAIL_HOST and MAIL_FROM_ADDRESS are required for email delivery."
            );
        }

        if (Boolean(env.mailUsername) !== Boolean(env.mailPassword)) {
            throw new Error(
                "MAIL_USERNAME and MAIL_PASSWORD must both be configured."
            );
        }

        this.transporter = nodemailer.createTransport({
            host: env.mailHost,
            port: env.mailPort,
            secure: env.mailPort === 465,
            ...(env.mailUsername
                ? {
                      auth: {
                          user: env.mailUsername,
                          pass: env.mailPassword,
                      },
                  }
                : {}),
        });
    }

    public async send(message: EmailMessage): Promise<void> {
        await this.transporter.sendMail({
            from: {
                address: env.mailFromAddress,
                name: env.mailFromName,
            },
            to: message.to,
            subject: message.subject,
            html: message.html,
            text: message.text,
        });
    }
}

export { NodemailerEmailProvider };
