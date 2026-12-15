/** MOCK: fake topic extraction used when NEXT_PUBLIC_DOC_API_URL is unset. */
export function mockExtractTopics(text: string): string[] {
  const words = text.match(/\b[A-Z][a-zA-Z]{3,}(?:\s+[A-Z][a-zA-Z]{3,})?/g) ?? [];
  const unique = [...new Set(words)].slice(0, 6);
  return unique.length ? unique : ["Core concepts", "Procedure", "Observations", "Viva questions"];
}
