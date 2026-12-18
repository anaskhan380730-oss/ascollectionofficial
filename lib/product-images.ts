type ProductImageSource = {
  slug?: string;
  name?: string;
  images?: unknown;
};

export function isCloudinaryImage(src: string): boolean {
  try {
    const url = new URL(src);
    return url.hostname === 'res.cloudinary.com' && url.pathname.includes('/image/upload/');
  } catch {
    return false;
  }
}

export function cloudinaryImageLoader({ src, width }: { src: string; width: number; quality?: number }): string {
  if (!isCloudinaryImage(src)) return src;

  const url = new URL(src);
  const uploadMarker = '/image/upload/';
  const uploadIndex = url.pathname.indexOf(uploadMarker);
  if (uploadIndex < 0) return src;

  const assetPath = url.pathname.slice(uploadIndex + uploadMarker.length);
  const firstSegment = assetPath.split('/')[0] || '';
  const alreadyTransformed = /^(?:a_|b_|c_|dpr_|e_|f_|g_|h_|q_|r_|w_|ar_)/.test(firstSegment);
  if (alreadyTransformed) return src;

  const transformations = `c_limit,w_${Math.max(160, Math.min(width, 1600))}/f_auto/q_auto/`;
  url.pathname = `${url.pathname.slice(0, uploadIndex + uploadMarker.length)}${transformations}${assetPath}`;
  return url.toString();
}

export function getProductImages(product: ProductImageSource): string[] {
  const saved = Array.isArray(product.images)
    ? product.images.filter((image): image is string => typeof image === 'string' && image.length > 0)
    : [];
  return saved;
}
