// Pure file-type classifier for window-level drag-and-drop onto the stage.
export type DropKind = 'project' | 'model' | 'zip' | 'json' | 'image' | 'unknown'

/** Classifies a dropped file by its filename (and optional MIME type). */
export function classifyDrop(file: { name: string; type?: string }): DropKind {
  const name = file.name.toLowerCase()
  if (name.endsWith('.livstage')) return 'project'
  if (name.endsWith('.vrm') || name.endsWith('.livliv')) return 'model'
  if (name.endsWith('.zip')) return 'zip'
  if (name.endsWith('.json')) return 'json'
  if (/\.(png|webp|jpe?g|gif|avif)$/i.test(name) || file.type?.startsWith('image/')) return 'image'
  return 'unknown'
}
