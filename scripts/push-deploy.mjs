#!/usr/bin/env node

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import ssh2 from "ssh2";

const workspaceRoot = process.cwd();
const envFiles = [".env.deploy", ".env.deploy.local"];
const fallbackEnvFile = ".env.deploy.example";

function printHelp() {
    console.log([
        "pnpm push:deploy [--] [git push args]",
        "pnpm deploy:build    Pull and build again without pushing",
        "Configure SSH credentials and DEPLOY_REPO_DIR in .env.deploy.local.",
    ].join("\n"));
}

function parseArgs(argv) {
    const pushArgs = [];
    let skipPush = false;
    let showHelp = false;

    for (const arg of argv[0] === "--" ? argv.slice(1) : argv) {
        if (arg === "--skip-push") {
            skipPush = true;
            continue;
        }

        if (arg === "--help" || arg === "-h") {
            showHelp = true;
            continue;
        }

        pushArgs.push(arg);
    }

    return {
        pushArgs,
        skipPush,
        showHelp,
    };
}

function parseEnvContent(content) {
    const result = {};

    for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) {
            continue;
        }

        const matched = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
        if (!matched) {
            continue;
        }

        const [, key, valueSource] = matched;
        let value = valueSource.trim();

        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }

        result[key] = value;
    }

    return result;
}

async function loadEnvConfig() {
    const configFromFiles = {};
    const loadedFiles = [];

    for (const fileName of envFiles) {
        const filePath = path.resolve(workspaceRoot, fileName);
        if (!existsSync(filePath)) {
            continue;
        }

        const content = await readFile(filePath, "utf8");
        Object.assign(configFromFiles, parseEnvContent(content));
        loadedFiles.push(fileName);
    }

    if (loadedFiles.length === 0) {
        const fallbackPath = path.resolve(workspaceRoot, fallbackEnvFile);
        if (existsSync(fallbackPath)) {
            const content = await readFile(fallbackPath, "utf8");
            Object.assign(configFromFiles, parseEnvContent(content));
            loadedFiles.push(fallbackEnvFile);
            console.warn(
                `No ${envFiles.join(" or ")} found. Falling back to ${fallbackEnvFile}. ` +
                    "Prefer a local deploy config for real deployments.",
            );
        }
    }

    if (loadedFiles.length === 0) {
        throw new Error(
            `No deployment config file found. Create ${envFiles[1]} from ${fallbackEnvFile}.`,
        );
    }

    return {
        ...configFromFiles,
        ...process.env,
    };
}

function requireValue(config, key) {
    const value = config[key];
    if (!value) {
        throw new Error(`Missing required config: ${key}`);
    }
    return value;
}

function runProcess(command, args = [], options = {}) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            cwd: workspaceRoot,
            stdio: "inherit",
            shell: false,
            ...options,
        });

        child.on("error", reject);
        child.on("exit", (code) => {
            if (code === 0) {
                resolve();
                return;
            }
            reject(
                new Error(`${command} exited with code ${code ?? "unknown"}`),
            );
        });
    });
}

async function createConnection(config) {
    const connection = {
        host: requireValue(config, "DEPLOY_HOST"),
        port: Number(config.DEPLOY_PORT || 22),
        username: requireValue(config, "DEPLOY_USERNAME"),
    };

    const password = config.DEPLOY_PASSWORD;
    const privateKeyPath = config.DEPLOY_PRIVATE_KEY_PATH;

    if (privateKeyPath) {
        connection.privateKey = await readFile(
            path.resolve(workspaceRoot, privateKeyPath),
            "utf8",
        );
    }

    if (config.DEPLOY_PASSPHRASE) {
        connection.passphrase = config.DEPLOY_PASSPHRASE;
    }

    if (password) {
        connection.password = password;
    }

    if (!connection.password && !connection.privateKey) {
        throw new Error(
            "Set DEPLOY_PASSWORD or DEPLOY_PRIVATE_KEY_PATH for authentication.",
        );
    }

    return connection;
}

function deployOnServer(connection, repoDir, buildOnly) {
    const quotedDir = "'" + repoDir.replaceAll("'", "'\\''") + "'";
    const composeCommand = buildOnly ? "docker compose build" : "docker compose up -d --build";
    const command = `cd ${quotedDir} && git pull --ff-only && git log -1 --oneline && ${composeCommand}`;
    const client = new ssh2.Client();
    return new Promise((resolve, reject) => {
        client.on("error", reject);
        client.once("close", () => reject(new Error("SSH connection closed before the remote command completed.")));
        client.once("ready", () => {
            client.exec(command, (error, stream) => {
                if (error) {
                    reject(error);
                    return;
                }
                stream.pipe(process.stdout, { end: false });
                stream.stderr.pipe(process.stderr, { end: false });
                stream.on("error", reject);
                stream.end();
                stream.once("close", (code, signal) => {
                    if (code === 0) {
                        resolve();
                    } else {
                        reject(new Error(`Remote command failed (${signal || code || "unknown status"}).`));
                    }
                });
            });
        });
        client.connect(connection);
    }).finally(() => client.end());
}

async function main() {
    const { pushArgs, skipPush, showHelp } = parseArgs(process.argv.slice(2));
    if (showHelp) {
        printHelp();
        return;
    }

    const config = await loadEnvConfig();

    const repoDir = requireValue(config, "DEPLOY_REPO_DIR");
    if (!repoDir.startsWith("/")) {
        throw new Error("DEPLOY_REPO_DIR must be the absolute path to the server checkout.");
    }
    const connection = await createConnection(config);
    if (!skipPush) {
        await runProcess("git", ["push", ...pushArgs]);
    }

    await deployOnServer(connection, repoDir, skipPush);
    console.log(skipPush ? "Remote Docker build finished." : "Remote Docker deployment finished.");
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
