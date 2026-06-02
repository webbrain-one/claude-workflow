#!/usr/bin/env node
import {
    appendFileSync,
    existsSync,
    mkdirSync,
    readFileSync,
    renameSync,
    unlinkSync,
    writeFileSync,
} from 'fs';
import { dirname, isAbsolute, join, relative } from 'path';

interface ToolInfo {
    tool_name?: string;
    tool_input?: {
        file_path?: string;
    };
    session_id?: string;
    cwd?: string;
}

const EDIT_TOOLS = new Set(['Edit', 'MultiEdit', 'Write']);

function main() {
    const input = readFileSync(0, 'utf-8');
    const data = JSON.parse(input || '{}') as ToolInfo;

    const toolName = data.tool_name || '';
    const filePath = data.tool_input?.file_path || '';
    const sessionId = data.session_id || 'default';
    const projectDir = data.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();

    if (!EDIT_TOOLS.has(toolName) || !filePath) {
        return;
    }

    if (/\.(md|markdown)$/i.test(filePath)) {
        return;
    }

    const repo = detectRepo(filePath, projectDir);
    if (!repo || repo === 'unknown') {
        return;
    }

    const cacheDir = join(projectDir, '.claude', 'tsc-cache', sessionId);
    mkdirSync(cacheDir, { recursive: true });

    appendFileSync(
        join(cacheDir, 'edited-files.log'),
        `${Math.floor(Date.now() / 1000)}\t${filePath}\t${repo}\n`,
        'utf-8'
    );

    appendUniqueLine(join(cacheDir, 'affected-repos.txt'), repo);

    const commands: string[] = [];
    const buildCommand = getBuildCommand(repo, projectDir);
    const tscCommand = getTscCommand(repo, projectDir);

    if (buildCommand) {
        commands.push(`${repo}:build:${buildCommand}`);
    }

    if (tscCommand) {
        commands.push(`${repo}:tsc:${tscCommand}`);
    }

    if (commands.length > 0) {
        mergeUniqueLines(join(cacheDir, 'commands.txt'), commands);
    }
}

function detectRepo(filePath: string, projectRoot: string): string {
    const absoluteFile = isAbsolute(filePath) ? filePath : join(projectRoot, filePath);
    const relativePath = normalizePath(relative(projectRoot, absoluteFile));

    if (!relativePath || relativePath.startsWith('..')) {
        return 'unknown';
    }

    const [repo, second] = relativePath.split('/');

    switch (repo) {
        case 'frontend':
        case 'client':
        case 'web':
        case 'app':
        case 'ui':
        case 'backend':
        case 'server':
        case 'api':
        case 'src':
        case 'services':
        case 'database':
        case 'prisma':
        case 'migrations':
            return repo;
        case 'packages':
            return second ? `packages/${second}` : repo;
        case 'examples':
            return second ? `examples/${second}` : repo;
        default:
            return relativePath.includes('/') ? 'unknown' : 'root';
    }
}

function getBuildCommand(repo: string, projectRoot: string): string {
    const repoPath = getRepoPath(repo, projectRoot);
    const packageJson = join(repoPath, 'package.json');

    if (existsSync(packageJson)) {
        const content = readFileSync(packageJson, 'utf-8');
        if (content.includes('"build"')) {
            if (existsSync(join(repoPath, 'pnpm-lock.yaml'))) {
                return cdCommand(repoPath, 'pnpm build');
            }
            if (existsSync(join(repoPath, 'package-lock.json'))) {
                return cdCommand(repoPath, 'npm run build');
            }
            if (existsSync(join(repoPath, 'yarn.lock'))) {
                return cdCommand(repoPath, 'yarn build');
            }
            return cdCommand(repoPath, 'npm run build');
        }
    }

    if (repo === 'database' || repo.includes('prisma')) {
        if (existsSync(join(repoPath, 'schema.prisma')) || existsSync(join(repoPath, 'prisma', 'schema.prisma'))) {
            return cdCommand(repoPath, 'npx prisma generate');
        }
    }

    return '';
}

function getTscCommand(repo: string, projectRoot: string): string {
    const repoPath = getRepoPath(repo, projectRoot);

    if (existsSync(join(repoPath, 'tsconfig.json'))) {
        if (existsSync(join(repoPath, 'tsconfig.app.json'))) {
            return cdCommand(repoPath, 'npx tsc --project tsconfig.app.json --noEmit');
        }
        return cdCommand(repoPath, 'npx tsc --noEmit');
    }

    return '';
}

function getRepoPath(repo: string, projectRoot: string): string {
    return repo === 'root' ? projectRoot : join(projectRoot, ...repo.split('/'));
}

function cdCommand(cwd: string, command: string): string {
    const quotedCwd = quotePath(cwd);
    return process.platform === 'win32'
        ? `cd /d ${quotedCwd} && ${command}`
        : `cd ${quotedCwd} && ${command}`;
}

function quotePath(value: string): string {
    return `"${value.replace(/"/g, '\\"')}"`;
}

function appendUniqueLine(filePath: string, line: string): void {
    const existing = existsSync(filePath)
        ? readFileSync(filePath, 'utf-8').split(/\r?\n/).filter(Boolean)
        : [];

    if (!existing.includes(line)) {
        mkdirSync(dirname(filePath), { recursive: true });
        appendFileSync(filePath, `${line}\n`, 'utf-8');
    }
}

function mergeUniqueLines(filePath: string, lines: string[]): void {
    const existing = existsSync(filePath)
        ? readFileSync(filePath, 'utf-8').split(/\r?\n/).filter(Boolean)
        : [];

    const merged = Array.from(new Set([...existing, ...lines])).sort();
    const tmpPath = `${filePath}.tmp`;
    writeFileSync(tmpPath, `${merged.join('\n')}\n`, 'utf-8');
    renameSync(tmpPath, filePath);

    if (existsSync(tmpPath)) {
        unlinkSync(tmpPath);
    }
}

function normalizePath(value: string): string {
    return value.replace(/\\/g, '/');
}

try {
    main();
    process.exit(0);
} catch (error) {
    console.error('Error in post-tool-use-tracker hook:', error);
    process.exit(1);
}
