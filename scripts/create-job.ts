import {
    access,
    appendFile,
    mkdir,
    readFile,
    writeFile,
} from "node:fs/promises";
import path from "node:path";

const name = process.argv[2];

if (!name || !/^[a-z][a-zA-Z0-9]*$/.test(name)) {
    throw new Error(
        "Provide a job name in camelCase, for example reconciliationJob."
    );
}

const pascalName = `${name[0].toUpperCase()}${name.slice(1)}`;
const jobsDirectory = path.resolve("src/jobs");
const handlersDirectory = path.resolve("worker/handlers");
const jobPath = path.join(jobsDirectory, `${name}.ts`);
const handlerPath = path.join(
    handlersDirectory,
    `${name}.handler.ts`
);
const handlersIndexPath = path.join(handlersDirectory, "index.ts");

const fileExists = async (filePath: string): Promise<boolean> => {
    try {
        await access(filePath);
        return true;
    } catch (error) {
        if (
            error instanceof Error &&
            "code" in error &&
            error.code === "ENOENT"
        ) {
            return false;
        }

        throw error;
    }
};

if (await fileExists(jobPath)) {
    throw new Error(`Job file already exists: ${jobPath}`);
}

if (await fileExists(handlerPath)) {
    throw new Error(`Job handler already exists: ${handlerPath}`);
}

const jobTemplate = `import { JobContext } from "../../worker/job.types";

export type ${pascalName}Payload = Record<string, unknown>;

class ${pascalName} {
    public async handle(
        payload: ${pascalName}Payload,
        job: JobContext
    ): Promise<void> {
        throw new Error("${name} job processing is not implemented.");
    }
}

const ${name} = new ${pascalName}();

export default ${name};
`;

const handlerTemplate = `import { AppError } from "../../src/shared/errors/AppError";
import ${name} from "../../src/jobs/${name}";
import { JobContext } from "../job.types";
import { registerJobHandler } from "../job.registry";

const isRecord = (
    payload: unknown
): payload is Record<string, unknown> =>
    typeof payload === "object" &&
    payload !== null &&
    !Array.isArray(payload);

const parse${pascalName}Payload = (
    payload: unknown
): Record<string, unknown> => {
    if (!isRecord(payload)) {
        throw new AppError("Invalid ${name} job payload.", 400);
    }

    return payload;
};

registerJobHandler(
    "${name}",
    parse${pascalName}Payload,
    async (payload, job: JobContext) => {
        await ${name}.handle(payload, job);
    }
);
`;

await mkdir(jobsDirectory, { recursive: true });
await mkdir(handlersDirectory, { recursive: true });
await writeFile(jobPath, jobTemplate, {
    encoding: "utf8",
    flag: "wx",
});
await writeFile(handlerPath, handlerTemplate, {
    encoding: "utf8",
    flag: "wx",
});

const handlersIndex = await readFile(handlersIndexPath, "utf8");
const handlerImport = `import "./${name}.handler";`;

if (!handlersIndex.split(/\r?\n/).includes(handlerImport)) {
    await appendFile(
        handlersIndexPath,
        `${handlersIndex.endsWith("\n") ? "" : "\n"}${handlerImport}\n`,
        "utf8"
    );
}

console.log(`Created job: ${jobPath}`);
console.log(`Created handler: ${handlerPath}`);
console.log(`Registered handler in: ${handlersIndexPath}`);
