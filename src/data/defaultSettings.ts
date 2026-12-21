import type { StoreSettings } from '../types/store.ts';
import { createDefaultHomeLayoutSettings } from '../utils/homeLayout.ts';

// Remplacez cette constante par votre URL Cloudinary directe si vous souhaitez changer le logo par défaut hors Supabase
export const DEFAULT_BRAND_LOGO_URL = '/uploads/brand-logo-freiheitssport.jpg';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  legal: {
    companyName: 'FREIHEITSSPORT / LIBERTY SPORT',
    legalForm: 'SAS',
    capital: '200000€ EUR',
    siret: '43012950200018',
    rcs: 'RCS de Colmar 430129502',
    vatNumber: 'FR40430129502',
    hqAddress: "10 RUE DE L'INDUSTRIE, Z.I. NORD, 67600 SELESTAT",
    email: 'contact@libertysport-veloce.com',
    phone: '+33 (0)7 58 68 59 63',
    whatsappNumber: '+330758685963',
    socialLinks: {
      facebook: 'https://facebook.com',
      instagram: 'https://instagram.com',
      linkedin: 'https://linkedin.com',
      youtube: 'https://youtube.com',
    },
    adminEmails: [],
    legalTexts: {
      mentions:
        "Le site FREIHEITSSPORT / LIBERTY SPORT est édité par la société FREIHEITSSPORT / LIBERTY SPORT SAS (capital 200 000 € EUR), immatriculée au RCS de Colmar 430129502 (SIRET 43012950200018 · TVA FR40430129502), siège social : 10 RUE DE L'INDUSTRIE, Z.I. NORD, 67600 SELESTAT. Directrice de publication : Virginie MUNCH. Hébergeur : Vercel Inc., 340 S Lemon Ave #4133, Walnut, CA 91789, USA (siège : San Francisco, CA) — Tél. : +1 (559) 288-7060 (https://vercel.com/contact) — connexion sécurisée HTTPS. Médiateur de la consommation (art. L.612-1 du Code de la consommation) : CM2C (Centre de la Médiation de la Consommation de Conciliateurs de Justice), 49 Rue de Ponthieu, 75008 Paris — Tél. : 01 89 47 00 14 (lun–ven 10h–12h) — E-mail : cm2c@cm2c.net — Site : https://www.cm2c.net (plateforme européenne de Règlement en Ligne des Litiges : https://ec.europa.eu/consumers/odr).",
      cgv:
        'Les présentes Conditions Générales de Vente (CGV) régissent les ventes conclues auprès de FREIHEITSSPORT / LIBERTY SPORT pour la France, l’Union européenne (TVA France 20 %, TVA Allemagne 19 %) et l’international hors UE (TVA 0 % hors droits de douane locaux). Le client peut choisir entre le paiement intégral (100 %) et la réservation par acompte (30 % en ligne, solde de 70 % à la livraison). Droit de rétractation légal : 14 jours calendaires à compter de la réception (art. L.221-18 C. conso & Directive 2011/83/UE), étendu commercialement à 30 jours pour essai, avec remboursement intégral (acompte et livraison standard inclus) sous 14 jours maximum via le moyen de paiement initial. Garanties légales : garantie légale de conformité de 2 ans (art. L.217-3 et s. C. conso) et garantie des vices cachés de 2 ans à compter de la découverte du défaut (art. 1641 et s. Code civil), complétées par la garantie commerciale constructeur de 2 ans et le certificat européen CoC.',
      returns:
        'Conformément à l’article L.221-18 du Code de la consommation et à la directive 2011/83/UE, tout client consommateur dispose d’un délai légal de rétractation de 14 jours calendaires sans justification à compter de la réception du dernier bien commandé (étendu commercialement à 30 jours pour essai). Modalités de remboursement : dès réception du bien retourné ou preuve d’expédition, FREIHEITSSPORT / LIBERTY SPORT rembourse l’intégralité des sommes versées (y compris l’acompte de 30 % et les frais de livraison standard initiaux) sous 14 jours maximum par recrédit sur le moyen de paiement utilisé lors de la commande.',
      privacy:
        'FREIHEITSSPORT / LIBERTY SPORT traite vos données personnelles conformément au Règlement (UE) 2016/679 (RGPD) et à la loi Informatique et Libertés. Finalités : exécution des commandes, facturation légale (conservation 10 ans), immatriculation CoC L6e et SAV. Traceurs & Cookies : les outils de mesure d’audience et publicitaires sont strictement bloqués par défaut tant que vous n’avez pas donné votre consentement explicite dans la bannière de préférences cookies. Vos droits d’accès, rectification, effacement, portabilité et opposition s’exercent à tout moment auprès de notre responsable protection des données : contact@libertysport-veloce.com (courrier : 10 RUE DE L’INDUSTRIE, Z.I. NORD, 67600 SELESTAT).',
    },
  },
  branding: {
    logoUrl: DEFAULT_BRAND_LOGO_URL,
    logoAlt: 'FREIHEITSSPORT / LIBERTY SPORT',
    logoHeightPx: 40,
    logoPosition: 'left',
    logoTransparentBg: false,
    headingFont: 'Archivo',
    bodyFont: 'Plus Jakarta Sans',
    themePreset: 'custom',
    primaryColor: '#003314',
    accentColor: '#C2410C',
    highlightColor: '#EA580C',
    surfaceColor: '#FAFAF9',
    heroMedia: {
      mode: 'carousel',
      autoplaySeconds: 5,
      videoUrl: '',
      videoPosterUrl: '/src/assets/images/hero_coval_mobility_1795076865885.jpg',
      slides: [
        {
          id: 'slide-showroom',
          url: '/src/assets/images/hero_coval_mobility_1795076865885.jpg',
          caption: 'Showroom & Atelier · Sélestat (67)',
        },
        {
          id: 'slide-quad',
          url: '/src/assets/images/quad_touring_gt4_1795079604401.jpg',
          caption: 'Quadricycles légers L6e sans permis',
        },
        {
          id: 'slide-ebike',
          url: '/src/assets/images/bike_urban_pro_1795076866358.jpg',
          caption: 'Vélos électriques certifiés EN 15194',
        },
      ],
    },
  },
  invoiceTemplate: {
    showLogo: true,
    borderColor: '#003314',
    accentColor: '#C2410C',
    backgroundImageUrl: '',
    watermarkText: 'FACTURE',
    watermarkOpacity: 0.08,
  },
  tracking: {
    gaMeasurementId: '',
    fbPixelId: '',
  },
  payments: {
    depositPercent: 30,
    demoEnabled: true,
    stripe: {
      enabled: true,
      mode: 'test',
      publishableKey: '',
      secretKey: '',
    },
    mollie: {
      enabled: true,
      mode: 'test',
      apiKey: '',
    },
    paypal: {
      enabled: true,
      mode: 'sandbox',
      clientId: '',
      clientSecret: '',
    },
  },
  logistics: {
    pickupAddress:
      "10 RUE DE L'INDUSTRIE, Z.I. NORD, 67600 SELESTAT (Lun–Sam 9h–19h)",
    vatRateEu: 20,
    vatRateNonEu: 0,
    freeShippingThresholdEur: 3000,
    bulkySurchargeEur: 0,
    courierRates: {
      metroLyon: 19,
      rhone: 35,
      rhoneAlpes: 55,
    },
    weightTiers: {
      FR: { under30: 15, between30And60: 49, over60: 189 },
      DE: { under30: 25, between30And60: 79, over60: 260 },
      EU: { under30: 29, between30And60: 89, over60: 290 },
      WORLD: { under30: 49, between30And60: 149, over60: 590 },
    },
  },
  suppliers: [
    {
      id: 'sup-lyon-vae',
      name: 'Atelier Assemblage Sélestat',
      email: 'contact@libertysport-veloce.com',
      phone: '+33 (0)7 58 68 59 63',
      city: 'Sélestat (67)',
      specialty: 'Vélos électriques & Cargo',
      leadTimeDays: 2,
      active: true,
    },
    {
      id: 'sup-rhone-l6e',
      name: 'Mobilité L6e Alsace-Grand Est',
      email: 'contact@libertysport-veloce.com',
      phone: '+33 (0)7 58 68 59 63',
      city: 'Sélestat / Colmar (67/68)',
      specialty: 'Quadricycles légers sans permis L6e',
      leadTimeDays: 5,
      active: true,
    },
    {
      id: 'sup-powercell-eu',
      name: 'IONITY GmbH (Partenaire Recharge Europe)',
      email: 'info@ionity.eu',
      phone: '',
      city: 'WERK13, Bahnbogen 21, 81671 Munich (DE)',
      specialty: 'Infrastructure de recharge haute puissance Europe',
      leadTimeDays: 2,
      active: true,
    },
  ],
  emailjs: {
    enabled: true,
    zohoReplyToEmail: '',
  },
  homeLayout: createDefaultHomeLayoutSettings(),
};

export function sanitizePublicSettings(settings: StoreSettings): StoreSettings {
  return {
    ...settings,
    legal: {
      ...settings.legal,
      adminEmails: [],
    },
    payments: {
      ...settings.payments,
      stripe: {
        ...settings.payments.stripe,
        secretKey: '',
      },
      mollie: {
        ...settings.payments.mollie,
        apiKey: '',
      },
      paypal: {
        ...settings.payments.paypal,
        clientSecret: '',
      },
    },
  };
}
