import { posix } from 'node:path';

export interface RepoFile {
    path: string;
    text: string;
}

const SECRETS = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /ABESTAR_API_KEY\s*=\s*["']?(?!your-key)[\w-]{16,}/,
    /\bx-api-key:\s*(?!\$|test-key|your-key)[\w-]{16,}/i,
];

const scan = (files: RepoFile[], patterns: RegExp[], label: string): string[] =>
    files.flatMap((f) => patterns.filter((p) => p.test(f.text)).map((p) => `${f.path}: ${label} ${p}`));

export const checkInternalInfo = (files: RepoFile[], patterns: RegExp[]) => scan(files, patterns, '含內部資訊');
export const checkSecrets = (files: RepoFile[]) => scan(files, SECRETS, '含機密');

export function checkEntrySize(skill: string): string[] {
    const lines = skill.trimEnd().split('\n').length;
    return lines > 150 ? [`SKILL.md 有 ${lines} 行，上限 150`] : [];
}

export function checkLinks(files: RepoFile[]): string[] {
    const paths = new Set(files.map((f) => f.path));
    return files.flatMap((f) =>
        [...f.text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)]
            .map((m) => m[1])
            .filter((link) => !/^[a-z]+:/.test(link))
            .filter((link) => !paths.has(posix.normalize(posix.join(posix.dirname(f.path), link))))
            .map((link) => `${f.path}: 連結不存在 ${link}`),
    );
}

export function checkVersion(pkg: string, skill: string, changelog: string): string[] {
    const inSkill = skill.match(/^version:\s*(\S+)/m)?.[1];
    const inLog = changelog.match(/^##\s*\[?(\d+\.\d+\.\d+)/m)?.[1];
    return [
        ...(inSkill === pkg ? [] : [`SKILL.md 版本 ${inSkill} 與 package.json ${pkg} 不同`]),
        ...(inLog === pkg ? [] : [`CHANGELOG 最新版 ${inLog} 與 package.json ${pkg} 不同`]),
    ];
}
