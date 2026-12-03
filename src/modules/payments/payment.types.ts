export type PaymentProvider = "stripe" | "paystack" | "fake";

export interface PaymentIntent {
    transactionId: string;
    reference: string;
    accountId: string;
    amount: number;
    currency: string;
    customerEmail: string;
}

export interface DepositPaymentDetails {
    provider: PaymentProvider;
    providerReference: string;
    authorizationUrl?: string;
    clientSecret?: string;
}
