import type { CartItem, Language, Product } from '../types/store';

export interface CrossSellRecommendation {
  product: Product;
  reason: string;
}

export function getSmartCrossSellSuggestions(
  cartItems: CartItem[],
  allProducts: Product[],
  language: Language,
  limit = 2
): CrossSellRecommendation[] {
  if (cartItems.length === 0) return [];

  const cartIds = new Set(cartItems.map((i) => i.product.id));
  const hasQuadricycle = cartItems.some(
    (i) => i.product.category === 'quadricycles'
  );
  const hasEbike = cartItems.some((i) => i.product.category === 'ebikes');
  const hasScooter = cartItems.some((i) => i.product.category === 'scooters');
  const hasElectricScooter = cartItems.some(
    (i) => i.product.category === 'electric_scooters'
  );
  const hasEvolutive = cartItems.some((i) => i.product.category === 'evolutive');
  const hasAnyVehicle =
    hasQuadricycle || hasEbike || hasScooter || hasElectricScooter || hasEvolutive;
  const cartModelTitles = cartItems.map((i) => i.product.name.fr.toLowerCase());

  const accessories = allProducts.filter(
    (p) => p.category === 'accessories' && !cartIds.has(p.id)
  );
  if (accessories.length === 0) return [];

  const scored: { product: Product; score: number; reason: string }[] = [];

  for (const acc of accessories) {
    const skuLower = acc.sku.toLowerCase();
    const titleLower = acc.name.fr.toLowerCase();
    const tags = (acc.compatibiliteTags || []).map((t) => t.toLowerCase());
    const matchesTag = tags.some((tag) =>
      cartModelTitles.some((name) => name.includes(tag) || tag.includes(name))
    );

    let score = matchesTag ? 80 : 1;
    let reason =
      language === 'fr'
        ? hasAnyVehicle
          ? 'Livraison accessoire offerte (0,00 €) avec votre véhicule'
          : 'Équipement recommandé avec votre véhicule'
        : language === 'de'
        ? hasAnyVehicle
          ? 'Gratis-Zubehörversand (0,00 €) mit Ihrem Fahrzeug'
          : 'Empfohlenes Zubehör für Ihr Fahrzeug'
        : hasAnyVehicle
        ? 'Free accessory shipping (€0.00) with your vehicle'
        : 'Recommended gear for your vehicle';

    if (
      hasQuadricycle &&
      (skuLower.includes('wb') ||
        titleLower.includes('wallbox') ||
        titleLower.includes('borne'))
    ) {
      score = 100;
      reason =
        language === 'fr'
          ? 'Recharge 3,7 kW L6e · Livraison offerte (0,00 €)'
          : language === 'de'
          ? '3,7 kW Laden L6e · Versand 0,00 €'
          : '3.7 kW L6e fast charging · Free shipping (€0.00)';
    } else if (
      (hasEbike || hasScooter || hasElectricScooter) &&
      (skuLower.includes('ulock') || titleLower.includes('u-lock'))
    ) {
      score = 98;
      reason =
        language === 'fr'
          ? 'Antivol U + Support Alu · Port offert (0,00 €) avec véhicule'
          : language === 'de'
          ? 'U-Schloss + Alu-Halter · 0,00 € Versand mit Fahrzeug'
          : 'U-Lock + Alloy Mount · Free (€0.00) shipping with vehicle';
    } else if (
      (hasEbike || hasScooter || hasElectricScooter || hasEvolutive) &&
      (skuLower.includes('sec') ||
        titleLower.includes('casque') ||
        titleLower.includes('antivol'))
    ) {
      score = 95;
      reason =
        language === 'fr'
          ? 'Casque CE & sécurité · Livraison offerte (0,00 €)'
          : language === 'de'
          ? 'CE-Helm & Sicherheit · Versand 0,00 €'
          : 'CE helmet & safety · Free shipping (€0.00)';
    } else if (
      (hasEbike || hasScooter || hasElectricScooter) &&
      (skuLower.includes('bat') || titleLower.includes('batterie'))
    ) {
      score = 88;
      reason =
        language === 'fr'
          ? 'Autonomie étendue · Port offert (0,00 €) avec véhicule'
          : language === 'de'
          ? 'Mehr Reichweite · Gratis-Versand mit Fahrzeug'
          : 'Extended range · Free shipping with vehicle';
    }

    scored.push({ product: acc, score, reason });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ product, reason }) => ({ product, reason }));
}
