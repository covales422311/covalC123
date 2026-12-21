import { Language } from '../types/store';

export interface TranslationDictionary {
  nav: {
    searchPlaceholder: string;
    allCategories: string;
    ebikes: string;
    quadricycles: string;
    scooters: string;
    electricScooters: string;
    evolutive: string;
    accessories: string;
    clearSearch: string;
    cart: string;
    languageLabel: string;
    currencyLabel: string;
    resultsFound: string;
    viewProduct: string;
    accountLabel: string;
    cartPreviewTitle: string;
    cartPreviewEmpty: string;
    cartPreviewOpenCart: string;
    cartPreviewCheckout: string;
    ttcLabel: string;
  };
  hero: {
    kicker: string;
    title: string;
    subtitle: string;
    ctaPrimary: string;
    ctaSecondary: string;
    reassurance1Title: string;
    reassurance1Sub: string;
    reassurance2Title: string;
    reassurance2Sub: string;
    reassurance3Title: string;
    reassurance3Sub: string;
    reassurance4Title: string;
    reassurance4Sub: string;
  };
  categories: {
    sectionTitle: string;
    sectionSubtitle: string;
    explore: string;
    itemsCount: string;
    bestsellersTitle: string;
    bestsellersDesc: string;
    ebikesTitle: string;
    ebikesDesc: string;
    quadsTitle: string;
    quadsDesc: string;
    scootersTitle: string;
    scootersDesc: string;
    electricScootersTitle: string;
    electricScootersDesc: string;
    evolutiveTitle: string;
    evolutiveDesc: string;
    accTitle: string;
    accDesc: string;
    evolutiveSpotlightHeadline: string;
    evolutiveSpotlightBody: string;
    evolutiveSpotlightCta: string;
    recommendedTitle: string;
    recommendedSubtitle: string;
    recommendedCta: string;
  };
  catalog: {
    sectionTitle: string;
    all: string;
    ebikes: string;
    quadricycles: string;
    scooters: string;
    electricScooters: string;
    evolutive: string;
    accessories: string;
    garageFilterTitle: string;
    garageFilterAll: string;
    garageFilterClear: string;
    garageFilterBadge: string;
    sortLabel: string;
    sortFeatured: string;
    sortPriceAsc: string;
    sortPriceDesc: string;
    sortRating: string;
    inStockOnly: string;
    inStock: string;
    lowStock: string;
    reservationBadge: string;
    colorLabel: string;
    batteryLabel: string;
    specRange: string;
    specSpeed: string;
    specPower: string;
    specWeight: string;
    specCharging: string;
    specCe: string;
    reviews: string;
    warrantyShort: string;
    viewSpecs: string;
    addToCart: string;
    reserveToCart: string;
    added: string;
    noResultsTitle: string;
    noResultsDesc: string;
    resetFilters: string;
    showingCount: string;
    filtersTitle: string;
    filterCategory: string;
    filterAvailability: string;
    filterAllAvail: string;
    filterPreorderOnly: string;
    filterBudget: string;
    filterAllPrices: string;
    filterAutonomy: string;
    filterAllRanges: string;
    filterPower: string;
    filterAllPower: string;
    filterPower250: string;
    filterPower4000: string;
    filterMaxPriceLabel: string;
    filterHomologation: string;
    filterAllHomologations: string;
    ecoEligiblePrefix: string;
  };
  pdp: {
    close: string;
    sku: string;
    verifiedReviews: string;
    financingPrefix: string;
    financingSuffix: string;
    colorSelect: string;
    batterySelect: string;
    quantity: string;
    addToCart: string;
    reserveToCart: string;
    buyNow: string;
    deliveryLabel: string;
    reservationDelivery: string;
    warrantyLabel: string;
    homologationLabel: string;
    assemblyLabel: string;
    assemblyValue: string;
    specsTitle: string;
    reviewsTitle: string;
    outOf5: string;
    basedOn: string;
    verifiedPurchase: string;
    writeReviewTitle: string;
    reviewName: string;
    reviewCity: string;
    reviewRating: string;
    reviewHeadline: string;
    reviewBody: string;
    submitReview: string;
    reviewSuccess: string;
    buyBoxTitle: string;
    vatTtcNote: string;
    ecoBonusBadgeTitle: string;
    ecoBonusComputedNote: string;
    ecoNetEstimatedLabel: string;
    keySpecsTitle: string;
    zoomEnable: string;
    zoomActive: string;
    secureTransaction: string;
  };
  why: {
    sectionTitle: string;
    sectionSubtitle: string;
    pillar1Title: string;
    pillar1Desc: string;
    pillar1Metric: string;
    pillar2Title: string;
    pillar2Desc: string;
    pillar2Metric: string;
    pillar3Title: string;
    pillar3Desc: string;
    pillar3Metric: string;
    pillar4Title: string;
    pillar4Desc: string;
    pillar4Metric: string;
  };
  cart: {
    title: string;
    emptyTitle: string;
    emptyDesc: string;
    continueShopping: string;
    remove: string;
    reservationTag: string;
    subtotal: string;
    shipping: string;
    shippingFree: string;
    freeShippingNote: string;
    vatIncluded: string;
    total: string;
    checkoutCta: string;
    checkoutTitle: string;
    fullName: string;
    email: string;
    phone: string;
    address: string;
    postalCode: string;
    city: string;
    country: string;
    confirmOrder: string;
    backToCart: string;
    orderConfirmedTitle: string;
    orderConfirmedSub: string;
    orderNumberLabel: string;
    orderDispatchNote: string;
    ecoTitle: string;
    ecoProfileLabel: string;
    ecoConversionToggle: string;
    ecoEstimatedAid: string;
    ecoNetPayable: string;
    ecoDisclaimer: string;
    crossSellTitle: string;
    crossSellAdd: string;
    crossSellAdded: string;
  };
  footer: {
    tagline: string;
    hqLabel: string;
    hqAddress: string;
    phoneLabel: string;
    emailLabel: string;
    colCatalog: string;
    colSupport: string;
    colCompany: string;
    warrantyLink: string;
    deliveryLink: string;
    l6eGuideLink: string;
    sparePartsLink: string;
    aboutLink: string;
    showroomLink: string;
    legalLink: string;
    privacyLink: string;
    paymentsNote: string;
    copyright: string;
  };
  infoModal: {
    close: string;
    warrantyTitle: string;
    warrantyBody: string;
    deliveryTitle: string;
    deliveryBody: string;
    l6eTitle: string;
    l6eBody: string;
    legalTitle: string;
    legalBody: string;
  };
}

export const TRANSLATIONS: Record<Language, TranslationDictionary> = {
  fr: {
    nav: {
      searchPlaceholder: 'Rechercher un vélo électrique, voiture sans permis, batterie, référence...',
      allCategories: 'Toutes catégories',
      ebikes: 'Vélos Électriques (VAE)',
      quadricycles: 'Voitures Sans Permis',
      scooters: 'Trottinettes Électriques',
      electricScooters: 'Scooters Électriques',
      evolutive: 'Engins Évolutifs',
      accessories: 'Accessoires & Pièces',
      clearSearch: 'Effacer',
      cart: 'Panier',
      languageLabel: 'Langue',
      currencyLabel: 'Devise',
      resultsFound: 'résultats',
      viewProduct: 'Voir la fiche',
      accountLabel: 'Espace Client',
      cartPreviewTitle: 'Aperçu de votre panier',
      cartPreviewEmpty: 'Votre panier est actuellement vide.',
      cartPreviewOpenCart: 'Voir le panier',
      cartPreviewCheckout: 'Commander',
      ttcLabel: 'TTC',
    },
    hero: {
      kicker: 'Siège & Centre Technique · {city}, France',
      title: 'Re-découvrez la ville. Prenez le contrôle de votre mobilité.',
      subtitle:
        "Du premier âge aux trajets du quotidien, explorez la plus grande sélection de véhicules électriques connectés, de micro-voitures sans permis et d'engins évolutifs haute performance.",
      ctaPrimary: 'Explorer le catalogue',
      ctaSecondary: 'Voitures sans permis L6e',
      reassurance1Title: 'Préparé à {city}',
      reassurance1Sub: 'Contrôle qualité 38 points avant expédition',
      reassurance2Title: 'Garantie 2 ans',
      reassurance2Sub: 'Pièces, batterie & main-d’œuvre en France',
      reassurance3Title: 'Livraison assurée',
      reassurance3Sub: '48–72h vélos · 5–7 j. transporteur L6e',
      reassurance4Title: 'Essai 30 jours',
      reassurance4Sub: 'Satisfait ou remboursé · Acompte 30 % disponible',
    },
    categories: {
      sectionTitle: 'Nos 5 univers Smart Mobilité & Éco-Transports',
      sectionSubtitle:
        'Sélectionnez un univers véhicule ou découvrez nos scooters électriques 50cc/125cc, engins évolutifs et accessoires certifiés.',
      explore: 'Découvrir la sélection',
      itemsCount: 'modèles disponibles',
      bestsellersTitle: 'Meilleures Ventes',
      bestsellersDesc: 'Les véhicules et engins électriques les mieux notés et les plus commandés cette saison.',
      ebikesTitle: 'Vélos Électriques (VAE)',
      ebikesDesc: 'Urbains à courroie carbone, trekking tout-chemin et cargos pliants jusqu’à 155 km d’autonomie.',
      quadsTitle: 'Voitures Électriques Sans Permis',
      quadsDesc: 'Quadricycles légers électriques 2 places et coupés GT4 (L6e · 45 km/h), conduits dès 14 ans.',
      scootersTitle: 'Trottinettes Électriques',
      scootersDesc: 'Châssis magnésium et double suspension hydraulique jusqu’à 70 km d’autonomie (certifiées EN 17128).',
      electricScootersTitle: 'Scooters Électriques',
      electricScootersDesc: 'Scooters urbains équivalents 50cc (L1e) et 125cc (L3e) à batterie amovible, jusqu’à 130 km d’autonomie.',
      evolutiveTitle: 'Engins de Déplacement Évolutifs',
      evolutiveDesc: 'Systèmes modulaires 4-en-1, 5-en-1 et 6-en-1 sans outil de 1 à 10+ ans.',
      accTitle: 'Accessoires & Pièces',
      accDesc: 'Batteries haute densité, bornes murales 3,7 kW, casques LED connectés, antivols U et pièces détachées.',
      evolutiveSpotlightHeadline: "Un seul investissement. Des années d'évolution.",
      evolutiveSpotlightBody:
        'Transformables sans aucun outil en quelques secondes (porteur à canne parentale, draisienne d’équilibre, puis trottinette 3 roues ou 2 roues LED). Sécurité certifiée EN 71 et suivi pérenne de pièces.',
      evolutiveSpotlightCta: 'Découvrir la gamme évolutive',
      recommendedTitle: 'Produits recommandés pour vous',
      recommendedSubtitle: 'Prix TTC (TVA française 20 % incluse) · Expédition suivie depuis {city}',
      recommendedCta: 'Voir l’offre',
    },
    catalog: {
      sectionTitle: 'Catalogue & Fiches Techniques',
      all: 'Tout afficher',
      ebikes: 'Vélos Électriques (VAE)',
      quadricycles: 'Voitures Sans Permis',
      scooters: 'Trottinettes Électriques',
      electricScooters: 'Scooters Électriques',
      evolutive: 'Engins Évolutifs',
      accessories: 'Accessoires & Pièces',
      garageFilterTitle: 'Mon Garage Virtuel · Compatibilité accessoires',
      garageFilterAll: 'Tous les modèles',
      garageFilterClear: 'Afficher tout le catalogue',
      garageFilterBadge: 'Compatible avec :',
      sortLabel: 'Trier par',
      sortFeatured: 'Sélection recommandée',
      sortPriceAsc: 'Prix croissant',
      sortPriceDesc: 'Prix décroissant',
      sortRating: 'Meilleures notes clients',
      inStockOnly: 'En stock - Expédition rapide',
      inStock: 'En stock - Expédition rapide',
      lowStock: 'En stock - Expédition rapide',
      reservationBadge: 'Disponible sur réservation / précommande',
      colorLabel: 'Couleur',
      batteryLabel: 'Batterie / Version',
      specRange: 'Autonomie',
      specSpeed: 'Vitesse max',
      specPower: 'Puissance moteur',
      specWeight: 'Poids',
      specCharging: 'Temps de charge',
      specCe: 'Homologation CE',
      reviews: 'avis',
      warrantyShort: 'Garantie 2 ans',
      viewSpecs: 'Fiche technique',
      addToCart: 'Ajouter au panier',
      reserveToCart: 'Réserver / Précommander',
      added: 'Ajouté',
      noResultsTitle: 'Aucun véhicule ou accessoire ne correspond à votre recherche.',
      noResultsDesc: 'Essayez un autre mot-clé ou réinitialisez les filtres actifs.',
      resetFilters: 'Réinitialiser les filtres',
      showingCount: 'produits affichés',
      filtersTitle: 'Filtres catalogue',
      filterCategory: 'Catégorie',
      filterAvailability: 'Disponibilité',
      filterAllAvail: 'Tous (Stock & Précommande)',
      filterPreorderOnly: 'Sur réservation / précommande',
      filterBudget: 'Budget maximum',
      filterAllPrices: 'Tous les budgets',
      filterAutonomy: 'Autonomie minimale',
      filterAllRanges: 'Toutes autonomies',
      filterPower: 'Puissance moteur',
      filterAllPower: 'Toutes puissances',
      filterPower250: '250 W (Vélo VAE EN 15194)',
      filterPower4000: '4 kW à 6 kW (Quadricycle L6e)',
      filterMaxPriceLabel: 'Plafond tarifaire',
      filterHomologation: 'Homologation',
      filterAllHomologations: 'Toutes normes CE',
      ecoEligiblePrefix: 'Bonus écologique État jusqu’à',
    },
    pdp: {
      close: 'Fermer la fiche produit',
      sku: 'Réf.',
      verifiedReviews: 'avis vérifiés',
      financingPrefix: 'ou',
      financingSuffix: '/ mois en 3× sans frais',
      colorSelect: 'Couleur de carrosserie / cadre',
      batterySelect: 'Capacité de batterie / Configuration',
      quantity: 'Quantité',
      addToCart: 'Ajouter au panier',
      reserveToCart: 'Réserver (expédition sous 15 j.)',
      buyNow: 'Commander maintenant',
      deliveryLabel: 'Livraison depuis {city}',
      reservationDelivery: 'Disponible sur réservation (expédition sous 15 jours)',
      warrantyLabel: 'Garantie constructeur',
      homologationLabel: 'Homologation européenne CE',
      assemblyLabel: 'Préparation atelier',
      assemblyValue: 'Montage, serrage dynamométrique & test banc en France inclus',
      specsTitle: 'Fiche Technique Détaillée',
      reviewsTitle: 'Avis Clients Vérifiés',
      outOf5: 'sur 5',
      basedOn: 'Basé sur',
      verifiedPurchase: 'Achat vérifié',
      writeReviewTitle: 'Partager votre retour d’expérience',
      reviewName: 'Votre nom ou prénom',
      reviewCity: 'Ville',
      reviewRating: 'Note',
      reviewHeadline: 'Titre de votre avis',
      reviewBody: 'Commentaire sur la prise en main, l’autonomie ou la livraison',
      submitReview: 'Publier l’avis',
      reviewSuccess: 'Merci, votre avis a été ajouté à cette fiche produit.',
      buyBoxTitle: 'Boîte d’achat',
      vatTtcNote: 'TVA française 20 % incluse · Facture conforme',
      ecoBonusBadgeTitle: 'Bonus Écologique Étatique calculé',
      ecoBonusComputedNote: 'Aide directe estimée selon barème en vigueur',
      ecoNetEstimatedLabel: 'Coût net estimé après bonus',
      keySpecsTitle: 'Spécifications techniques clés',
      zoomEnable: 'Zoom ×2',
      zoomActive: 'Zoom actif',
      secureTransaction: 'Transaction sécurisée · Droit de rétractation 14 j.',
    },
    why: {
      sectionTitle: 'Pourquoi choisir {companyName}',
      sectionSubtitle:
        'Une ingénierie transparente, un ancrage industriel français à {city} et des engagements vérifiables à chaque kilomètre.',
      pillar1Title: 'Siège & Atelier technique à {city}',
      pillar1Desc:
        'Chaque vélo et quadricycle passe sur notre banc de diagnostic à {city} avant expédition : mise à jour firmware, contrôle batterie et réglage freinage.',
      pillar1Metric: '38 points de contrôle',
      pillar2Title: 'Garantie 2 ans & Pièces en stock',
      pillar2Desc:
        'Notre entrepôt français maintient moteurs, contrôleurs, batteries et composants de carrosserie pour une prise en charge rapide sans intermédiaire.',
      pillar2Metric: 'Expédition pièces 48h',
      pillar3Title: 'Livraison sécurisée prête à rouler',
      pillar3Desc:
        'Expédition assurée à domicile en France, Allemagne, Suisse et Royaume-Uni. Les quadricycles L6e sont livrés par transporteur spécialisé avec prise en main.',
      pillar3Metric: '98,4 % satisfaction livraison',
      pillar4Title: 'Conformité européenne & Aides à l’achat',
      pillar4Desc:
        'Certificat de conformité (CoC) européen fourni systématiquement pour l’immatriculation L6e et l’obtention des primes locales ou bonus écologiques.',
      pillar4Metric: '100 % certifié CE / L6e',
    },
    cart: {
      title: 'Votre panier',
      emptyTitle: 'Votre panier est vide',
      emptyDesc: 'Ajoutez un vélo électrique, un quadricycle léger ou un accessoire pour démarrer votre commande.',
      continueShopping: 'Parcourir le catalogue',
      remove: 'Retirer',
      reservationTag: 'Disponible sur réservation (expédition sous 15 jours)',
      subtotal: 'Sous-total TTC',
      shipping: 'Livraison assurée',
      shippingFree: 'Offerte',
      freeShippingNote: 'Livraison sécurisée offerte dès {freeShippingThreshold} d’achat en Europe.',
      vatIncluded: 'TVA française (20 %) incluse · Facture conforme bonus écologique',
      total: 'Total TTC',
      checkoutCta: 'Passer à la livraison',
      checkoutTitle: 'Coordonnées de livraison',
      fullName: 'Nom complet',
      email: 'Adresse e-mail',
      phone: 'Téléphone',
      address: 'Adresse postale',
      postalCode: 'Code postal',
      city: 'Ville',
      country: 'Pays de livraison',
      confirmOrder: 'Confirmer la commande',
      backToCart: 'Retour au panier',
      orderConfirmedTitle: 'Commande confirmée',
      orderConfirmedSub:
        'Votre dossier technique et votre bon de préparation atelier à {city} viennent d’être générés.',
      orderNumberLabel: 'Numéro de commande',
      orderDispatchNote:
        'Un conseiller technique {companyName} vous contactera sous 24h ouvrées pour valider le créneau de livraison.',
      ecoTitle: 'Estimateur Bonus Écologique (Aides État France)',
      ecoProfileLabel: 'Votre profil fiscal',
      ecoConversionToggle: 'Inclure Prime à la conversion (mise au rebut)',
      ecoEstimatedAid: 'Aide de l’État estimée',
      ecoNetPayable: 'Reste à charge net estimé',
      ecoDisclaimer: 'Facture conforme fournie pour dépôt du dossier.',
      crossSellTitle: 'Complétez votre équipement (Association intelligente)',
      crossSellAdd: 'Ajouter',
      crossSellAdded: 'Ajouté',
    },
    footer: {
      tagline:
        'Spécialiste français de la mobilité électrique légère : vélos à assistance électrique, quadricycles sans permis L6e et équipements certifiés.',
      hqLabel: 'Siège social & Atelier SAV',
      hqAddress: '{hqAddress}',
      phoneLabel: '{phone}',
      emailLabel: '{email}',
      colCatalog: 'Catalogue',
      colSupport: 'Garanties & Services',
      colCompany: '{companyName}',
      warrantyLink: 'Garantie constructeur 2 ans',
      deliveryLink: 'Livraison & Mise en route',
      l6eGuideLink: 'Réglementation Quadricycle L6e',
      sparePartsLink: 'Pièces détachées & SAV',
      aboutLink: 'Atelier de {city}',
      showroomLink: 'Prendre rendez-vous essai',
      legalLink: 'Mentions légales & CGV',
      privacyLink: 'Confidentialité & RGPD',
      paymentsNote: 'Paiement sécurisé 3D-Secure · Virement SEPA · Financement 3× sans frais',
      copyright: '© 2026 {companyName} {legalForm} — SIRET {siret} — {hqAddress}.',
    },
    infoModal: {
      close: 'Fermer',
      warrantyTitle: 'Garantie constructeur 2 ans {companyName}',
      warrantyBody:
        'Tous nos vélos électriques et quadricycles légers L6e bénéficient d’une garantie légale et commerciale de 24 mois pièces et main-d’œuvre, batterie incluse (capacité minimale garantie à 75 % sur 2 ans ou 600 cycles). En cas d’immobilisation, notre atelier de {city} assure un diagnostic sous 24h ouvrées et l’envoi des pièces sous 48h.',
      deliveryTitle: 'Livraison sécurisée & Préparation prête à rouler',
      deliveryBody:
        'Les vélos électriques sont expédiés pré-assemblés à 98 % dans un emballage renforcé avec livraison sur rendez-vous en 48 à 72h ouvrées. Les quadricycles légers L6e sont livrés directement à votre domicile par camion-plateau fermé sous 5 à 7 jours ouvrés (ou 15 jours pour les versions sur réservation), immatriculation provisoire et certificat de conformité CoC inclus.',
      l6eTitle: 'Réglementation Quadricycle Léger L6e (Sans permis B)',
      l6eBody:
        'Les quadricycles légers de catégorie L6e affichent une puissance maximale de 6 kW et une vitesse limitée à 45 km/h. En France, ils peuvent être conduits dès 14 ans avec le permis AM (BSR), et sans aucun permis pour toute personne née avant le 1er janvier 1988. En Allemagne et en Suisse, la conduite est autorisée dès 15/16 ans selon la catégorie AM.',
      legalTitle: 'Mentions légales & Transparence commerciale',
      legalBody:
        '{companyName} {legalForm} au capital de {capital} — Siège social : {hqAddress}. {rcs} — SIRET {siret} — TVA intracommunautaire {vatNumber}. Tous les prix affichés incluent la TVA applicable et le certificat européen de conformité.',
    },
  },
  de: {
    nav: {
      searchPlaceholder: 'E-Bike, Leichtkraftfahrzeug L6e, Akku oder Artikelnummer suchen...',
      allCategories: 'Alle Kategorien',
      ebikes: 'E-Bikes (Pedelec)',
      quadricycles: 'Leichtkraftfahrzeuge',
      scooters: 'E-Scooter',
      electricScooters: 'Elektroroller',
      evolutive: 'Mitwachsende Fahrzeuge',
      accessories: 'Zubehör & Ersatzteile',
      clearSearch: 'Löschen',
      cart: 'Warenkorb',
      languageLabel: 'Sprache',
      currencyLabel: 'Währung',
      resultsFound: 'Ergebnisse',
      viewProduct: 'Details ansehen',
      accountLabel: 'Kundenkonto',
      cartPreviewTitle: 'Warenkorb-Vorschau',
      cartPreviewEmpty: 'Ihr Warenkorb ist derzeit leer.',
      cartPreviewOpenCart: 'Warenkorb öffnen',
      cartPreviewCheckout: 'Zur Kasse',
      ttcLabel: 'inkl. MwSt.',
    },
    hero: {
      kicker: 'Hauptsitz & Technikzentrum · {city}, Frankreich',
      title: 'Stadt neu entdecken. Übernehmen Sie die Kontrolle über Ihre Mobilität.',
      subtitle:
        'Vom Kleinkindalter bis zum täglichen Arbeitsweg: Entdecken Sie unsere Auswahl an vernetzten E-Fahrzeugen, führerscheinfreien L6e-Mikroautos und mitwachsenden Fahrzeugen.',
      ctaPrimary: 'Katalog entdecken',
      ctaSecondary: 'L6e-Fahrzeuge ansehen',
      reassurance1Title: 'Endkontrolle in {city}',
      reassurance1Sub: '38-Punkte-Qualitätsprüfung vor Versand',
      reassurance2Title: '2 Jahre Garantie',
      reassurance2Sub: 'Teile, Akku & Werkstattservice',
      reassurance3Title: 'Versicherter Versand',
      reassurance3Sub: '48–72 Std. Bikes · 5–7 Tage L6e-Spedition',
      reassurance4Title: '30 Tage Rückgabe',
      reassurance4Sub: 'Geld-zurück-Garantie · 30 % Anzahlung möglich',
    },
    categories: {
      sectionTitle: 'Unsere 5 Universen für Smart Mobility',
      sectionSubtitle:
        'Wählen Sie eine Fahrzeugkategorie oder entdecken Sie unsere Elektroroller (50/125ccm) und mitwachsenden Systeme.',
      explore: 'Auswahl ansehen',
      itemsCount: 'Modelle verfügbar',
      bestsellersTitle: 'Bestseller',
      bestsellersDesc: 'Die am besten bewerteten und meistbestellten E-Bikes, E-Scooter und L6e-Fahrzeuge.',
      ebikesTitle: 'E-Bikes (Pedelec)',
      ebikesDesc: 'City-Bikes mit Riemenantrieb, All-Road-Trekkingräder und kompakte Cargo-Bikes bis 155 km Reichweite.',
      quadsTitle: 'Leichtkraftfahrzeuge (L6e)',
      quadsDesc: 'Zweisitzer, GT4-Coupés und Nutzfahrzeuge der Klasse L6e bis 45 km/h (Führerscheinklasse AM).',
      scootersTitle: 'E-Scooter',
      scootersDesc: 'Magnesium-Chassis und Vollfederung bis 70 km Reichweite (EN 17128 zertifiziert).',
      electricScootersTitle: 'Elektroroller (50/125ccm)',
      electricScootersDesc: 'Straßenzugelassene Elektroroller (L1e 45 km/h & L3e 125ccm) mit herausnehmbarem Akku bis 130 km Reichweite.',
      evolutiveTitle: 'Mitwachsende Systeme',
      evolutiveDesc: 'Werkzeuglose 4-in-1-, 5-in-1- und 6-in-1-Systeme für Kinder von 1 bis 10+ Jahren.',
      accTitle: 'Zubehör & Ersatzteile',
      accDesc: 'Hochleistungs-Akkupacks, 3,7-kW-Wallboxen, LED-Helme, U-Schlösser und Ersatzteile.',
      evolutiveSpotlightHeadline: 'Eine Investition. Jahre voller Entwicklung.',
      evolutiveSpotlightBody:
        'Werkzeuglos in Sekunden umwandelbar vom Schiebedreirad mit Elternstange zum Laufrad bis zum LED-Scooter. Geprüft nach EN 71.',
      evolutiveSpotlightCta: 'Mitwachsende Reihe entdecken',
      recommendedTitle: 'Empfohlene Modelle für Sie',
      recommendedSubtitle: 'Preise inkl. 20 % MwSt. · Versicherter Versand ab {city}',
      recommendedCta: 'Angebot ansehen',
    },
    catalog: {
      sectionTitle: 'Katalog & Technische Datenblätter',
      all: 'Alle anzeigen',
      ebikes: 'E-Bikes (Pedelec)',
      quadricycles: 'Leichtkraftfahrzeuge',
      scooters: 'E-Scooter',
      electricScooters: 'Elektroroller',
      evolutive: 'Mitwachsende Systeme',
      accessories: 'Zubehör & Ersatzteile',
      garageFilterTitle: 'Meine Virtuelle Garage · Zubehör-Kompatibilität',
      garageFilterAll: 'Alle Modelle',
      garageFilterClear: 'Gesamten Katalog zeigen',
      garageFilterBadge: 'Kompatibel mit:',
      sortLabel: 'Sortieren',
      sortFeatured: 'Empfohlene Auswahl',
      sortPriceAsc: 'Preis aufsteigend',
      sortPriceDesc: 'Preis absteigend',
      sortRating: 'Beste Kundenbewertungen',
      inStockOnly: 'Auf Lager - Schneller Versand',
      inStock: 'Auf Lager - Schneller Versand',
      lowStock: 'Auf Lager - Schneller Versand',
      reservationBadge: 'Auf Vorbestellung / Reservierung verfügbar',
      colorLabel: 'Farbe',
      batteryLabel: 'Akku / Variante',
      specRange: 'Reichweite',
      specSpeed: 'Höchstgeschw.',
      specPower: 'Motorleistung',
      specWeight: 'Gewicht',
      specCharging: 'Ladezeit',
      specCe: 'EU/CE-Zulassung',
      reviews: 'Bewertungen',
      warrantyShort: '2 Jahre Garantie',
      viewSpecs: 'Datenblatt',
      addToCart: 'In den Warenkorb',
      reserveToCart: 'Vorbestellen / Reservieren',
      added: 'Hinzugefügt',
      noResultsTitle: 'Keine passenden Fahrzeuge oder Zubehörteile gefunden.',
      noResultsDesc: 'Bitte verwenden Sie einen anderen Suchbegriff oder setzen Sie die Filter zurück.',
      resetFilters: 'Filter zurücksetzen',
      showingCount: 'Produkte angezeigt',
      filtersTitle: 'Katalogfilter',
      filterCategory: 'Kategorie',
      filterAvailability: 'Verfügbarkeit',
      filterAllAvail: 'Alle (Lager & Vorbestellung)',
      filterPreorderOnly: 'Auf Vorbestellung / Reservierung',
      filterBudget: 'Maximales Budget',
      filterAllPrices: 'Alle Preise',
      filterAutonomy: 'Mindestreichweite',
      filterAllRanges: 'Alle Reichweiten',
      filterPower: 'Motorleistung',
      filterAllPower: 'Alle Leistungen',
      filterPower250: '250 W (Pedelec EN 15194)',
      filterPower4000: '4 kW bis 6 kW (L6e-Fahrzeug)',
      filterMaxPriceLabel: 'Preislimit',
      filterHomologation: 'Zulassung',
      filterAllHomologations: 'Alle CE-Normen',
      ecoEligiblePrefix: 'Umweltbonus bis zu',
    },
    pdp: {
      close: 'Produktansicht schließen',
      sku: 'Art.-Nr.',
      verifiedReviews: 'verifizierte Bewertungen',
      financingPrefix: 'oder',
      financingSuffix: '/ Monat in 3 zinsfreien Raten',
      colorSelect: 'Farbe / Lackierung',
      batterySelect: 'Akkukapazität / Ausführung',
      quantity: 'Menge',
      addToCart: 'In den Warenkorb',
      reserveToCart: 'Reservieren (Versand in 15 Tagen)',
      buyNow: 'Jetzt bestellen',
      deliveryLabel: 'Versand ab Lager {city}',
      reservationDelivery: 'Auf Vorbestellung verfügbar (Versand in 15 Tagen)',
      warrantyLabel: 'Herstellergarantie',
      homologationLabel: 'Europäische CE-Zulassung',
      assemblyLabel: 'Werkstatt-Vorbereitung',
      assemblyValue: 'Vormontage, Drehmomentprüfung & Prüfstandstest in Frankreich inklusive',
      specsTitle: 'Detailliertes Technisches Datenblatt',
      reviewsTitle: 'Verifizierte Kundenbewertungen',
      outOf5: 'von 5',
      basedOn: 'Basierend auf',
      verifiedPurchase: 'Verifizierter Kauf',
      writeReviewTitle: 'Eigene Bewertung schreiben',
      reviewName: 'Ihr Name',
      reviewCity: 'Stadt',
      reviewRating: 'Bewertung',
      reviewHeadline: 'Titel Ihrer Bewertung',
      reviewBody: 'Berichten Sie über Fahrverhalten, Reichweite oder Lieferung',
      submitReview: 'Bewertung absenden',
      reviewSuccess: 'Vielen Dank, Ihre Bewertung wurde veröffentlicht.',
      buyBoxTitle: 'Kaufbox',
      vatTtcNote: 'Inkl. 20 % MwSt. · Förderfähige Rechnung',
      ecoBonusBadgeTitle: 'Staatlicher Umweltbonus berechnet',
      ecoBonusComputedNote: 'Geschätzte direkte Förderung gemäß aktueller Skala',
      ecoNetEstimatedLabel: 'Geschätzter Nettopreis nach Bonus',
      keySpecsTitle: 'Wichtigste technische Daten',
      zoomEnable: 'Zoom ×2',
      zoomActive: 'Zoom aktiv',
      secureTransaction: 'Sichere Zahlung · 14 Tage Widerrufsrecht',
    },
    why: {
      sectionTitle: 'Warum {companyName} wählen',
      sectionSubtitle:
        'Transparente Ingenieurskunst, französischer Hauptsitz in {city} und messbare Qualitätsstandards auf jedem Kilometer.',
      pillar1Title: 'Hauptsitz & Technikzentrum in {city}',
      pillar1Desc:
        'Jedes E-Bike und L6e-Fahrzeug durchläuft vor dem Versand unseren Prüfstand in {city} inklusive Firmware-Update, Akkutest und Bremsjustierung.',
      pillar1Metric: '38 Prüfpunkte',
      pillar2Title: '2 Jahre Garantie & Ersatzteillager',
      pillar2Desc:
        'Unser französisches Zentrallager hält Motoren, Steuergeräte, Akkus und Karosserieteile vorrätig – für schnelle Direkthilfe ohne lange Wartezeiten.',
      pillar2Metric: '48 Std. Teileversand',
      pillar3Title: 'Fahrbereite, versicherte Lieferung',
      pillar3Desc:
        'Sicherer Versand nach Frankreich, Deutschland, in die Schweiz und nach Großbritannien. L6e-Leichtfahrzeuge kommen per Spezialtransporter.',
      pillar3Metric: '98,4 % Lieferzufriedenheit',
      pillar4Title: 'EU-Konformität & Förderfähigkeit',
      pillar4Desc:
        'Jedes Fahrzeug wird mit vollständigem EU-CoC-Zertifikat für die einfache Zulassung und eventuelle regionale Umweltprämien geliefert.',
      pillar4Metric: '100 % CE / L6e zertifiziert',
    },
    cart: {
      title: 'Ihr Warenkorb',
      emptyTitle: 'Ihr Warenkorb ist leer',
      emptyDesc: 'Fügen Sie ein E-Bike, ein Leichtkraftfahrzeug oder Zubehör hinzu, um fortzufahren.',
      continueShopping: 'Zum Katalog',
      remove: 'Entfernen',
      reservationTag: 'Auf Vorbestellung verfügbar (Versand in 15 Tagen)',
      subtotal: 'Zwischensumme inkl. MwSt.',
      shipping: 'Versicherter Versand',
      shippingFree: 'Kostenlos',
      freeShippingNote: 'Kostenloser versicherter Versand ab {freeShippingThreshold} innerhalb Europas.',
      vatIncluded: 'Inkl. gesetzlicher MwSt. · Förderfähige Rechnung inklusive',
      total: 'Gesamtbetrag',
      checkoutCta: 'Zur Lieferung',
      checkoutTitle: 'Lieferadresse bestätigen',
      fullName: 'Vollständiger Name',
      email: 'E-Mail-Adresse',
      phone: 'Telefonnummer',
      address: 'Straße und Hausnummer',
      postalCode: 'Postleitzahl',
      city: 'Stadt',
      country: 'Zielland',
      confirmOrder: 'Bestellung verbindlich absenden',
      backToCart: 'Zurück zum Warenkorb',
      orderConfirmedTitle: 'Bestellung bestätigt',
      orderConfirmedSub:
        'Ihr Werkstattauftrag in {city} und die technischen Versandpapiere wurden erstellt.',
      orderNumberLabel: 'Bestellnummer',
      orderDispatchNote:
        'Ein Fachberater von {companyName} meldet sich innerhalb von 24 Stunden zur Terminabstimmung.',
      ecoTitle: 'Umweltbonus-Rechner (Staatliche Förderung)',
      ecoProfileLabel: 'Ihr Förderprofil',
      ecoConversionToggle: 'Abwrack- / Umstiegsprämie einbeziehen',
      ecoEstimatedAid: 'Geschätzte Förderung',
      ecoNetPayable: 'Geschätzter Netto-Eigenanteil',
      ecoDisclaimer: 'Förderfähige Rechnung inklusive.',
      crossSellTitle: 'Passendes Zubehör (Automatische Empfehlung)',
      crossSellAdd: 'Hinzufügen',
      crossSellAdded: 'Hinzugefügt',
    },
    footer: {
      tagline:
        'Französischer Spezialist für leichte Elektromobilität: E-Bikes, Leichtkraftfahrzeuge der Klasse L6e und geprüftes Zubehör.',
      hqLabel: 'Hauptsitz & Service-Werkstatt',
      hqAddress: '{hqAddress}',
      phoneLabel: '{phone}',
      emailLabel: '{email}',
      colCatalog: 'Katalog',
      colSupport: 'Garantie & Service',
      colCompany: '{companyName}',
      warrantyLink: '2 Jahre Herstellergarantie',
      deliveryLink: 'Lieferung & Übergabe',
      l6eGuideLink: 'L6e-Zulassung & Führerschein',
      sparePartsLink: 'Ersatzteile & Kundendienst',
      aboutLink: 'Technikzentrum {city}',
      showroomLink: 'Probefahrt vereinbaren',
      legalLink: 'Impressum & AGB',
      privacyLink: 'Datenschutz (DSGVO)',
      paymentsNote: 'Sichere Zahlung: 3D-Secure · SEPA-Überweisung · 3× zinsfrei',
      copyright: '© 2026 {companyName} {legalForm} — SIRET {siret} — {hqAddress}.',
    },
    infoModal: {
      close: 'Schließen',
      warrantyTitle: '2 Jahre Herstellergarantie {companyName}',
      warrantyBody:
        'Alle E-Bikes und L6e-Leichtkraftfahrzeuge beinhalten 24 Monate Garantie auf Teile, Arbeit und Akku (mindestens 75 % Restkapazität nach 2 Jahren oder 600 Ladezyklen). Unsere Fachwerkstatt in {city} prüft Garantiefälle innerhalb von 24 Stunden.',
      deliveryTitle: 'Versicherter Versand & fahrbereite Auslieferung',
      deliveryBody:
        'E-Bikes werden zu 98 % vormontiert in verstärkten Transportboxen innerhalb von 48–72 Stunden zugestellt. Leichtkraftfahrzeuge liefern wir per geschlossenem Spezialtransporter in 5–7 Werktagen (15 Tage bei Vorbestellung) inklusive EU-CoC-Papieren.',
      l6eTitle: 'Hinweise zu Leichtkraftfahrzeugen (Klasse L6e)',
      l6eBody:
        'L6e-Fahrzeuge leisten maximal 6 kW bei 45 km/h Höchstgeschwindigkeit. In Deutschland und der Schweiz können sie mit der Fahrerlaubnis AM (ab 15 bzw. 16 Jahren) gefahren werden; in Frankreich ab 14 Jahren mit AM-Schein.',
      legalTitle: 'Impressum & Unternehmensangaben',
      legalBody:
        '{companyName} {legalForm}, Stammkapital {capital} — Hauptsitz: {hqAddress}. {rcs} — SIRET {siret} — USt-IdNr. {vatNumber}.',
    },
  },
  en: {
    nav: {
      searchPlaceholder: 'Search electric bikes, licence-free cars L6e, batteries, reference...',
      allCategories: 'All Categories',
      ebikes: 'Electric Bikes',
      quadricycles: 'Licence-Free Cars',
      scooters: 'Electric Kick Scooters',
      electricScooters: 'Electric Mopeds',
      evolutive: 'Evolutive Ride-Ons',
      accessories: 'Accessories & Parts',
      clearSearch: 'Clear',
      cart: 'Cart',
      languageLabel: 'Language',
      currencyLabel: 'Currency',
      resultsFound: 'results',
      viewProduct: 'View specs',
      accountLabel: 'Account',
      cartPreviewTitle: 'Cart Preview',
      cartPreviewEmpty: 'Your shopping cart is currently empty.',
      cartPreviewOpenCart: 'Open Cart',
      cartPreviewCheckout: 'Checkout',
      ttcLabel: 'incl. VAT',
    },
    hero: {
      kicker: 'Headquarters & Technical Center · {city}, France',
      title: 'Rediscover the city. Take full control of your daily mobility.',
      subtitle:
        'From early childhood to daily commuting, explore the widest selection of connected electric vehicles, licence-free L6e microcars, and high-performance evolutive gear.',
      ctaPrimary: 'Browse catalog',
      ctaSecondary: 'Licence-free L6e cars',
      reassurance1Title: 'Prepared in {city}',
      reassurance1Sub: '38-point workshop check prior to dispatch',
      reassurance2Title: '2-Year Warranty',
      reassurance2Sub: 'Parts, battery & French workshop support',
      reassurance3Title: 'Insured Delivery',
      reassurance3Sub: '48–72h bikes · 5–7 days L6e carrier',
      reassurance4Title: '30-Day Trial',
      reassurance4Sub: 'Money-back guarantee · 30% deposit option',
    },
    categories: {
      sectionTitle: 'Explore our 5 Smart Mobility Universes',
      sectionSubtitle:
        'Select a vehicle category or discover our road-legal 50cc/125cc electric mopeds, evolutive gear and certified accessories.',
      explore: 'Browse selection',
      itemsCount: 'models available',
      bestsellersTitle: 'Best Sellers',
      bestsellersDesc: 'Top-rated electric bikes, scooters, and L6e microcars preferred across Europe.',
      ebikesTitle: 'Electric Bikes (E-Bike)',
      ebikesDesc: 'Belt-drive urban commuters, all-road trekking bikes, and folding cargo bikes up to 155 km range.',
      quadsTitle: 'Licence-Free Electric Cars',
      quadsDesc: 'Enclosed 2-seat, GT4 touring, and utility L6e electric microcars (45 km/h, AM category).',
      scootersTitle: 'Electric Kick Scooters',
      scootersDesc: 'Magnesium alloy frames and dual hydraulic suspension up to 70 km range (EN 17128 certified).',
      electricScootersTitle: 'Electric Mopeds',
      electricScootersDesc: 'Road-legal 50cc (L1e) and 125cc (L3e) equivalent electric scooters with removable battery up to 130 km range.',
      evolutiveTitle: 'Evolutive Ride-On Gear',
      evolutiveDesc: 'Tool-free 4-in-1, 5-in-1, and 6-in-1 systems growing from ages 1 to 10+.',
      accTitle: 'Accessories & Parts',
      accDesc: 'High-density lithium batteries, 3.7 kW home wallboxes, LED helmets, U-locks, and spare parts.',
      evolutiveSpotlightHeadline: 'One investment. Years of evolution.',
      evolutiveSpotlightBody:
        'Tool-free transformation in seconds from parent-steered trike to balance bike and LED 2-wheel scooter. Certified EN 71 safety with modular replacement parts.',
      evolutiveSpotlightCta: 'Explore evolutive gear',
      recommendedTitle: 'Recommended for you',
      recommendedSubtitle: 'VAT-included pricing (20% French VAT) · Tracked shipping from {city}',
      recommendedCta: 'View deal',
    },
    catalog: {
      sectionTitle: 'Catalog & Technical Specifications',
      all: 'Show All',
      ebikes: 'Electric Bikes',
      quadricycles: 'Licence-Free Cars',
      scooters: 'Electric Kick Scooters',
      electricScooters: 'Electric Mopeds',
      evolutive: 'Evolutive Ride-Ons',
      accessories: 'Accessories & Parts',
      garageFilterTitle: 'My Virtual Garage · Accessory Compatibility',
      garageFilterAll: 'All models',
      garageFilterClear: 'Show full catalog',
      garageFilterBadge: 'Compatible with:',
      sortLabel: 'Sort by',
      sortFeatured: 'Featured selection',
      sortPriceAsc: 'Price: Low to High',
      sortPriceDesc: 'Price: High to Low',
      sortRating: 'Top customer ratings',
      inStockOnly: 'In stock - Fast shipping',
      inStock: 'In stock - Fast shipping',
      lowStock: 'In stock - Fast shipping',
      reservationBadge: 'Available on reservation / pre-order',
      colorLabel: 'Color',
      batteryLabel: 'Battery / Version',
      specRange: 'Range',
      specSpeed: 'Max speed',
      specPower: 'Motor power',
      specWeight: 'Weight',
      specCharging: 'Charge time',
      specCe: 'EU CE approval',
      reviews: 'reviews',
      warrantyShort: '2-year warranty',
      viewSpecs: 'Full specs',
      addToCart: 'Add to cart',
      reserveToCart: 'Reserve / Pre-order',
      added: 'Added',
      noResultsTitle: 'No vehicles or accessories match your search.',
      noResultsDesc: 'Try a different keyword or reset the active category filters.',
      resetFilters: 'Reset filters',
      showingCount: 'products shown',
      filtersTitle: 'Catalog Filters',
      filterCategory: 'Category',
      filterAvailability: 'Availability',
      filterAllAvail: 'All (In stock & Pre-order)',
      filterPreorderOnly: 'Reservation / Pre-order',
      filterBudget: 'Max Budget',
      filterAllPrices: 'All budgets',
      filterAutonomy: 'Minimum Range',
      filterAllRanges: 'Any range',
      filterPower: 'Motor Power',
      filterAllPower: 'All power ratings',
      filterPower250: '250 W (E-Bike EN 15194)',
      filterPower4000: '4 kW to 6 kW (L6e Quadricycle)',
      filterMaxPriceLabel: 'Price ceiling',
      filterHomologation: 'Homologation',
      filterAllHomologations: 'All CE standards',
      ecoEligiblePrefix: 'State eco-bonus up to',
    },
    pdp: {
      close: 'Close product sheet',
      sku: 'Ref.',
      verifiedReviews: 'verified reviews',
      financingPrefix: 'or',
      financingSuffix: '/ mo in 3 interest-free installments',
      colorSelect: 'Color finish',
      batterySelect: 'Battery capacity / Configuration',
      quantity: 'Quantity',
      addToCart: 'Add to cart',
      reserveToCart: 'Reserve (ships within 15 days)',
      buyNow: 'Buy now',
      deliveryLabel: 'Dispatch from {city}',
      reservationDelivery: 'Available on reservation (ships within 15 days)',
      warrantyLabel: 'Manufacturer warranty',
      homologationLabel: 'European CE Homologation',
      assemblyLabel: 'Workshop prep',
      assemblyValue: 'Pre-assembly, torque check & dynamometer test in France included',
      specsTitle: 'Detailed Technical Datasheet',
      reviewsTitle: 'Verified Customer Reviews',
      outOf5: 'out of 5',
      basedOn: 'Based on',
      verifiedPurchase: 'Verified purchase',
      writeReviewTitle: 'Write a customer review',
      reviewName: 'Your name',
      reviewCity: 'City',
      reviewRating: 'Rating',
      reviewHeadline: 'Review headline',
      reviewBody: 'Share details on handling, battery range, or delivery experience',
      submitReview: 'Submit review',
      reviewSuccess: 'Thank you, your review has been added to this product sheet.',
      buyBoxTitle: 'Buy Box',
      vatTtcNote: '20% French VAT included · Compliant invoice',
      ecoBonusBadgeTitle: 'Calculated State Eco-Bonus',
      ecoBonusComputedNote: 'Estimated direct subsidy under current French rules',
      ecoNetEstimatedLabel: 'Estimated net cost after bonus',
      keySpecsTitle: 'Key technical specifications',
      zoomEnable: 'Zoom ×2',
      zoomActive: 'Zoom active',
      secureTransaction: 'Secure checkout · 14-day statutory withdrawal',
    },
    why: {
      sectionTitle: 'Why choose {companyName}',
      sectionSubtitle:
        'Transparent engineering, a French assembly & service center in {city}, and measurable quality guarantees.',
      pillar1Title: 'French HQ & Diagnostics Center in {city}',
      pillar1Desc:
        'Every e-bike and quadricycle passes our {city} diagnostic bench prior to shipment: firmware verification, battery load testing, and brake calibration.',
      pillar1Metric: '38-point inspection',
      pillar2Title: '2-Year Warranty & In-House Parts',
      pillar2Desc:
        'Our French warehouse stocks motors, controllers, batteries, and body panels for rapid direct warranty support with zero middlemen.',
      pillar2Metric: '48h parts dispatch',
      pillar3Title: 'Ready-to-Ride Insured Delivery',
      pillar3Desc:
        'Tracked insured delivery across France, Germany, Switzerland, and the UK. Light quadricycles arrive via enclosed carrier with driver handover.',
      pillar3Metric: '98.4% delivery rating',
      pillar4Title: 'EU Homologation & Subsidy Ready',
      pillar4Desc:
        'Supplied with an official European Certificate of Conformity (CoC) for straightforward L6e registration and regional green mobility grants.',
      pillar4Metric: '100% CE / L6e certified',
    },
    cart: {
      title: 'Your Shopping Cart',
      emptyTitle: 'Your cart is empty',
      emptyDesc: 'Add an electric bike, light quadricycle, or certified accessory to begin your order.',
      continueShopping: 'Browse catalog',
      remove: 'Remove',
      reservationTag: 'Available on reservation (ships within 15 days)',
      subtotal: 'Subtotal (incl. VAT)',
      shipping: 'Insured delivery',
      shippingFree: 'Free',
      freeShippingNote: 'Complimentary insured European shipping on orders over {freeShippingThreshold}.',
      vatIncluded: 'VAT included · Official invoice compatible with mobility grants',
      total: 'Total',
      checkoutCta: 'Proceed to delivery',
      checkoutTitle: 'Delivery Information',
      fullName: 'Full name',
      email: 'Email address',
      phone: 'Phone number',
      address: 'Street address',
      postalCode: 'Postal code',
      city: 'City',
      country: 'Delivery country',
      confirmOrder: 'Confirm order',
      backToCart: 'Back to cart',
      orderConfirmedTitle: 'Order Confirmed',
      orderConfirmedSub:
        'Your order file and {city} workshop preparation ticket have been generated.',
      orderNumberLabel: 'Order Reference',
      orderDispatchNote:
        'A {companyName} technical advisor will reach out within 1 business day to schedule your delivery window.',
      ecoTitle: 'State Eco-Bonus Estimator',
      ecoProfileLabel: 'Eligibility bracket',
      ecoConversionToggle: 'Include vehicle trade-in scrappage grant',
      ecoEstimatedAid: 'Estimated state subsidy',
      ecoNetPayable: 'Estimated net cost after grant',
      ecoDisclaimer: 'Subsidy-compliant EU invoice provided automatically.',
      crossSellTitle: 'Recommended Equipment (Smart Pairing)',
      crossSellAdd: 'Add',
      crossSellAdded: 'Added',
    },
    footer: {
      tagline:
        'French specialist in light electric mobility: certified electric bicycles, L6e light motor quadricycles, and precision accessories.',
      hqLabel: 'Headquarters & Service Workshop',
      hqAddress: '{hqAddress}',
      phoneLabel: '{phone}',
      emailLabel: '{email}',
      colCatalog: 'Catalog',
      colSupport: 'Warranty & Support',
      colCompany: '{companyName}',
      warrantyLink: '2-Year Manufacturer Warranty',
      deliveryLink: 'Delivery & Handover',
      l6eGuideLink: 'L6e Quadricycle Regulations',
      sparePartsLink: 'Spare Parts & Service',
      aboutLink: '{city} Technical Center',
      showroomLink: 'Book a Test Ride',
      legalLink: 'Legal Notice & Terms',
      privacyLink: 'Privacy & GDPR',
      paymentsNote: 'Secure 3D-Secure · SEPA Bank Transfer · 3× 0% Financing',
      copyright: '© 2026 {companyName} {legalForm} — SIRET {siret} — {hqAddress}.',
    },
    infoModal: {
      close: 'Close',
      warrantyTitle: '{companyName} 2-Year Manufacturer Warranty',
      warrantyBody:
        'All electric bicycles and L6e light quadricycles include a comprehensive 24-month parts and labor warranty, including the battery pack (guaranteed ≥75% capacity over 2 years or 600 cycles). Our {city} technical workshop handles diagnostics within 24 business hours.',
      deliveryTitle: 'Insured European Delivery & Setup',
      deliveryBody:
        'Electric bicycles arrive 98% pre-assembled in reinforced crates within 48–72 business hours. L6e light quadricycles are delivered by enclosed flatbed carrier in 5–7 business days (or 15 days for reservation items) with European CoC documentation.',
      l6eTitle: 'L6e Light Quadricycle Regulation Overview',
      l6eBody:
        'Category L6e light quadricycles feature up to 6 kW continuous motor power and a regulated 45 km/h top speed. In France they can be driven from age 14 with an AM permit (or licence-free for drivers born before 1988); in Germany and Switzerland from age 15/16 under AM rules.',
      legalTitle: 'Corporate & Legal Information',
      legalBody:
        '{companyName} {legalForm}, share capital {capital} — Headquarters: {hqAddress}. {rcs} — SIRET {siret} — EU VAT {vatNumber}.',
    },
  },
};
