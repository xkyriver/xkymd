import { describe, expect, it } from 'vitest'
import { VaultIndex, vaultMarkers, type Change } from './index'
import { imageBlob, join, localDropboxPath, normalize } from './paths'

const file = (path: string): Change => ({ kind: 'file', path, name: path.slice(path.lastIndexOf('/') + 1) })
const folder = (path: string): Change => ({ kind: 'folder', path, name: path.slice(path.lastIndexOf('/') + 1) })

function vault() {
  return new VaultIndex('/PKM', [
    folder('/PKM/IT'),
    folder('/PKM/IT/.obsidian'),
    file('/PKM/IT/.obsidian/workspace.json'),
    file('/PKM/IT/Monitoring.md'),
    file('/PKM/IT/People/Sam Rivera.md'),
    file('/PKM/IT/Old/Monitoring.md'),
    file('/PKM/IT/MediaFiles/Images/image (390).png'),
    file('/PKM/IT/Contacts/Lúcia Exemplo.md'),
    folder('/PKM/Personal'),
    folder('/PKM/Personal/.obsidian'),
    file('/PKM/Personal/Monitoring.md'),
    file('/PKM/Personal/Notes/Reunião.md'),
    file('/Other/outside.md'),
  ])
}

describe('paths', () => {
  it('gives SVG files, which Dropbox sends untyped, the type an <img> needs', async () => {
    const raw = new Blob(['<svg/>'], { type: 'application/octet-stream' })
    const svg = imageBlob(raw, '/N/Drawing.SVG')
    expect(svg.type).toBe('image/svg+xml')
    expect(await svg.text()).toBe('<svg/>')
    expect(imageBlob(raw, '/N/photo.png')).toBe(raw)
  })

  it('normalizes and refuses to climb above the root', () => {
    expect(normalize('/a/./b/../c//d')).toBe('/a/c/d')
    expect(normalize('/a/../..')).toBeNull()
    expect(join('/PKM/IT', '../MediaFiles/x.png')).toBe('/PKM/MediaFiles/x.png')
    expect(join('/PKM/IT', '/IT/x.md', '/PKM')).toBe('/PKM/IT/x.md')
  })

  it('maps links to the local Dropbox folder', () => {
    expect(localDropboxPath('/home/me/Dropbox/PKM/IT/Monitoring.md')).toBe('/PKM/IT/Monitoring.md')
    expect(localDropboxPath('file:///home/x/Dropbox/PKM/A%20B.md')).toBe('/PKM/A B.md')
    expect(localDropboxPath('Monitoring.md')).toBeNull()
  })
})

describe('VaultIndex', () => {
  it('hides dot folders and keeps entries outside the root out', () => {
    const v = vault()
    expect(v.get('/PKM/IT/.obsidian/workspace.json')).toBeUndefined()
    expect(v.get('/Other/outside.md')).toBeUndefined()
    expect(v.children('/PKM/IT').map((e) => e.name)).toEqual(['Monitoring.md'])
  })

  it('lists folders first, in natural order', () => {
    const v = new VaultIndex('', [file('/b.md'), folder('/Z'), file('/note 10.md'), file('/note 2.md'), folder('/a')])
    expect(v.children('').map((e) => e.name)).toEqual(['a', 'Z', 'b.md', 'note 2.md', 'note 10.md'])
  })

  it('knows which folders hold notes', () => {
    const v = vault()
    expect(v.hasNotes('/PKM/IT/People')).toBe(true)
    expect(v.hasNotes('/PKM/IT')).toBe(true)
    expect(v.hasNotes('/PKM/IT/MediaFiles')).toBe(false)
  })

  it('finds the vault a note belongs to', () => {
    const v = vault()
    expect(v.vaultOf('/PKM/IT/People/Sam Rivera.md')).toBe('/PKM/IT')
    expect(v.vaultOf('/PKM/Personal/Notes/Reunião.md')).toBe('/PKM/Personal')
  })

  it('resolves wikilinks inside the same vault, same folder first, then shortest path', () => {
    const v = vault()
    expect(v.resolveWikilink('Monitoring', '/PKM/IT/People/Sam Rivera.md')?.path).toBe('/PKM/IT/Monitoring.md')
    expect(v.resolveWikilink('Monitoring', '/PKM/IT/Old/Other.md')?.path).toBe('/PKM/IT/Old/Monitoring.md')
    expect(v.resolveWikilink('monitoring', '/PKM/Personal/Notes/Reunião.md')?.path).toBe('/PKM/Personal/Monitoring.md')
    expect(v.resolveWikilink('Old/Monitoring', '/PKM/IT/Monitoring.md')?.path).toBe('/PKM/IT/Old/Monitoring.md')
    expect(v.resolveWikilink('image (390).png', '/PKM/IT/Monitoring.md')?.path).toBe('/PKM/IT/MediaFiles/Images/image (390).png')
    expect(v.resolveWikilink('Reunião', '/PKM/IT/Monitoring.md')?.path).toBe('/PKM/Personal/Notes/Reunião.md')
    expect(v.resolveWikilink('Nope', '/PKM/IT/Monitoring.md')).toBeUndefined()
  })

  it('matches names whatever their Unicode form', () => {
    const v = vault()
    const nfd = 'Reunião'.normalize('NFD')
    expect(v.resolveWikilink(nfd, '/PKM/Personal/Monitoring.md')?.path).toBe('/PKM/Personal/Notes/Reunião.md')
  })

  it('resolves Markdown links relative to the note, the vault, or by name', () => {
    const v = vault()
    const from = '/PKM/IT/People/Sam Rivera.md'
    expect(v.resolveLink('../MediaFiles/Images/image%20(390).png', from)?.name).toBe('image (390).png')
    expect(v.resolveLink('Contacts/L%C3%BAcia%20Exemplo.md', from)?.path).toBe('/PKM/IT/Contacts/Lúcia Exemplo.md')
    expect(v.resolveLink('Monitoring.md', '/PKM/IT/Contacts/X.md')?.path).toBe('/PKM/IT/Monitoring.md')
    expect(v.resolveLink('/home/me/Dropbox/PKM/IT/Monitoring.md', from)?.path).toBe('/PKM/IT/Monitoring.md')
    expect(v.resolveLink('../../../Other/outside.md', from)).toBeUndefined()
  })

  it('resolves app:// links that Obsidian writes on paste', () => {
    const v = vault()
    const from = '/PKM/IT/Monitoring.md'
    expect(v.resolveLink('app://obsidian.md/Sam%20Rivera', from)?.path).toBe('/PKM/IT/People/Sam Rivera.md')
    expect(v.resolveLink('app://bde56c/home/me/PKM/IT/MediaFiles/Images/image%20(390).png?1756', from)?.name).toBe('image (390).png')
    expect(v.resolveLink('app://obsidian.md/index.html#server', from)).toBeUndefined()
  })

  it('applies deletions, including whole folders', () => {
    const v = vault()
    v.apply([{ kind: 'deleted', path: '/PKM/IT/Old' }, { kind: 'deleted', path: '/pkm/it/monitoring.md' }])
    expect(v.resolveWikilink('Monitoring', '/PKM/IT/People/Sam Rivera.md')?.path).toBe('/PKM/Personal/Monitoring.md')
  })

  it('keeps what is inside a folder that Dropbox reports again', () => {
    const v = vault()
    const size = v.size
    v.apply([folder('/PKM/IT')])
    expect(v.size).toBe(size)
    expect(v.isVault('/PKM/IT')).toBe(true)
    expect(v.resolveWikilink('Sam Rivera', '/PKM/IT/Monitoring.md')?.path).toBe('/PKM/IT/People/Sam Rivera.md')
  })

  it('replaces a file with its newer version, once', () => {
    const v = vault()
    const size = v.size
    v.apply([{ ...file('/PKM/IT/monitoring.md'), rev: '2' } as Change])
    expect(v.size).toBe(size)
    expect(v.get('/PKM/IT/Monitoring.md')).toMatchObject({ rev: '2' })
    expect(v.searchNames('monitoring')).toHaveLength(3)
  })

  it('drops the contents of a folder replaced by a file', () => {
    const v = vault()
    v.apply([folder('/PKM/IT/Old'), file('/PKM/IT/Old')])
    expect(v.get('/PKM/IT/Old')?.kind).toBe('file')
    expect(v.get('/PKM/IT/Old/Monitoring.md')).toBeUndefined()
  })

  it('rebuilds vaults from a cache', () => {
    const v = vault()
    const copy = new VaultIndex('/PKM', [...v.entries(), ...vaultMarkers(v.vaultFolders())])
    expect(copy.vaultOf('/PKM/IT/People/Sam Rivera.md')).toBe('/PKM/IT')
  })

  it('searches note names, ignoring accents', () => {
    const v = vault()
    expect(v.searchNames('reuniao')[0]?.name).toBe('Reunião.md')
    expect(v.searchNames('monitoring').map((e) => e.path)).toEqual([
      '/PKM/IT/Monitoring.md', '/PKM/Personal/Monitoring.md', '/PKM/IT/Old/Monitoring.md',
    ])
  })
})
