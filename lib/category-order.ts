export function kidsCollectionLast<T extends { slug: string }>(categories: T[]): T[] {
  return [...categories].sort((a, b) => Number(a.slug === 'kids-collection') - Number(b.slug === 'kids-collection'));
}
