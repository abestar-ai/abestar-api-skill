/** 把 Mono 的 SSOT 片段轉成可對外的 Markdown：檔頭註解列有內部路徑，一定要移除。 */
export function convertFragment(md: string): string {
    const parts = md.split(/(^```[\s\S]*?^```$)/m);
    const cleaned = parts.map((part, i) => (i % 2 === 1 ? part : cleanProse(part))).join('');
    return `${cleaned.replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

function cleanProse(text: string): string {
    return text
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/[ \t]*<span id="[^"]*"><\/span>/g, '')
        .replace(/<\/?span\b[^>]*>/g, '')
        .replace(/^[ \t]*<\/?div\b[^>]*>[ \t]*$/gm, '')
        .replace(/\[([^\]]+)\]\(#[^)]*\)/g, '$1');
}
