const FILLER_PATTERNS = [
  /^please\s+/i,
  /^could you\s+/i,
  /^can you\s+/i,
  /^i was wondering if\s+/i,
  /^i would like you to\s+/i,
  /^i need you to\s+/i,
  /\s+please\.?$/i,
  /\s+thanks\.?$/i,
  /\s+thank you\.?$/i,
];

export function stripFiller(text: string): string {
  let result = text.trim();
  for (const pattern of FILLER_PATTERNS) {
    result = result.replace(pattern, "");
  }
  return result.trim();
}

export function compressWhitespace(text: string): string {
  return text.replace(/\n{3,}/g, "\n\n").replace(/[ \t]+/g, " ").trim();
}

export function compressPrompt(text: string): string {
  return compressWhitespace(stripFiller(text));
}
