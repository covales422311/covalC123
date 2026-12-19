import type { Locale } from './types';

export interface Translations {
  nav: {
    catalog: string;
    compare: string;
    garage: string;
    compliance: string;
    admin: string;
    bag: string;
  };
  hero: {
    kicker: string;
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    pause: string;
    play: string;
  };
  sections: {
    featuredTitle: string;
    featuredSub: string;
    craftTitle: string;
    craftSub: string;
    catalogTitle: string;
    catalogSub: string;
    compareTitle: string;
    compareSub: string;
    garageTitle: string;
    garageSub: string;
    complianceTitle: string;
    complianceSub: string;
    adminTitle: string;
    adminSub: string;
  };
  filters: {
    searchPlaceholder: string;
    category: string;
    allCategories: string;
    homologation: string;
    allHomologations: string;
    compatibleWith: string;
    anyVehicle: string;
    minRange: string;
    maxPrice: string;
    inStockOnly: string;
    reset: string;
    results: string;
  };
  product: {
    inclVat: string;
    exclVat: string;
    addToBag: string;
    compare: string;
    inCompare: string;
    inStock: string;
    outOfStock: string;
    warehouse: string;
    leadTime: string;
    days: string;
    range: string;
    battery: string;
    power: string;
    chargeTime: string;
    weight: string;
    topSpeed: string;
    compatibleAccessories: string;
    bomNotice: string;
    reviews: string;
    close: string;
  };
  cart: {
    title: string;
    empty: string;
    subtotalHt: string;
    shippingHt: string;
    vat: string;
    totalTtc: string;
    reserveCta: string;
    completeOrder: string;
    releaseLock: string;
    reservedUntil: string;
    remove: string;
    orderConfirmed: string;
    withdrawalNote: string;
  };
  legal: {
    imprint: string;
    privacy: string;
    withdrawal: string;
    terms: string;
    copyright: string;
  };
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  fr: {
    nav: {
      catalog: 'Catalogue',
      compare: 'Comparateur',
      garage: 'Garage',
      compliance: 'Conformité UE',
      admin: 'Admin',
      bag: 'Panier',
    },
    hero: {
      kicker: 'France · Allemagne · Union européenne',
      title: 'La mobilité électrique conçue pour la route européenne',
      subtitle:
        'Vélos urbains, scooters L1e/L3e, motos et quadricycles homologués FR/DE. Stock sérialisé VIN & batterie, passeport UE 2023/1542 et facturation TVA OSS automatique.',
      primaryCta: 'Découvrir le catalogue',
      secondaryCta: 'Vérifier la conformité',
      pause: 'Pause',
      play: 'Lecture',
    },
    sections: {
      featuredTitle: 'Sélection phare',
      featuredSub: 'Véhicules homologués expédiés depuis nos hubs de Lyon et Munich.',
      craftTitle: 'Ingénierie, traçabilité et droit européen',
      craftSub: 'Chaque châssis, batterie amovible et chargeur porte un identifiant unique relié à votre dossier client.',
      catalogTitle: 'Catalogue complet',
      catalogSub: 'Filtrage instantané synchronisé avec l’URL et disponibilité BOM calculée en temps réel.',
      compareTitle: 'Comparateur côte à côte',
      compareSub: 'Comparez jusqu’à trois véhicules électriques selon leurs données d’homologation et d’autonomie.',
      garageTitle: 'Garage personnel',
      garageSub: 'Retrouvez vos numéros VIN, certificats COC, garanties et passeports numériques de batterie.',
      complianceTitle: 'Conformité UE & Passeport Batterie',
      complianceSub: 'Règlement (UE) 2023/1542 Article 77 applicable dès le 18 février 2027, TVA OSS et recyclage ADR.',
      adminTitle: 'Console ERP, CMS & Audit',
      adminSub: 'Source unique de vérité des stocks sérialisés, campagnes saisonnières et webhooks idempotents.',
    },
    filters: {
      searchPlaceholder: 'Rechercher un modèle, SKU, homologation…',
      category: 'Catégorie',
      allCategories: 'Toutes les catégories',
      homologation: 'Homologation',
      allHomologations: 'Toutes classes',
      compatibleWith: 'Compatible avec mon véhicule',
      anyVehicle: 'Tous les produits',
      minRange: 'Autonomie min.',
      maxPrice: 'Budget max. TTC',
      inStockOnly: 'En stock uniquement',
      reset: 'Réinitialiser',
      results: 'résultat(s)',
    },
    product: {
      inclVat: 'TTC',
      exclVat: 'HT',
      addToBag: 'Ajouter au panier',
      compare: 'Comparer',
      inCompare: 'Comparé',
      inStock: 'En stock',
      outOfStock: 'Rupture',
      warehouse: 'Entrepôt',
      leadTime: 'Expédition estimée',
      days: 'j',
      range: 'Autonomie',
      battery: 'Batterie',
      power: 'Puissance',
      chargeTime: 'Charge',
      weight: 'Poids',
      topSpeed: 'Vitesse max.',
      compatibleAccessories: 'Accessoires garantis compatibles',
      bomNotice: 'Nomenclature dynamique : stock lié au module partagé',
      reviews: 'Avis vérifiés',
      close: 'Fermer',
    },
    cart: {
      title: 'Votre panier',
      empty: 'Votre panier est vide.',
      subtotalHt: 'Sous-total HT',
      shippingHt: 'Livraison HT',
      vat: 'TVA',
      totalTtc: 'Total TTC',
      reserveCta: 'Réserver le stock (15 min)',
      completeOrder: 'Confirmer la commande',
      releaseLock: 'Libérer le stock',
      reservedUntil: 'Stock réservé jusqu’à',
      remove: 'Retirer',
      orderConfirmed: 'Commande confirmée',
      withdrawalNote: 'Droit légal de rétractation européen : 14 jours à compter de la livraison.',
    },
    legal: {
      imprint: 'Mentions légales',
      privacy: 'Confidentialité',
      withdrawal: 'Droit de rétractation (14 j)',
      terms: 'CGV',
      copyright: 'E-Mobility Premium Europe SAS · Lyon & Munich',
    },
  },
  de: {
    nav: {
      catalog: 'Katalog',
      compare: 'Vergleich',
      garage: 'Garage',
      compliance: 'EU-Konformität',
      admin: 'Admin',
      bag: 'Warenkorb',
    },
    hero: {
      kicker: 'Deutschland · Frankreich · Europäische Union',
      title: 'Elektrische Mobilität für Europas Straßen gebaut',
      subtitle:
        'E-Bikes, L1e/L3e-Roller, Motorräder und Leichtkraftfahrzeuge mit DE/FR-Zulassung. Seriennummern-ERP, EU-2023/1542-Batteriepass und automatische OSS-MwSt.',
      primaryCta: 'Katalog entdecken',
      secondaryCta: 'EU-Konformität prüfen',
      pause: 'Pause',
      play: 'Abspielen',
    },
    sections: {
      featuredTitle: 'Ausgewählte Modelle',
      featuredSub: 'Zugelassene Fahrzeuge mit direktem Versand aus unseren Lagern München und Lyon.',
      craftTitle: 'Präzision, Rückverfolgbarkeit und EU-Recht',
      craftSub: 'Jedes Fahrgestell, jedes Akkupack und jedes Ladegerät ist eindeutig mit Ihrer Fahrzeugakte verknüpft.',
      catalogTitle: 'Gesamtkatalog',
      catalogSub: 'Sofortige Filterung mit URL-Synchronisation und dynamischer Stücklisten-Verfügbarkeit.',
      compareTitle: 'Direktvergleich',
      compareSub: 'Vergleichen Sie bis zu drei Elektrofahrzeuge nach Zulassung, Reichweite und Ladezeit.',
      garageTitle: 'Persönliche Garage',
      garageSub: 'Ihre FIN-Nummern, COC-Zertifikate, Garantien und digitalen Batteriepässe an einem Ort.',
      complianceTitle: 'EU-Konformität & Batteriepass',
      complianceSub: 'Verordnung (EU) 2023/1542 Artikel 77 ab 18. Februar 2027, OSS-USt. und ADR-Recycling.',
      adminTitle: 'ERP-, CMS- & Audit-Konsole',
      adminSub: 'Einzige Wahrheitsquelle für serialisierte Bestände, Saisonkampagnen und idempotente Webhooks.',
    },
    filters: {
      searchPlaceholder: 'Modell, SKU oder Zulassung suchen…',
      category: 'Kategorie',
      allCategories: 'Alle Kategorien',
      homologation: 'Zulassung',
      allHomologations: 'Alle Klassen',
      compatibleWith: 'Kompatibel mit meinem Fahrzeug',
      anyVehicle: 'Alle Produkte',
      minRange: 'Min. Reichweite',
      maxPrice: 'Max. Budget inkl. MwSt.',
      inStockOnly: 'Nur auf Lager',
      reset: 'Zurücksetzen',
      results: 'Treffer',
    },
    product: {
      inclVat: 'inkl. MwSt.',
      exclVat: 'netto',
      addToBag: 'In den Warenkorb',
      compare: 'Vergleichen',
      inCompare: 'Im Vergleich',
      inStock: 'Auf Lager',
      outOfStock: 'Nicht verfügbar',
      warehouse: 'Lager',
      leadTime: 'Lieferzeit ca.',
      days: 'Tage',
      range: 'Reichweite',
      battery: 'Akku',
      power: 'Leistung',
      chargeTime: 'Ladezeit',
      weight: 'Gewicht',
      topSpeed: 'Höchstgeschw.',
      compatibleAccessories: 'Garantiert kompatibles Zubehör',
      bomNotice: 'Dynamische Stückliste: Bestand gekoppelt an Modul',
      reviews: 'Verifizierte Bewertungen',
      close: 'Schließen',
    },
    cart: {
      title: 'Ihr Warenkorb',
      empty: 'Ihr Warenkorb ist leer.',
      subtotalHt: 'Zwischensumme netto',
      shippingHt: 'Versand netto',
      vat: 'MwSt.',
      totalTtc: 'Gesamt inkl. MwSt.',
      reserveCta: 'Bestand reservieren (15 Min.)',
      completeOrder: 'Bestellung abschließen',
      releaseLock: 'Reservierung lösen',
      reservedUntil: 'Reserviert bis',
      remove: 'Entfernen',
      orderConfirmed: 'Bestellung bestätigt',
      withdrawalNote: 'Gesetzliches EU-Widerrufsrecht: 14 Tage ab Zustellung.',
    },
    legal: {
      imprint: 'Impressum',
      privacy: 'Datenschutz',
      withdrawal: 'Widerrufsrecht (14 Tage)',
      terms: 'AGB',
      copyright: 'E-Mobility Premium Europe SAS · München & Lyon',
    },
  },
  en: {
    nav: {
      catalog: 'Catalog',
      compare: 'Compare',
      garage: 'Garage',
      compliance: 'EU Compliance',
      admin: 'Admin',
      bag: 'Bag',
    },
    hero: {
      kicker: 'France · Germany · European Union',
      title: 'Electric mobility engineered for European roads',
      subtitle:
        'Homologated e-bikes, L1e/L3e scooters, motorcycles, and quadricycles. Serialized VIN & battery ERP, EU 2023/1542 passport, and automated OSS VAT checkout.',
      primaryCta: 'Explore Catalog',
      secondaryCta: 'Inspect EU Compliance',
      pause: 'Pause',
      play: 'Play',
    },
    sections: {
      featuredTitle: 'Featured Collection',
      featuredSub: 'Road-homologated vehicles dispatched from our Lyon and Munich hubs.',
      craftTitle: 'Precision, traceability, and EU law',
      craftSub: 'Every chassis, removable battery module, and charger is uniquely paired with your customer dossier.',
      catalogTitle: 'Full Catalog',
      catalogSub: 'Instant faceted search synced to the URL with live BOM virtual stock calculation.',
      compareTitle: 'Side-by-Side Comparator',
      compareSub: 'Compare up to three electric vehicles across homologation, range, battery, and charging.',
      garageTitle: 'Personal Garage',
      garageSub: 'Access your VINs, COC certificates, warranties, and EU digital battery passports.',
      complianceTitle: 'EU Compliance & Battery Passport',
      complianceSub: 'Regulation (EU) 2023/1542 Article 77 effective 18 February 2027, OSS VAT, and ADR recycling.',
      adminTitle: 'ERP, CMS & Audit Console',
      adminSub: 'Single source of truth for serialized inventory, seasonal campaigns, and idempotent webhooks.',
    },
    filters: {
      searchPlaceholder: 'Search model, SKU, homologation…',
      category: 'Category',
      allCategories: 'All Categories',
      homologation: 'Homologation',
      allHomologations: 'All Classes',
      compatibleWith: 'Compatible with my vehicle',
      anyVehicle: 'All Products',
      minRange: 'Min. Range',
      maxPrice: 'Max. Budget incl. VAT',
      inStockOnly: 'In Stock Only',
      reset: 'Reset',
      results: 'result(s)',
    },
    product: {
      inclVat: 'incl. VAT',
      exclVat: 'excl. VAT',
      addToBag: 'Add to Bag',
      compare: 'Compare',
      inCompare: 'Comparing',
      inStock: 'In Stock',
      outOfStock: 'Out of Stock',
      warehouse: 'Warehouse',
      leadTime: 'Est. Dispatch',
      days: 'd',
      range: 'Range',
      battery: 'Battery',
      power: 'Power',
      chargeTime: 'Charge Time',
      weight: 'Weight',
      topSpeed: 'Top Speed',
      compatibleAccessories: 'Guaranteed Compatible Accessories',
      bomNotice: 'Dynamic BOM: stock linked to shared module',
      reviews: 'Verified Reviews',
      close: 'Close',
    },
    cart: {
      title: 'Shopping Bag',
      empty: 'Your bag is currently empty.',
      subtotalHt: 'Subtotal excl. VAT',
      shippingHt: 'Shipping excl. VAT',
      vat: 'VAT',
      totalTtc: 'Total incl. VAT',
      reserveCta: 'Reserve Stock (15 min)',
      completeOrder: 'Confirm Order',
      releaseLock: 'Release Lock',
      reservedUntil: 'Stock locked until',
      remove: 'Remove',
      orderConfirmed: 'Order Confirmed',
      withdrawalNote: 'EU statutory right of withdrawal: 14 days from delivery.',
    },
    legal: {
      imprint: 'Legal Notice',
      privacy: 'Privacy Policy',
      withdrawal: 'Right of Withdrawal (14d)',
      terms: 'Terms of Sale',
      copyright: 'E-Mobility Premium Europe SAS · Lyon & Munich',
    },
  },
};

export function categoryLabel(category: string, locale: Locale): string {
  const map: Record<string, { fr: string; de: string; en: string }> = {
    ebike_urban: { fr: 'Vélo urbain', de: 'Urban E-Bike', en: 'Urban E-Bike' },
    ebike_mtb: { fr: 'VTT électrique', de: 'E-MTB', en: 'All-Terrain E-MTB' },
    ebike_cargo: { fr: 'Vélo cargo', de: 'Lastenrad', en: 'Cargo E-Bike' },
    escooter_l1e: { fr: 'Scooter 50 eq. (L1e)', de: 'Roller AM (L1e)', en: 'Scooter 50 eq. (L1e)' },
    escooter_l3e: { fr: 'Scooter 125 eq. (L3e)', de: 'Roller A1 (L3e)', en: 'Scooter 125 eq. (L3e)' },
    emoto: { fr: 'Moto électrique', de: 'E-Motorrad', en: 'Electric Motorcycle' },
    kickscooter: { fr: 'Trottinette homologuée', de: 'E-Scooter (ABE)', en: 'Homologated E-Scooter' },
    quadricycle_l6e: { fr: 'Sans permis L6e', de: 'Leichtfahrzeug L6e', en: 'Quadricycle L6e' },
    quadricycle_l7e: { fr: 'Quadricycle L7e', de: 'Quadricycle L7e', en: 'Quadricycle L7e' },
    battery: { fr: 'Batterie amovible', de: 'Akkumodul', en: 'Battery Pack' },
    charger: { fr: 'Chargeur rapide', de: 'Schnellladegerät', en: 'Fast Charger' },
    safety: { fr: 'Sécurité', de: 'Sicherheit', en: 'Safety Gear' },
    accessory: { fr: 'Accessoire', de: 'Zubehör', en: 'Accessory' },
  };
  return map[category]?.[locale] ?? category;
}
