import {
    DepositPaymentDetails,
    PaymentIntent,
    PaymentProvider,
} from "../payment.types";

export interface PaymentGateway {
    readonly provider: PaymentProvider;

    initialize(intent: PaymentIntent): Promise<DepositPaymentDetails>;
}
