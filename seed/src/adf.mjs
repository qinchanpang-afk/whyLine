// Tiny Atlassian Document Format builder for Jira descriptions/comments.
// Text supports [label](url) links; everything else is plain text.

function inline(text) {
  const out = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ type: 'text', text: text.slice(last, m.index) });
    out.push({ type: 'text', text: m[1], marks: [{ type: 'link', attrs: { href: m[2] } }] });
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ type: 'text', text: text.slice(last) });
  return out;
}

export const p = (text) => ({ type: 'paragraph', content: inline(text) });
export const h = (level, text) => ({ type: 'heading', attrs: { level }, content: inline(text) });
export const ul = (items) => ({
  type: 'bulletList',
  content: items.map((t) => ({ type: 'listItem', content: [p(t)] })),
});
export const code = (text, language = 'typescript') => ({
  type: 'codeBlock',
  attrs: { language },
  content: [{ type: 'text', text }],
});
export const doc = (...content) => ({ type: 'doc', version: 1, content });
