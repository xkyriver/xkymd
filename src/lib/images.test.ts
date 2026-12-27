import { describe, expect, it, vi } from 'vitest'
import { ImageMemory } from './images'

const blob = (size: number) => new Blob(['x'.repeat(size)])

describe('ImageMemory', () => {
  it('downloads an image once, even when asked twice at the same time', async () => {
    const read = vi.fn(async () => ({ blob: blob(1), rev: '1' }))
    const images = new ImageMemory(read)
    await Promise.all([images.get('/N/a.png', '1'), images.get('/N/A.png', '1')])
    await images.get('/N/a.png', '1')
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('downloads again when the image changed, or when only an older copy came', async () => {
    let rev = '1'
    const read = vi.fn(async () => ({ blob: blob(1), rev }))
    const images = new ImageMemory(read)
    await images.get('/N/a.png', '1')
    // Offline, the answer to revision 2 may be the copy of revision 1.
    await images.get('/N/a.png', '2')
    rev = '2'
    await images.get('/N/a.png', '2')
    await images.get('/N/a.png', '2')
    expect(read).toHaveBeenCalledTimes(3)
  })

  it('reads again after being cleared', async () => {
    const read = vi.fn(async () => ({ blob: blob(1), rev: '1' }))
    const images = new ImageMemory(read)
    await images.get('/N/a.png', '1')
    images.clear()
    await images.get('/N/a.png', '1')
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('tries again after a failure', async () => {
    const read = vi.fn(async () => ({ blob: blob(1), rev: '1' })).mockRejectedValueOnce(new Error('offline'))
    const images = new ImageMemory(read)
    await expect(images.get('/N/a.png', '1')).rejects.toThrow('offline')
    expect((await images.get('/N/a.png', '1')).size).toBe(1)
  })

  it('drops the least recently shown when full, and never keeps one bigger than the limit', async () => {
    const read = vi.fn(async (path: string) => ({ blob: blob(path.includes('big') ? 50 : 10), rev: '1' }))
    const images = new ImageMemory(read, 25)
    const get = async (name: string) => {
      const before = read.mock.calls.length
      await images.get(`/N/${name}`, '1')
      return read.mock.calls.length > before ? 'downloaded' : 'memory'
    }
    await get('a')
    await get('b')
    expect(await get('a')).toBe('memory')
    await get('c')
    expect(await get('a')).toBe('memory')
    expect(await get('b')).toBe('downloaded')
    await get('big')
    expect(await get('big')).toBe('downloaded')
    expect(await get('b')).toBe('memory')
  })
})
