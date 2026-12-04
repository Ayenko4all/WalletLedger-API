import dotenv from "dotenv";

dotenv.config();

const appName = process.env.APP_NAME || "Wallet Ledger";
const configuredMailFromName =
    process.env.MAIL_FROM_NAME || appName;
const mailFromName = configuredMailFromName.replace(
    /\$\{APP_NAME\}/g,
    appName
);

const appUrl = process.env.APP_URL?.replace(/\/+$/, "") || "";
const paymentCallback = process.env.PAYMENT_CALLBACK?.replace(/^\/+/, "") || "";
const paymentCallbackUrl =
    appUrl && paymentCallback
        ? `${appUrl}/${paymentCallback}`
        : "";

const requiredVariables = [
    "DB_HOST",
    "DB_NAME",
    "DB_USER",
    "DB_PASSWORD",
    "JWT_SECRET",
];

for (const variable of requiredVariables) {
    if (!process.env[variable]) {
        throw new Error(`Missing environment variable: ${variable}`);
    }
}

export const env = {
    NODE_ENV: process.env.NODE_ENV || "development",
    PORT: Number(process.env.PORT) || 5000,

    DB_HOST: process.env.DB_HOST!,
    DB_PORT: Number(process.env.DB_PORT) || 5432,
    DB_NAME: process.env.DB_NAME!,
    DB_USER: process.env.DB_USER!,
    DB_PASSWORD: process.env.DB_PASSWORD!,

    CORS_ORIGIN: process.env.CORS_ORIGIN || "*",

    JWT_SECRET: process.env.JWT_SECRET!,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "1d",

    webhookHmacSecret: process.env.WEBHOOK_HMAC_SECRET || "",
    webhookProviderName: process.env.WEBHOOK_PROVIDER_NAME || "generic",
    paymentDefaultProvider: (
        process.env.PAYMENT_DEFAULT_PROVIDER || "paystack"
    ).toLowerCase(),
    paymentCurrencies: (process.env.PAYMENT_CURRENCY || "")
        .split(",")
        .map((currency) => currency.trim().toUpperCase())
        .filter(Boolean),
    paymentCallbackUrl,
    paymentFakeEnabled:
        process.env.PAYMENT_FAKE_ENABLED?.toLowerCase() === "true",
    paystackSecretKey: process.env.PAYSTACK_SECRET_KEY || "",
    paystackWebhookSecret: process.env.PAYSTACK_WEBHOOK_SECRET || "",
    paystackSupportedCurrencies: (
        process.env.PAYSTACK_SUPPORTED_CURRENCIES || "NGN"
    )
        .split(",")
        .map((currency) => currency.trim().toUpperCase())
        .filter(Boolean),
    paystackBaseUrl:
        process.env.PAYSTACK_BASE_URL || "https://api.paystack.co",
    stripeSecretKey: process.env.STRIPE_SECRET_KEY || "",
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
    mailMailer: (process.env.MAIL_MAILER || "smtp").toLowerCase(),
    mailHost: process.env.MAIL_HOST || "",
    mailPort: Number(process.env.MAIL_PORT) || 587,
    mailUsername: process.env.MAIL_USERNAME || "",
    mailPassword: process.env.MAIL_PASSWORD || "",
    mailFromAddress: process.env.MAIL_FROM_ADDRESS || "",
    mailFromName,
};
