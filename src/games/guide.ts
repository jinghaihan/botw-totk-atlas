export function pointGuideUrl(guide?: string): string | undefined {
  const value = guide?.trim()
  if (!value)
    return undefined
  if (/^[a-z][a-z\d+.-]*:/i.test(value)) {
    try {
      const url = new URL(value)
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined
    }
    catch {
      return undefined
    }
  }
  if (/^[\\/]/.test(value))
    return undefined
  return `https://www.zeldadungeon.net/wiki/${encodeURIComponent(value.replaceAll(' ', '_'))}`
}
