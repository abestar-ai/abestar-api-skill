/** 印出 Mono 最新已部署的 tag。環境變數：GITLAB_URL、GITLAB_TOKEN、MONO_PROJECT_ID */
import { pickDeployedTag } from './lib/deployed-tag.ts';

const DEPLOY_JOB = ['deploy', 'prod'].join(':');
const { GITLAB_URL, GITLAB_TOKEN, MONO_PROJECT_ID } = process.env;
if (!GITLAB_URL || !GITLAB_TOKEN || !MONO_PROJECT_ID) throw new Error('需要 GITLAB_URL、GITLAB_TOKEN、MONO_PROJECT_ID');

const api = async <T>(path: string): Promise<T> => {
    const res = await fetch(`${GITLAB_URL}/api/v4/projects/${MONO_PROJECT_ID}${path}`, { headers: { 'PRIVATE-TOKEN': GITLAB_TOKEN } });
    if (!res.ok) throw new Error(`GitLab ${res.status}：${path}`);
    return res.json() as Promise<T>;
};

const tags = (await api<{ name: string }[]>('/repository/tags?per_page=20')).map((t) => t.name);
const deployed = new Set<string>();
for (const job of await api<{ name: string; ref: string; tag: boolean }[]>('/jobs?scope=success&per_page=100')) {
    if (job.name === DEPLOY_JOB && job.tag) deployed.add(job.ref);
}
const tag = pickDeployedTag(tags, (t) => deployed.has(t));
if (!tag) throw new Error('找不到已部署的 tag');
console.log(tag);
