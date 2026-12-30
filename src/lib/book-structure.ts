// Some gamebooks and older manifests omit the empty linear structure. Keep the
// default in memory and leave well-formed objects stable across React renders.
export function withBookStructure<T extends { parts: unknown[]; chapters: unknown[] }>(meta: T): T {
  if (Array.isArray(meta.parts) && Array.isArray(meta.chapters)) return meta
  return {
    ...meta,
    parts: Array.isArray(meta.parts) ? meta.parts : [],
    chapters: Array.isArray(meta.chapters) ? meta.chapters : [],
  }
}
