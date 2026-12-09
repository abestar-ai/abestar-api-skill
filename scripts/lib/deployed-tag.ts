const parse = (tag: string) => /^v(\d+)\.(\d+)\.(\d+)$/.exec(tag)?.slice(1).map(Number);

/** 打了 tag 還要手動部署，所以要找部署成功的那一版，不是最新的 tag */
export function pickDeployedTag(tags: string[], isDeployed: (tag: string) => boolean): string | null {
    const sorted = tags
        .filter((t) => parse(t))
        .sort((a, b) => {
            const [x, y] = [parse(a)!, parse(b)!];
            return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
        });
    return sorted.find(isDeployed) ?? null;
}
