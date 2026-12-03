import swaggerJsdoc from "swagger-jsdoc";

const jsonResponse = (description: string, schemaName: string) => ({
    description,
    content: {
        "application/json": {
            schema: {
                $ref: `#/components/schemas/${schemaName}`,
            },
        },
    },
});

const apiError = (description: string) => ({
    description,
    content: {
        "application/json": {
            schema: {
                $ref: "#/components/schemas/ErrorResponse",
            },
        },
    },
});

const standardErrors = {
    "400": {
        $ref: "#/components/responses/BadRequest",
    },
    "401": {
        $ref: "#/components/responses/Unauthorized",
    },
    "404": {
        $ref: "#/components/responses/NotFound",
    },
    "409": {
        $ref: "#/components/responses/Conflict",
    },
    "422": {
        $ref: "#/components/responses/UnprocessableEntity",
    },
    "500": {
        $ref: "#/components/responses/InternalServerError",
    },
};

const swaggerOptions = {
    definition: {
        openapi: "3.0.3",
        info: {
            title: "Account Ledger System API",
            version: "1.0.0",
            description:
                "API for user profiles, wallets, ledger transactions, and provider webhooks.",
        },
        servers: [
            {
                url: "/api",
                description: "API base path",
            },
        ],
        tags: [
            { name: "Health" },
            { name: "Authentication" },
            { name: "Users" },
            { name: "Accounts" },
            { name: "Transactions" },
            { name: "Deposits" },
            { name: "Withdrawals" },
            { name: "Transfers" },
            { name: "Webhooks" },
            { name: "Reconciliation" },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: "http",
                    scheme: "bearer",
                    bearerFormat: "JWT",
                },
            },
            responses: {
                BadRequest: apiError("Invalid request or missing required header."),
                Unauthorized: apiError("Authentication or signature is invalid."),
                NotFound: apiError("The requested resource was not found."),
                Conflict: apiError("The request conflicts with existing data or state."),
                UnprocessableEntity: apiError("The request could not be processed."),
                InternalServerError: apiError("An unexpected server error occurred."),
            },
            schemas: {
                ErrorResponse: {
                    type: "object",
                    required: ["success", "message"],
                    properties: {
                        success: { type: "boolean", example: false },
                        message: { type: "string" },
                    },
                },
                UserProfile: {
                    type: "object",
                    required: [
                        "id",
                        "name",
                        "email",
                        "isActive",
                        "createdAt",
                        "updatedAt",
                    ],
                    properties: {
                        id: { type: "string", format: "uuid" },
                        name: { type: "string", maxLength: 100 },
                        email: { type: "string", format: "email" },
                        isActive: { type: "boolean" },
                        createdAt: { type: "string", format: "date-time" },
                        updatedAt: { type: "string", format: "date-time" },
                    },
                },
                AuthResponse: {
                    type: "object",
                    required: ["success", "message", "data"],
                    properties: {
                        success: { type: "boolean", example: true },
                        message: { type: "string" },
                        data: {
                            type: "object",
                            required: ["user", "token"],
                            properties: {
                                user: {
                                    type: "object",
                                    required: ["id", "name", "email"],
                                    properties: {
                                        id: { type: "string", format: "uuid" },
                                        name: { type: "string" },
                                        email: { type: "string", format: "email" },
                                    },
                                },
                                token: { type: "string" },
                            },
                        },
                    },
                },
                UserResponse: {
                    type: "object",
                    required: ["success", "message", "data"],
                    properties: {
                        success: { type: "boolean", example: true },
                        message: { type: "string" },
                        data: { $ref: "#/components/schemas/UserProfile" },
                    },
                },
                Account: {
                    type: "object",
                    properties: {
                        id: { type: "string", format: "uuid" },
                        userId: { type: "string", format: "uuid", nullable: true },
                        code: { type: "string" },
                        currency: {
                            type: "string",
                            minLength: 3,
                            maxLength: 3,
                            example: "USD",
                        },
                        accountType: {
                            type: "string",
                            enum: ["CUSTOMER", "SYSTEM"],
                        },
                        ledgerBalance: { type: "string", example: "10000" },
                        reservedBalance: { type: "string", example: "0" },
                        status: {
                            type: "string",
                            enum: ["ACTIVE", "FROZEN", "CLOSED"],
                        },
                        createdAt: { type: "string", format: "date-time" },
                        updatedAt: { type: "string", format: "date-time" },
                    },
                },
                AccountResponse: {
                    type: "object",
                    required: ["success", "message", "data"],
                    properties: {
                        success: { type: "boolean", example: true },
                        message: { type: "string" },
                        data: { $ref: "#/components/schemas/Account" },
                    },
                },
                AccountListResponse: {
                    type: "object",
                    required: ["success", "message", "data"],
                    properties: {
                        success: { type: "boolean", example: true },
                        message: { type: "string" },
                        data: {
                            type: "array",
                            items: { $ref: "#/components/schemas/Account" },
                        },
                    },
                },
                AccountBalanceResponse: {
                    type: "object",
                    required: ["success", "message", "data"],
                    properties: {
                        success: { type: "boolean", example: true },
                        message: { type: "string" },
                        data: {
                            type: "object",
                            properties: {
                                accountId: { type: "string", format: "uuid" },
                                currency: { type: "string", example: "USD" },
                                ledgerBalance: { type: "string" },
                                reservedBalance: { type: "string" },
                                availableBalance: { type: "string" },
                            },
                        },
                    },
                },
                Transaction: {
                    type: "object",
                    required: [
                        "id",
                        "reference",
                        "type",
                        "amount",
                        "currency",
                        "status",
                        "createdAt",
                        "updatedAt",
                    ],
                    properties: {
                        id: { type: "string", format: "uuid" },
                        reference: { type: "string" },
                        type: {
                            type: "string",
                            enum: ["DEPOSIT", "WITHDRAWAL", "TRANSFER", "REVERSAL"],
                        },
                        amount: {
                            type: "string",
                            description: "Amount in minor currency units.",
                            example: "12500",
                        },
                        currency: { type: "string", example: "USD" },
                        status: {
                            type: "string",
                            enum: ["PENDING", "SUCCESSFUL", "FAILED", "REVERSED"],
                        },
                        originalTransactionId: {
                            type: "string",
                            format: "uuid",
                            nullable: true,
                        },
                        createdAt: { type: "string", format: "date-time" },
                        updatedAt: { type: "string", format: "date-time" },
                    },
                },
                TransactionResponse: {
                    type: "object",
                    required: ["success", "message", "data"],
                    properties: {
                        success: { type: "boolean", example: true },
                        message: { type: "string" },
                        data: { $ref: "#/components/schemas/Transaction" },
                    },
                },
                TransactionListResponse: {
                    type: "object",
                    required: ["success", "message", "data", "pagination"],
                    properties: {
                        success: { type: "boolean", example: true },
                        message: { type: "string" },
                        data: {
                            type: "array",
                            items: { $ref: "#/components/schemas/Transaction" },
                        },
                        pagination: {
                            type: "object",
                            required: ["page", "limit", "total", "totalPages"],
                            properties: {
                                page: { type: "integer", minimum: 1 },
                                limit: { type: "integer", minimum: 1, maximum: 100 },
                                total: { type: "integer", minimum: 0 },
                                totalPages: { type: "integer", minimum: 0 },
                            },
                        },
                    },
                },
                TransactionRequestResponse: {
                    type: "object",
                    required: ["success", "message", "data"],
                    properties: {
                        success: { type: "boolean", example: true },
                        message: { type: "string" },
                        data: {
                            type: "object",
                            description: "The transaction returned by the transaction service.",
                        },
                    },
                },
                DepositPayment: {
                    type: "object",
                    required: ["provider", "providerReference"],
                    properties: {
                        provider: {
                            type: "string",
                            enum: ["stripe", "paystack", "fake"],
                            description: "The fake provider is available only when PAYMENT_FAKE_ENABLED=true.",
                        },
                        providerReference: { type: "string" },
                        authorizationUrl: {
                            type: "string",
                            format: "uri",
                            description: "Hosted payment page from Paystack or Stripe Checkout.",
                        },
                        clientSecret: {
                            type: "string",
                            description: "Stripe PaymentIntent client secret.",
                        },
                    },
                },
                DepositRequestResponse: {
                    type: "object",
                    required: ["success", "message", "data", "payment"],
                    properties: {
                        success: { type: "boolean", example: true },
                        message: { type: "string" },
                        data: { $ref: "#/components/schemas/Transaction" },
                        payment: { $ref: "#/components/schemas/DepositPayment" },
                    },
                },
                RegistrationRequest: {
                    type: "object",
                    required: ["name", "email", "password"],
                    properties: {
                        name: { type: "string", minLength: 2, maxLength: 100 },
                        email: { type: "string", format: "email", maxLength: 150 },
                        password: { type: "string", minLength: 8, maxLength: 72 },
                    },
                },
                LoginRequest: {
                    type: "object",
                    required: ["email", "password"],
                    properties: {
                        email: { type: "string", format: "email" },
                        password: { type: "string", minLength: 1 },
                    },
                },
                UpdateProfileRequest: {
                    type: "object",
                    minProperties: 1,
                    additionalProperties: false,
                    properties: {
                        name: { type: "string", minLength: 2, maxLength: 100 },
                        email: { type: "string", format: "email", maxLength: 150 },
                    },
                },
                CreateAccountRequest: {
                    type: "object",
                    required: ["currency"],
                    properties: {
                        currency: {
                            type: "string",
                            pattern: "^[A-Za-z]{3}$",
                            example: "USD",
                        },
                    },
                },
                CreateMoneyMovementRequest: {
                    type: "object",
                    required: ["accountId", "amount"],
                    properties: {
                        accountId: { type: "string", format: "uuid" },
                        amount: {
                            type: "string",
                            pattern: "^[1-9][0-9]*$",
                            description: "Positive integer in minor currency units.",
                            example: "12500",
                        },
                    },
                },
                CreateDepositRequest: {
                    type: "object",
                    required: ["accountId", "amount"],
                    properties: {
                        accountId: { type: "string", format: "uuid" },
                        amount: {
                            type: "string",
                            pattern: "^[1-9][0-9]*$",
                            description: "Positive integer in minor currency units.",
                            example: "12500",
                        },
                        provider: {
                            type: "string",
                            enum: ["stripe", "paystack", "fake"],
                            description: "Defaults to PAYMENT_DEFAULT_PROVIDER.",
                        },
                    },
                },
                CreateTransferRequest: {
                    type: "object",
                    required: ["fromAccountId", "toAccountId", "amount"],
                    properties: {
                        fromAccountId: { type: "string", format: "uuid" },
                        toAccountId: { type: "string", format: "uuid" },
                        amount: {
                            type: "string",
                            pattern: "^[1-9][0-9]*$",
                            description: "Positive integer in minor currency units.",
                            example: "12500",
                        },
                    },
                },
                WebhookRequest: {
                    type: "object",
                    required: ["type", "reference", "status"],
                    properties: {
                        id: {
                            type: "string",
                            minLength: 1,
                            nullable: true,
                            description: "Optional provider event ID used for deduplication.",
                        },
                        type: { type: "string", minLength: 1 },
                        reference: { type: "string", minLength: 1 },
                        status: { type: "string", minLength: 1 },
                    },
                    additionalProperties: true,
                },
                StripeWebhookRequest: {
                    type: "object",
                    required: ["id", "type", "data"],
                    properties: {
                        id: { type: "string" },
                        type: { type: "string" },
                        data: { type: "object" },
                    },
                    additionalProperties: true,
                },
                PaystackWebhookRequest: {
                    type: "object",
                    required: ["event", "data"],
                    properties: {
                        event: { type: "string" },
                        data: {
                            type: "object",
                            required: ["reference"],
                            properties: {
                                id: { oneOf: [{ type: "string" }, { type: "integer" }] },
                                reference: { type: "string" },
                                status: { type: "string" },
                            },
                            additionalProperties: true,
                        },
                    },
                    additionalProperties: true,
                },
            },
        },
        paths: {
            "/health": {
                get: {
                    tags: ["Health"],
                    summary: "Check API health",
                    responses: {
                        "200": {
                            description: "API is running.",
                            content: {
                                "application/json": {
                                    schema: {
                                        type: "object",
                                        properties: {
                                            success: { type: "boolean" },
                                            message: { type: "string" },
                                            timestamp: { type: "string", format: "date-time" },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
            "/auth/register": {
                post: {
                    tags: ["Authentication"],
                    summary: "Register a user",
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/RegistrationRequest" },
                            },
                        },
                    },
                    responses: {
                        "201": jsonResponse("Registration successful.", "AuthResponse"),
                        "400": { $ref: "#/components/responses/BadRequest" },
                        "409": { $ref: "#/components/responses/Conflict" },
                        "500": { $ref: "#/components/responses/InternalServerError" },
                    },
                },
            },
            "/auth/login": {
                post: {
                    tags: ["Authentication"],
                    summary: "Log in",
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/LoginRequest" },
                            },
                        },
                    },
                    responses: {
                        "200": jsonResponse("Login successful.", "AuthResponse"),
                        "400": { $ref: "#/components/responses/BadRequest" },
                        "401": apiError("Credentials are invalid."),
                        "403": apiError("The user account is inactive."),
                        "500": { $ref: "#/components/responses/InternalServerError" },
                    },
                },
            },
            "/me": {
                get: {
                    tags: ["Users"],
                    summary: "Verify the authenticated session",
                    security: [{ bearerAuth: [] }],
                    responses: {
                        "200": {
                            description: "Authentication succeeded.",
                            content: {
                                "application/json": {
                                    schema: {
                                        type: "object",
                                        properties: {
                                            success: { type: "boolean" },
                                            message: { type: "string" },
                                            userId: { type: "string", format: "uuid" },
                                        },
                                    },
                                },
                            },
                        },
                        "401": { $ref: "#/components/responses/Unauthorized" },
                    },
                },
            },
            "/users/me": {
                get: {
                    tags: ["Users"],
                    summary: "Get the authenticated user's profile",
                    security: [{ bearerAuth: [] }],
                    responses: {
                        "200": jsonResponse("Profile retrieved.", "UserResponse"),
                        "401": { $ref: "#/components/responses/Unauthorized" },
                        "403": apiError("The user account is inactive."),
                        "404": { $ref: "#/components/responses/NotFound" },
                    },
                },
                patch: {
                    tags: ["Users"],
                    summary: "Update the authenticated user's name or email",
                    security: [{ bearerAuth: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/UpdateProfileRequest" },
                            },
                        },
                    },
                    responses: {
                        "200": jsonResponse("Profile updated.", "UserResponse"),
                        "400": { $ref: "#/components/responses/BadRequest" },
                        "401": { $ref: "#/components/responses/Unauthorized" },
                        "403": apiError("The user account is inactive."),
                        "404": { $ref: "#/components/responses/NotFound" },
                        "409": { $ref: "#/components/responses/Conflict" },
                    },
                },
            },
            "/accounts": {
                get: {
                    tags: ["Accounts"],
                    summary: "List the authenticated user's wallets",
                    security: [{ bearerAuth: [] }],
                    responses: {
                        "200": jsonResponse("Wallets retrieved.", "AccountListResponse"),
                        "401": { $ref: "#/components/responses/Unauthorized" },
                    },
                },
                post: {
                    tags: ["Accounts"],
                    summary: "Create a wallet",
                    security: [{ bearerAuth: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/CreateAccountRequest" },
                            },
                        },
                    },
                    responses: {
                        "201": jsonResponse("Wallet created.", "AccountResponse"),
                        "400": { $ref: "#/components/responses/BadRequest" },
                        "401": { $ref: "#/components/responses/Unauthorized" },
                        "409": { $ref: "#/components/responses/Conflict" },
                    },
                },
            },
            "/accounts/{id}": {
                get: {
                    tags: ["Accounts"],
                    summary: "Get a wallet by ID",
                    security: [{ bearerAuth: [] }],
                    parameters: [{
                        name: "id",
                        in: "path",
                        required: true,
                        schema: { type: "string", format: "uuid" },
                    }],
                    responses: {
                        "200": jsonResponse("Wallet retrieved.", "AccountResponse"),
                        "401": { $ref: "#/components/responses/Unauthorized" },
                        "404": { $ref: "#/components/responses/NotFound" },
                    },
                },
            },
            "/accounts/{id}/balance": {
                get: {
                    tags: ["Accounts"],
                    summary: "Get a wallet's balance",
                    security: [{ bearerAuth: [] }],
                    parameters: [{
                        name: "id",
                        in: "path",
                        required: true,
                        schema: { type: "string", format: "uuid" },
                    }],
                    responses: {
                        "200": jsonResponse("Balance retrieved.", "AccountBalanceResponse"),
                        "401": { $ref: "#/components/responses/Unauthorized" },
                        "404": { $ref: "#/components/responses/NotFound" },
                    },
                },
            },
            "/transactions": {
                get: {
                    tags: ["Transactions"],
                    summary: "List the authenticated user's transactions",
                    security: [{ bearerAuth: [] }],
                    parameters: [
                        {
                            name: "page",
                            in: "query",
                            schema: { type: "integer", minimum: 1, default: 1 },
                        },
                        {
                            name: "limit",
                            in: "query",
                            schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
                        },
                    ],
                    responses: {
                        "200": jsonResponse("Transactions retrieved.", "TransactionListResponse"),
                        "400": { $ref: "#/components/responses/BadRequest" },
                        "401": { $ref: "#/components/responses/Unauthorized" },
                    },
                },
            },
            "/transactions/{id}": {
                get: {
                    tags: ["Transactions"],
                    summary: "Get one of the authenticated user's transactions",
                    security: [{ bearerAuth: [] }],
                    parameters: [{
                        name: "id",
                        in: "path",
                        required: true,
                        schema: { type: "string", format: "uuid" },
                    }],
                    responses: {
                        "200": jsonResponse("Transaction retrieved.", "TransactionResponse"),
                        "401": { $ref: "#/components/responses/Unauthorized" },
                        "404": { $ref: "#/components/responses/NotFound" },
                    },
                },
            },
            "/deposits": {
                post: {
                    tags: ["Deposits"],
                    summary: "Create an idempotent deposit request",
                    security: [{ bearerAuth: [] }],
                    parameters: [{
                        name: "Idempotency-Key",
                        in: "header",
                        required: true,
                        schema: { type: "string", minLength: 1 },
                    }],
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/CreateDepositRequest" },
                            },
                        },
                    },
                    responses: {
                        "200": jsonResponse("An existing matching deposit was returned.", "DepositRequestResponse"),
                        "202": jsonResponse("Deposit request accepted.", "DepositRequestResponse"),
                        ...standardErrors,
                        "502": apiError("Payment provider failed to initialize the deposit."),
                        "503": apiError("Payment provider is not configured."),
                    },
                },
            },
            "/withdrawals": {
                post: {
                    tags: ["Withdrawals"],
                    summary: "Create an idempotent withdrawal request",
                    security: [{ bearerAuth: [] }],
                    parameters: [{
                        name: "Idempotency-Key",
                        in: "header",
                        required: true,
                        schema: { type: "string", minLength: 1 },
                    }],
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/CreateMoneyMovementRequest" },
                            },
                        },
                    },
                    responses: {
                        "200": jsonResponse("An existing matching withdrawal was returned.", "TransactionRequestResponse"),
                        "202": jsonResponse("Withdrawal request accepted.", "TransactionRequestResponse"),
                        ...standardErrors,
                    },
                },
            },
            "/transfers": {
                post: {
                    tags: ["Transfers"],
                    summary: "Create an idempotent wallet transfer",
                    security: [{ bearerAuth: [] }],
                    parameters: [{
                        name: "Idempotency-Key",
                        in: "header",
                        required: true,
                        schema: { type: "string", minLength: 1 },
                    }],
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/CreateTransferRequest" },
                            },
                        },
                    },
                    responses: {
                        "200": jsonResponse("An existing matching transfer was returned.", "TransactionRequestResponse"),
                        "201": jsonResponse("Transfer completed successfully.", "TransactionRequestResponse"),
                        ...standardErrors,
                    },
                },
            },
            "/webhooks": {
                servers: [{ url: "/", description: "Webhook base path" }],
                post: {
                    tags: ["Webhooks"],
                    summary: "Receive a generic HMAC-signed webhook",
                    parameters: [{
                        name: "X-Webhook-Signature",
                        in: "header",
                        required: true,
                        schema: { type: "string" },
                    }],
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/WebhookRequest" },
                            },
                        },
                    },
                    responses: {
                        "202": {
                            description: "Webhook received and queued for processing.",
                            content: {
                                "application/json": {
                                    schema: {
                                        type: "object",
                                        properties: {
                                            success: { type: "boolean" },
                                            message: { type: "string" },
                                            data: { type: "object" },
                                        },
                                    },
                                },
                            },
                        },
                        ...standardErrors,
                    },
                },
            },
            "/webhooks/{provider}": {
                servers: [{ url: "/", description: "Webhook base path" }],
                post: {
                    tags: ["Webhooks"],
                    summary: "Receive and queue a Stripe or Paystack webhook",
                    parameters: [
                        {
                            name: "provider",
                            in: "path",
                            required: true,
                            schema: {
                                type: "string",
                                enum: ["stripe", "paystack", "generic"],
                            },
                        },
                        {
                            name: "Stripe-Signature",
                            in: "header",
                            required: false,
                            description: "Required for Stripe webhooks.",
                            schema: { type: "string" },
                        },
                        {
                            name: "X-Paystack-Signature",
                            in: "header",
                            required: false,
                            description: "Required for Paystack webhooks.",
                            schema: { type: "string" },
                        },
                        {
                            name: "X-Webhook-Signature",
                            in: "header",
                            required: false,
                            description: "Required for generic webhooks.",
                            schema: { type: "string" },
                        },
                    ],
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: {
                                    oneOf: [
                                        { $ref: "#/components/schemas/StripeWebhookRequest" },
                                        { $ref: "#/components/schemas/PaystackWebhookRequest" },
                                        { $ref: "#/components/schemas/WebhookRequest" },
                                    ],
                                },
                            },
                        },
                    },
                    responses: {
                        "202": {
                            description: "Webhook received and queued for processing.",
                            content: {
                                "application/json": {
                                    schema: {
                                        type: "object",
                                        properties: {
                                            success: { type: "boolean" },
                                            message: { type: "string" },
                                            data: { type: "object" },
                                        },
                                    },
                                },
                            },
                        },
                        ...standardErrors,
                        "503": apiError("Webhook provider is not configured."),
                    },
                },
            },
            "/reconciliation": {
                post: {
                    tags: ["Reconciliation"],
                    summary: "Queue a ledger reconciliation job",
                    security: [{ bearerAuth: [] }],
                    responses: {
                        "202": {
                            description: "Reconciliation queued.",
                            content: {
                                "application/json": {
                                    schema: {
                                        type: "object",
                                        properties: {
                                            success: { type: "boolean" },
                                            message: { type: "string" },
                                            data: {
                                                type: "object",
                                                properties: {
                                                    jobId: { type: "string" },
                                                    queue: { type: "string" },
                                                    status: { type: "string" },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                        "401": { $ref: "#/components/responses/Unauthorized" },
                        "500": { $ref: "#/components/responses/InternalServerError" },
                    },
                },
            },
        },
    },
    apis: [],
};

export const swaggerSpec = swaggerJsdoc(swaggerOptions);
