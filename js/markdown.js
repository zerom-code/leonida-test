// Renders the small Markdown subset used in Map Genie descriptions: paragraphs, nested "- " lists,
// **bold**, *italic* and [links](https://...). Text is escaped first, so the result is safe for innerHTML.

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

function inline(text) {
  return escapeHtml(text)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>");
}

export function renderMarkdown(source) {
  const out = [];
  const stack = [];
  let paragraph = [];

  const flushParagraph = () => {
    if (paragraph.length) out.push(`<p>${paragraph.map(inline).join("<br>")}</p>`);
    paragraph = [];
  };
  const closeListsTo = (depth) => {
    while (stack.length > depth) {
      out.push("</li></ul>");
      stack.pop();
    }
  };

  for (const line of source.replace(/\r\n?/g, "\n").split("\n")) {
    const item = line.match(/^(\s*)[-*]\s+(.*)$/);
    if (item) {
      flushParagraph();
      const indent = item[1].replace(/\t/g, "    ").length;
      while (stack.length && indent < stack.at(-1)) closeListsTo(stack.length - 1);
      if (!stack.length || indent > stack.at(-1)) {
        out.push("<ul><li>");
        stack.push(indent);
      } else {
        out.push("</li><li>");
      }
      out.push(inline(item[2]));
    } else if (!line.trim()) {
      flushParagraph();
      closeListsTo(0);
    } else {
      closeListsTo(0);
      paragraph.push(line.trim());
    }
  }
  flushParagraph();
  closeListsTo(0);
  return out.join("");
}
