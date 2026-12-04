/** Shared by content validation, tile creation and answer checking. */
export function tokenizeSentenceAssemblyText(text: string): string[] {
  const normalized = text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc]/gu, "'")
    .replace(/[\u2010\u2011]/gu, "-");

  return normalized.match(/[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*/gu) ?? [];
}

export function normalizeSentenceAssemblyText(text: string): string {
  return tokenizeSentenceAssemblyText(text).join(" ");
}

/** Each entry must represent one tile; repeated words are counted separately. */
export function canAssembleSentence(answer: string, tiles: readonly string[]): boolean {
  const available = new Map<string, number>();
  for (const tile of tiles) {
    const tokens = tokenizeSentenceAssemblyText(tile);
    if (tokens.length !== 1) return false;
    const token = tokens[0]!;
    available.set(token, (available.get(token) ?? 0) + 1);
  }

  const answerTokens = tokenizeSentenceAssemblyText(answer);
  if (answerTokens.length === 0) return false;
  for (const token of answerTokens) {
    const count = available.get(token) ?? 0;
    if (count === 0) return false;
    available.set(token, count - 1);
  }
  return true;
}
