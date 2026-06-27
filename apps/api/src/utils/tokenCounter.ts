export function countTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function estimateCost(
  inputTokens: number,
  outputTokens: number,
  costPer1kInput: number,
  costPer1kOutput: number,
): number {
  return (inputTokens / 1000) * costPer1kInput + (outputTokens / 1000) * costPer1kOutput;
}

export function estimateCostCents(
  inputTokens: number,
  outputTokens: number,
  costPer1kInput: number,
  costPer1kOutput: number,
): number {
  return Math.round(estimateCost(inputTokens, outputTokens, costPer1kInput, costPer1kOutput) * 100);
}
