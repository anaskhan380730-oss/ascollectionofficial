import { absoluteUrl, SITE_NAME } from '@/lib/seo';
import { getProductImages } from '@/lib/product-images';

type CatalogProduct = {
  name: string;
  slug: string;
  sku: string;
  description: string;
  price: number;
  images: unknown;
  category?: { name: string } | null;
  variants?: Array<{ active: boolean; stock: number }>;
};

export function productJsonLd(product: CatalogProduct) {
  const images = getProductImages(product).map(absoluteUrl);
  const description = product.description.replace(/<[^>]*>/g, ' ').replace(/[*_`#>-]/g, ' ').replace(/\s+/g, ' ').trim();
  const inStock = product.variants?.some(variant => variant.active && variant.stock > 0) ?? false;

  return {
    '@type': 'Product',
    name: product.name,
    description: description.slice(0, 5000),
    sku: product.sku,
    category: product.category?.name,
    image: images.length ? images : undefined,
    url: absoluteUrl(`/product/${product.slug}`),
    brand: { '@type': 'Brand', name: SITE_NAME },
    offers: {
      '@type': 'Offer',
      url: absoluteUrl(`/product/${product.slug}`),
      priceCurrency: 'PKR',
      price: product.price,
      availability: `https://schema.org/${inStock ? 'InStock' : 'OutOfStock'}`,
      itemCondition: 'https://schema.org/NewCondition',
    },
  };
}

export function itemListJsonLd(products: CatalogProduct[], name: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    itemListElement: products.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: productJsonLd(product),
    })),
  };
}

export function homepageProductsJsonLd(products: CatalogProduct[]) {
  return {
    '@context': 'https://schema.org',
    '@graph': products.slice(0, 12).map(product => {
      const image = getProductImages(product).slice(0, 1).map(absoluteUrl)[0];
      const inStock = product.variants?.some(variant => variant.active && variant.stock > 0) ?? false;
      const productUrl = absoluteUrl(`/product/${product.slug}`);
      return {
        '@type': 'Product',
        '@id': `${productUrl}#product`,
        name: product.name,
        sku: product.sku,
        category: product.category?.name,
        image,
        url: productUrl,
        brand: { '@type': 'Brand', name: SITE_NAME },
        offers: {
          '@type': 'Offer',
          url: productUrl,
          priceCurrency: 'PKR',
          price: product.price,
          availability: `https://schema.org/${inStock ? 'InStock' : 'OutOfStock'}`,
          itemCondition: 'https://schema.org/NewCondition',
        },
      };
    }),
  };
}
