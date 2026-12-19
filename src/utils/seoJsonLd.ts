import type { Language, Product, StoreSettings } from '../types/store';

const PRODUCT_JSONLD_SCRIPT_ID = 'liberty-product-jsonld';

export function injectProductJsonLd(params: {
  product: Product | null;
  colorId?: string;
  batteryId?: string;
  language: Language;
  settings: StoreSettings;
}): void {
  if (typeof document === 'undefined') return;

  const existing = document.getElementById(PRODUCT_JSONLD_SCRIPT_ID);
  if (!params.product) {
    existing?.remove();
    return;
  }

  const { product, colorId, batteryId, language, settings } = params;
  const color = product.colorOptions.find((c) => c.id === colorId);
  const battery = product.batteryOptions.find((b) => b.id === batteryId);
  const priceTtc = Number(
    (
      product.priceEur +
      (color?.priceDeltaEur ?? 0) +
      (battery?.priceDeltaEur ?? 0)
    ).toFixed(2)
  );
  const origin = window.location.origin;
  const imageUrl = product.image?.startsWith('http')
    ? product.image
    : `${origin}${product.image?.startsWith('/') ? '' : '/'}${product.image || ''}`;
  const productUrl = `${origin}/?sku=${encodeURIComponent(product.sku)}${
    colorId ? `&color=${encodeURIComponent(colorId)}` : ''
  }${batteryId ? `&battery=${encodeURIComponent(batteryId)}` : ''}`;

  const schemaObj: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name[language] || product.name.fr,
    description: product.description[language] || product.subtitle[language],
    sku: product.sku,
    mpn: product.sku,
    image: [imageUrl],
    brand: {
      '@type': 'Brand',
      name: product.brand || settings.legal.companyName,
    },
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'EUR',
      price: priceTtc.toFixed(2),
      availability:
        product.inStock && product.stockCount > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/PreOrder',
      itemCondition: 'https://schema.org/NewCondition',
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingDestination: [
          { '@type': 'DefinedRegion', addressCountry: 'FR' },
          { '@type': 'DefinedRegion', addressCountry: 'DE' },
        ],
        shippingRate: {
          '@type': 'MonetaryAmount',
          value:
            priceTtc >= (settings.logistics.freeShippingThresholdEur || 500)
              ? '0.00'
              : '15.00',
          currency: 'EUR',
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: {
            '@type': 'QuantitativeValue',
            minValue: 1,
            maxValue: 2,
            unitCode: 'DAY',
          },
          transitTime: {
            '@type': 'QuantitativeValue',
            minValue: 2,
            maxValue: 5,
            unitCode: 'DAY',
          },
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: ['FR', 'DE', 'BE', 'ES', 'IT', 'NL'],
        returnPolicyCategory:
          'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 14,
        returnMethod: 'https://schema.org/ReturnByMail',
      },
    },
  };

  if (product.ean && /^\d{8,14}$/.test(product.ean.trim())) {
    schemaObj.gtin = product.ean.trim();
  }

  if (product.reviewCount > 0) {
    schemaObj.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: product.rating,
      reviewCount: product.reviewCount,
    };
  }

  const scriptEl =
    (existing as HTMLScriptElement | null) || document.createElement('script');
  scriptEl.id = PRODUCT_JSONLD_SCRIPT_ID;
  scriptEl.type = 'application/ld+json';
  scriptEl.textContent = JSON.stringify(schemaObj);
  if (!existing) {
    document.head.appendChild(scriptEl);
  }
}

export function syncHreflangLinks(language: Language): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = language;
  const url = new URL(window.location.href);
  const langs: Array<'fr' | 'de' | 'en' | 'x-default'> = [
    'fr',
    'de',
    'en',
    'x-default',
  ];
  for (const lang of langs) {
    let link = document.querySelector(
      `link[rel="alternate"][hreflang="${lang}"]`
    ) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'alternate';
      link.hreflang = lang;
      document.head.appendChild(link);
    }
    const copy = new URL(url.toString());
    copy.searchParams.set('lang', lang === 'x-default' ? 'fr' : lang);
    link.href = copy.toString();
  }
}
