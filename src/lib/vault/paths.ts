// Dropbox paths: absolute, '/'-separated, no trailing slash, '' is the root.
// Dropbox compares paths case-insensitively, so lookups use lower case keys.

export function lower(path: string): string {
  return path.normalize('NFC').toLowerCase()
}

/** Lower case without accents, for matching what people type in a search box. */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** Collapses '.', '..' and duplicate slashes. Returns null if '..' climbs above the root. */
export function normalize(path: string): string | null {
  const out: string[] = []
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') {
      if (out.length === 0) return null
      out.pop()
      continue
    }
    out.push(part)
  }
  return out.length ? '/' + out.join('/') : ''
}

export function dirname(path: string): string {
  const i = path.lastIndexOf('/')
  return i <= 0 ? '' : path.slice(0, i)
}

export function basename(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1)
}

/** Joins a relative reference to a directory; absolute references start again from `root`. */
export function join(dir: string, ref: string, root = ''): string | null {
  return ref.startsWith('/') ? normalize(root + ref) : normalize(dir + '/' + ref)
}

export function extension(path: string): string {
  const name = basename(path)
  const i = name.lastIndexOf('.')
  return i <= 0 ? '' : name.slice(i + 1).toLowerCase()
}

export function stripExtension(name: string): string {
  const i = name.lastIndexOf('.')
  return i <= 0 ? name : name.slice(0, i)
}

/** True when `path` is `dir` itself or inside it ('' contains everything). */
export function isInside(path: string, dir: string): boolean {
  if (dir === '') return true
  const p = lower(path)
  const d = lower(dir)
  return p === d || p.startsWith(d + '/')
}

export function isMarkdown(path: string): boolean {
  const ext = extension(path)
  return ext === 'md' || ext === 'markdown'
}

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'])

export function isImage(path: string): boolean {
  return IMAGE_EXTENSIONS.has(extension(path))
}

/** Decodes %XX escapes in a link target, leaving it alone if it is not valid. */
export function decodeRef(ref: string): string {
  try {
    return decodeURIComponent(ref)
  } catch {
    return ref
  }
}

/**
 * Notes written on a computer sometimes link to the synced copy, e.g.
 * file:///home/me/Dropbox/PKM/x.md. Returns the Dropbox path, or null.
 */
export function localDropboxPath(ref: string): string | null {
  const m = /^(?:file:\/\/)?\/(?:home|Users)\/[^/]+\/Dropbox(\/.*)$/i.exec(ref)
  return m ? normalize(decodeRef(m[1])) : null
}

/** The folder of a note as shown in lists; for one at the top, the name of what the app opens. */
export function folderLabel(path: string, root: string): string {
  return dirname(path).slice(root.length).replace(/^\//, '') || basename(root) || 'Dropbox'
}

/**
 * A blob an <img> can show. Dropbox sends every file as application/octet-stream;
 * browsers recognize PNG or JPEG by their bytes, but SVG only by its type.
 */
export function imageBlob(blob: Blob, path: string): Blob {
  return /\.svg$/i.test(path) ? new Blob([blob], { type: 'image/svg+xml' }) : blob
}
