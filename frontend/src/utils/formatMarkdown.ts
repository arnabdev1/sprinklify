// Minimal markdown formatter: escapes HTML then supports **bold**, unordered lists starting with '* ', and line breaks.
export function formatMarkdownToHtml(input: string | undefined): string {
  if (!input) return '';
  // Escape HTML
  const escapeHtml = (s: string) => s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  let t = String(input);
  // normalize line endings
  t = t.replace(/\r\n?/g, '\n');
  t = escapeHtml(t);

  // Bold **text**
  t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

  // Convert lines starting with '* ' into <li> fragments
  t = t.replace(/(^|\n)\* (.+?)(?=\n|$)/g, '$1<li>$2</li>');

  // Wrap consecutive <li>...</li> into <ul> groups
  t = t.replace(/(?:<li>.*?<\/li>)(?:\s*<li>.*?<\/li>)*/g, (m) => `<ul>${m}</ul>`);

  // Convert remaining single newlines to <br/>
  t = t.replace(/\n/g, '<br/>');

  // Wrap result in a paragraph to keep spacing consistent
  return `<div class="prose prose-invert">${t}</div>`;
}
