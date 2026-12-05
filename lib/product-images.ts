type ProductImageSource = {
  slug?: string;
  name?: string;
  images?: unknown;
};

export function getProductImages(product: ProductImageSource): string[] {
  const saved = Array.isArray(product.images)
    ? product.images.filter((image): image is string => typeof image === 'string' && image.length > 0)
    : [];
  return saved;
}
