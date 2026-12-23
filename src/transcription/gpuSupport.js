/**
 * Whether transcripts can be made here. The models need WebGPU, with half precision numbers ("shader-f16"), and a real graphics chip: the
 * software stand-in some browsers offer is far too slow. A chip built into the processor counts.
 * @param {GPU | undefined} gpu
 */
export async function canUseGpu(gpu = globalThis.navigator?.gpu) {
  try {
    const adapter = await gpu?.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter || adapter.isFallbackAdapter || adapter.info?.isFallbackAdapter) return false;
    return adapter.features.has("shader-f16");
  } catch {
    return false;
  }
}
