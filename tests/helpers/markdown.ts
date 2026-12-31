interface MarkdownLink {
  readonly line: number;
  readonly destination: string;
}

const fence = /^ {0,3}(`{3,}|~{3,})/u;
// shortcut: inline links and reference definitions only, use a Markdown parser if nested destinations appear.
const inlineLink = /\]\((?:<([^>]+)>|([^\s)]+))/gu;
const referenceDefinition = /^ {0,3}\[[^\]]+\]:\s*(?:<([^>]+)>|(\S+))/gu;

/** List link destinations outside fenced code blocks. */
export function markdownLinks(text: string): MarkdownLink[] {
  const links: MarkdownLink[] = [];
  let openFence = '';
  for (const [index, content] of text.split('\n').entries()) {
    const marker = fence.exec(content)?.[1];
    if (marker) {
      if (!openFence) openFence = marker;
      else if (marker.startsWith(openFence)) openFence = '';
      continue;
    }
    if (openFence) continue;
    for (const pattern of [inlineLink, referenceDefinition]) {
      for (const [, bracketed, plain] of content.matchAll(pattern)) {
        links.push({ line: index + 1, destination: bracketed ?? plain ?? '' });
      }
    }
  }
  return links;
}
