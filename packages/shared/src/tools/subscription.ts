export function getRoutableModels(meta: {
  modelsAvailable: string[];
  enabledModels?: string[];
}): string[] {
  const enabled = meta.enabledModels?.length ? meta.enabledModels : meta.modelsAvailable;
  return enabled.filter((model) => meta.modelsAvailable.includes(model));
}
