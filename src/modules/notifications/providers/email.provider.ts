import { EmailMessage } from "../notification.types";

export interface EmailProvider {
    send(message: EmailMessage): Promise<void>;
}
