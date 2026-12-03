import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

const envResult = dotenv.config({ path: ".env.testing" });

if (envResult.error) {
    throw envResult.error;
}

const testDirectories = [
    "tests/unit",
    "tests/integration",
    "tests/features",
];

const filter = process.argv.slice(2).join(" ").toLowerCase();

const testFiles: string[] = [];

for (const directory of testDirectories) {
    if (!fs.existsSync(directory)) continue;

    const files = fs.readdirSync(directory);

    for (const file of files) {
        if (!file.endsWith(".test.ts")) continue;

        const fullPath = path.join(directory, file);

        if (
            !filter ||
            file.toLowerCase().includes(filter) ||
            fullPath.toLowerCase().includes(filter)
        ) {
            testFiles.push(fullPath);
        }
    }
}

if (testFiles.length === 0) {
    console.log(
        filter
            ? `No test files found matching "${filter}".`
            : "No test files found."
    );

    process.exitCode = 1;
} else {
    let failedTests = 0;

    for (const testFile of testFiles) {
        console.log(`\nRunning: ${testFile}\n`);

        const result = spawnSync(
            process.execPath,
            ["--import", "tsx", testFile],
            { stdio: "inherit" }
        );

        if (result.error) {
            failedTests++;
            console.error(`FAILED to start ${testFile}:`, result.error);
            continue;
        }

        if (result.status !== 0) {
            failedTests++;
            console.error(`FAILED: ${testFile}`);
        } else {
            console.log(`PASSED: ${testFile}`);
        }
    }

    if (failedTests > 0) {
        console.error(`\n${failedTests} test(s) failed.`);
        process.exitCode = 1;
    } else {
        console.log("\nAll tests passed.");
    }
}