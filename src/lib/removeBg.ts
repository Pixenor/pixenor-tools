// Background removal runs fully in the browser (no upload, no server cost).
// The library is loaded lazily so the first page load stays small.
export async function removeBackground(
  input: Blob | string,
  onProgress?: (label: string, pct: number) => void
): Promise<Blob> {
  const { removeBackground: run } = await import("@imgly/background-removal");
  return run(input, {
    model: "isnet_fp16",
    output: { format: "image/png" },
    progress: (key: string, current: number, total: number) => {
      const label = key.startsWith("fetch") ? "Downloading AI model (first time only)" : "Removing background";
      onProgress?.(label, total ? Math.round((current / total) * 100) : 0);
    },
  });
}
