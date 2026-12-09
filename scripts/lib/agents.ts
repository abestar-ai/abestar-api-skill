export function generateAgents(skill: string): string {
    const body = skill.replace(/^---\n[\s\S]*?\n---\n+/, '');
    return `<!-- 由 SKILL.md 生成，不要手改：node scripts/gen-agents.ts -->\n\n${body}`;
}
