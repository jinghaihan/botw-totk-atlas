export function pointGuideUrl(guide?: string): string | undefined {
  const value = guide?.trim()
  if (!value)
    return undefined
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined
  }
  catch {
    return undefined
  }
}
