export function rank(text: string, brand: RegExp) {
  let position = 0;
  for (const line of text.split("\n")) {
    const item = line
      .replace(/^\s*#{1,6}\s+/, "")
      .match(/^\s*(?:(\d+)[.)]|[-*•+])\s+(.+)/);
    if (!item) {
      if (line.trim()) position = 0;
      continue;
    }
    position = item[1] ? Number(item[1]) : position + 1;
    const heading = item[2].split(/\s+[–—-]\s+|:\s+/)[0];
    if (position > 0 && brand.test(heading)) return position;
  }
  return null;
}
