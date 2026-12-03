import { AppError } from "../../shared/errors/AppError";
import { env } from "../../config/environment";
import { PaymentGateway } from "./contracts/payment-gateway";
import { FakePaymentGateway } from "./gateways/fake-payment.gateway";
import { PaystackGateway } from "./gateways/paystack.gateway";
import { StripeGateway } from "./gateways/stripe.gateway";
import { PaymentProvider } from "./payment.types";

export class PaymentManager {
    private readonly gateways = new Map<PaymentProvider, PaymentGateway>();

    public resolveProvider(
        requestedProvider?: PaymentProvider
    ): PaymentProvider {
        const provider = requestedProvider ?? env.paymentDefaultProvider;

        if (
            provider !== "stripe" &&
            provider !== "paystack" &&
            provider !== "fake"
        ) {
            throw new AppError(
                "The configured default payment provider is invalid.",
                500
            );
        }

        if (provider === "fake" && !env.paymentFakeEnabled) {
            throw new AppError(
                "The fake payment provider is not enabled.",
                503
            );
        }

        if (provider === "stripe") {
            this.validateStripeCheckoutConfiguration();
        }

        return provider;
    }

    public gateway(provider: PaymentProvider): PaymentGateway {
        const resolvedGateway = this.gateways.get(provider);

        if (resolvedGateway) {
            return resolvedGateway;
        }

        let gateway: PaymentGateway;

        switch (provider) {
            case "stripe":
                gateway = new StripeGateway();
                break;
            case "paystack":
                gateway = new PaystackGateway();
                break;
            case "fake":
                gateway = new FakePaymentGateway();
                break;
        }

        this.gateways.set(provider, gateway);
        return gateway;
    }

    private validateStripeCheckoutConfiguration(): void {
        if (!env.paymentCallbackUrl) {
            throw new AppError(
                "The payment callback URL is not configured.",
                503
            );
        }

        let callbackUrl: URL;

        try {
            callbackUrl = new URL(env.paymentCallbackUrl);
        } catch (error) {
            if (error instanceof TypeError) {
                throw new AppError(
                    "The configured payment callback URL is invalid.",
                    500
                );
            }

            throw error;
        }

        if (
            callbackUrl.protocol !== "http:" &&
            callbackUrl.protocol !== "https:"
        ) {
            throw new AppError(
                "The payment callback URL must use HTTP or HTTPS.",
                500
            );
        }
    }

}

const paymentManager = new PaymentManager();

export default paymentManager;
