import { appendFile, mkdirSync } from "node:fs";
import { resolve } from "node:path";

type LogLevel = "debug" | "info" | "warn" | "error";
type FileChannel = "single" | "daily";
type LogChannel = FileChannel | "stack";

const logLevels: LogLevel[] = ["debug", "info", "warn", "error"];
const logPriorities: Record<LogLevel, number> = {
    debug: 10,
    info: 20,
    warn: 30,
    error: 40,
};

const isLogLevel = (level: string): level is LogLevel =>
    logLevels.some((candidate) => candidate === level);

const configuredLevel =
    process.env.LOG_LEVEL?.toLowerCase() ||
    (process.env.NODE_ENV === "production" ? "info" : "debug");

if (!isLogLevel(configuredLevel)) {
    throw new Error(
        `Invalid LOG_LEVEL "${configuredLevel}". Use debug, info, warn, or error.`
    );
}

const minimumPriority = logPriorities[configuredLevel];
const configuredChannel =
    process.env.LOG_CHANNEL?.toLowerCase() || "stack";

const isFileChannel = (channel: string): channel is FileChannel =>
    channel === "single" || channel === "daily";

const parseFileChannel = (channel: string): FileChannel => {
    if (!isFileChannel(channel)) {
        throw new Error(
            `Invalid log stack channel "${channel}". Use single or daily.`
        );
    }

    return channel;
};

let fileChannels: FileChannel[];

if (configuredChannel === "stack") {
    const stack = process.env.LOG_STACK || "single";
    fileChannels = [
        ...new Set(
            stack
                .split(",")
                .map((channel) => channel.trim().toLowerCase())
                .filter(Boolean)
                .map(parseFileChannel)
        ),
    ];

    if (fileChannels.length === 0) {
        throw new Error("LOG_STACK must include at least one log channel.");
    }
} else if (isFileChannel(configuredChannel)) {
    fileChannels = [configuredChannel];
} else {
    const supportedChannels: LogChannel[] = [
        "single",
        "daily",
        "stack",
    ];
    throw new Error(
        `Invalid LOG_CHANNEL "${configuredChannel}". Use ${supportedChannels.join(", ")}.`
    );
}

const logDirectory = resolve(process.cwd(), "storage", "logs");
let logDirectoryReady = false;

const reportFileError = (filePath: string, error: unknown): void => {
    const errorDetails =
        error instanceof Error
            ? {
                  name: error.name,
                  message: error.message,
                  stack: error.stack,
              }
            : String(error);

    console.error(
        JSON.stringify({
            timestamp: new Date().toISOString(),
            level: "error",
            message: "Failed to write application log file",
            context: { filePath, error: errorDetails },
        })
    );
};

const writeToFile = (
    channel: FileChannel,
    output: string
): void => {
    if (!logDirectoryReady) {
        try {
            mkdirSync(logDirectory, { recursive: true });
            logDirectoryReady = true;
        } catch (error) {
            reportFileError(logDirectory, error);
            return;
        }
    }

    const now = new Date();
    const date = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
    ].join("-");
    const fileName =
        channel === "single"
            ? "system.log"
            : `system-${date}.log`;
    const filePath = resolve(logDirectory, fileName);

    appendFile(filePath, `${output}\n`, "utf8", (error) => {
        if (error) {
            reportFileError(filePath, error);
        }
    });
};

const writeLog = (
    level: LogLevel,
    value: unknown,
    context?: unknown
): void => {
    if (logPriorities[level] < minimumPriority) {
        return;
    }

    const entry = {
        timestamp: new Date().toISOString(),
        level,
        ...(typeof value === "string"
            ? { message: value }
            : { data: value }),
        ...(context !== undefined ? { context } : {}),
    };
    const seen = new WeakSet<object>();
    const output = JSON.stringify(entry, (_key, value: unknown) => {
        if (value instanceof Error) {
            if (seen.has(value)) {
                return "[Circular]";
            }

            seen.add(value);
            return {
                name: value.name,
                message: value.message,
                stack: value.stack,
                cause: value.cause,
            };
        }

        if (typeof value === "bigint") {
            return value.toString();
        }

        if (typeof value === "undefined") {
            return "[undefined]";
        }

        if (typeof value === "symbol" || typeof value === "function") {
            return String(value);
        }

        if (typeof value === "object" && value !== null) {
            if (seen.has(value)) {
                return "[Circular]";
            }

            seen.add(value);
        }

        return value;
    });

    for (const channel of fileChannels) {
        writeToFile(channel, output);
    }
};

export const logger = {
    debug(value: unknown, context?: unknown): void {
        writeLog("debug", value, context);
    },
    info(value: unknown, context?: unknown): void {
        writeLog("info", value, context);
    },
    warn(value: unknown, context?: unknown): void {
        writeLog("warn", value, context);
    },
    error(value: unknown, context?: unknown): void {
        writeLog("error", value, context);
    },
};

export default logger;
