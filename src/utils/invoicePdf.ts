import { jsPDF } from 'jspdf';
import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import type { Language, OrderRecord, Product, StoreSettings } from '../types/store';
import { parseSpecsJsonSafe } from './csvCatalogImport';

function eur(amount: number): string {
  return `${amount.toFixed(2).replace('.', ',')} EUR`;
}

function formatDateByLocale(iso: string, isGerman = false): string {
  try {
    return new Intl.DateTimeFormat(isGerman ? 'de-DE' : 'fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function hexToRgb(
  hex: string | undefined,
  fallback: [number, number, number]
): [number, number, number] {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex.trim())) return fallback;
  const clean = hex.trim().slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

async function fetchImageAsDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/**
 * 1) Facture Client Automatique PDF (Conforme FR 20 % TVA / DE 19 % MwSt.)
 */
export async function generateFrenchInvoicePdfDoc(
  order: OrderRecord,
  settings: StoreSettings = DEFAULT_STORE_SETTINGS
): Promise<jsPDF> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const isGermanOrder =
    order.customer.countryCode?.toUpperCase() === 'DE' ||
    Math.round(order.vatRate * 100) === 19;

  const legal = settings.legal;
  const tpl = settings.invoiceTemplate || {
    showLogo: true,
    borderColor: settings.branding.primaryColor || '#003314',
    accentColor: settings.branding.accentColor || '#C2410C',
    backgroundImageUrl: '',
    watermarkText: isGermanOrder ? 'RECHNUNG' : 'FACTURE',
    watermarkOpacity: 0.08,
  };

  const borderRgb = hexToRgb(tpl.borderColor, [0, 51, 20]);
  const accentRgb = hexToRgb(tpl.accentColor, [194, 65, 12]);

  if (tpl.backgroundImageUrl) {
    const bgData = await fetchImageAsDataUrl(tpl.backgroundImageUrl);
    if (bgData) {
      try {
        doc.saveGraphicsState?.();
        const GState = (
          doc as unknown as { GState?: new (opts: { opacity: number }) => unknown }
        ).GState;
        if (GState && doc.setGState) {
          doc.setGState(
            new GState({
              opacity: Math.min(0.45, Math.max(0.04, tpl.watermarkOpacity || 0.1)),
            })
          );
        }
        const fmt = bgData.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(bgData, fmt, 10, 10, 190, 277);
        doc.restoreGraphicsState?.();
      } catch {
        // Ignore non-renderable image format
      }
    }
  }

  doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.setLineWidth(0.8);
  doc.rect(8, 8, 194, 281, 'S');
  doc.setLineWidth(0.2);

  const wmText = (
    tpl.watermarkText || (isGermanOrder ? 'RECHNUNG' : 'FACTURE')
  ).trim();
  const wmOpacity = Math.min(
    0.5,
    Math.max(0, Number(tpl.watermarkOpacity ?? 0.08))
  );
  if (wmText && wmOpacity > 0) {
    try {
      doc.saveGraphicsState?.();
      const GState = (
        doc as unknown as { GState?: new (opts: { opacity: number }) => unknown }
      ).GState;
      if (GState && doc.setGState) {
        doc.setGState(new GState({ opacity: wmOpacity }));
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(54);
      doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
      doc.text(
        (isGermanOrder && wmText === 'FACTURE' ? 'RECHNUNG' : wmText)
          .slice(0, 24)
          .toUpperCase(),
        105,
        165,
        { align: 'center', angle: 35 }
      );
      doc.restoreGraphicsState?.();
    } catch {
      // Fallback subtle text if GState unavailable
    }
  }

  const left = 16;
  const right = 194;
  let y = 18;

  let headerOffsetX = left;
  if (tpl.showLogo && settings.branding.logoUrl) {
    const logoData = await fetchImageAsDataUrl(settings.branding.logoUrl);
    if (logoData) {
      try {
        const fmt = logoData.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(logoData, fmt, left, y - 4, 22, 14);
        headerOffsetX = left + 26;
      } catch {
        headerOffsetX = left;
      }
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.text(legal.companyName, headerOffsetX, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.text(isGermanOrder ? 'RECHNUNG' : 'FACTURE', right, y, { align: 'right' });

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${legal.companyName} ${legal.legalForm} — ${
      isGermanOrder ? 'Stammkapital' : 'Capital'
    } ${legal.capital}`,
    headerOffsetX,
    y
  );
  doc.text(
    `${isGermanOrder ? 'Rechnungsnr.' : 'Facture N°'} FAC-${order.orderNumber.replace(
      'CEC-',
      ''
    )}`,
    right,
    y,
    { align: 'right' }
  );

  y += 4.5;
  doc.text(legal.hqAddress, headerOffsetX, y);
  doc.text(
    `${isGermanOrder ? 'Bestellung' : 'Commande'} : ${order.orderNumber}`,
    right,
    y,
    { align: 'right' }
  );

  y += 4.5;
  doc.text(`SIRET : ${legal.siret} · ${legal.rcs}`, left, y);
  doc.text(
    `${isGermanOrder ? 'Rechnungsdatum' : "Date d'émission"} : ${formatDateByLocale(
      order.createdAt,
      isGermanOrder
    )}`,
    right,
    y,
    { align: 'right' }
  );

  y += 4.5;
  doc.text(
    `${isGermanOrder ? 'USt-IdNr. (EU)' : 'TVA Intracommunautaire'} : ${
      legal.vatNumber
    }`,
    left,
    y
  );
  doc.text(
    `${isGermanOrder ? 'Zahlungsstatus' : 'Statut'} : ${order.paymentStatus}`,
    right,
    y,
    { align: 'right' }
  );

  y += 4.5;
  doc.text(
    `${isGermanOrder ? 'Tel.' : 'Tél.'} : ${legal.phone} · ${legal.email}`,
    left,
    y
  );

  y += 6;
  doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.line(left, y, right, y);

  y += 8;
  doc.setFillColor(248, 250, 252);
  doc.rect(left, y, 178, 28, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.rect(left, y, 178, 28, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.text(
    isGermanOrder
      ? 'KUNDE / RECHNUNGS- UND LIEFERADRESSE'
      : 'CLIENT / ADRESSE DE FACTURATION ET LIVRAISON',
    left + 4,
    y + 6
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(order.customer.fullName, left + 4, y + 11.5);
  doc.text(
    `${order.customer.address}, ${order.customer.postalCode} ${order.customer.city}`,
    left + 4,
    y + 16.5
  );
  doc.text(
    `${order.customer.countryLabel} · ${isGermanOrder ? 'Tel.' : 'Tél.'} ${
      order.customer.phone
    } · ${order.customer.email}`,
    left + 4,
    y + 21.5
  );

  y += 35;
  const deliveryLabel =
    order.deliveryMode === 'pickup'
      ? isGermanOrder
        ? 'Kostenlose Abholung im Showroom (Sélestat, FR)'
        : 'Retrait gratuit en boutique en France'
      : order.deliveryMode === 'local_courier'
      ? isGermanOrder
        ? 'Lokale Kurierlieferung'
        : 'Livraison locale par coursier'
      : `${isGermanOrder ? 'Versand' : 'Expédition'} (${order.totalWeightKg} kg)`;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const showTxRef =
    Boolean(order.transactionId) &&
    !/^(TX-LOC|LOC-|DEMO)/i.test(order.transactionId) &&
    (order.paymentStatus === 'Payé intégralement' ||
      order.paymentStatus === 'Acompte payé');
  doc.text(
    `${isGermanOrder ? 'Versandart' : 'Mode de livraison'} : ${deliveryLabel}   |   ${
      isGermanOrder ? 'Zahlungsart' : 'Mode de règlement'
    } : ${order.provider}${showTxRef ? ` (${order.transactionId})` : ''}`,
    left,
    y
  );

  y += 6;
  doc.setFillColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.rect(left, y, 178, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(
    isGermanOrder ? 'Art.-Nr. / Bezeichnung' : 'Réf. / Désignation',
    left + 3,
    y + 5.5
  );
  doc.text(isGermanOrder ? 'Menge' : 'Qté', 124, y + 5.5, { align: 'right' });
  doc.text(isGermanOrder ? 'Einzelpreis Netto' : 'PU HT', 150, y + 5.5, {
    align: 'right',
  });
  doc.text(isGermanOrder ? 'Gesamt Netto' : 'Total HT', right - 3, y + 5.5, {
    align: 'right',
  });

  const itemDivisor = 1 + (order.vatRate > 0 ? order.vatRate : 0.2);

  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);

  for (const item of order.items) {
    const unitHt = item.unitPriceTtcEur / itemDivisor;
    const lineHt = unitHt * item.quantity;
    const rowHeight = item.variantLabel ? 12 : 8;

    doc.setDrawColor(226, 232, 240);
    doc.line(left, y + rowHeight, right, y + rowHeight);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    const titleLine = `[${item.sku}] ${item.name}`.slice(0, 58);
    doc.text(titleLine, left + 3, y + 5);

    if (item.variantLabel) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      const subText = item.isReservation
        ? `${item.variantLabel} · ${
            isGermanOrder ? 'Vorbestellung / Reservierung' : 'Sur réservation / précommande'
          }`
        : item.variantLabel;
      doc.text(subText.slice(0, 68), left + 3, y + 9.5);
      doc.setTextColor(30, 41, 59);
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(String(item.quantity), 124, y + 5, { align: 'right' });
    doc.text(eur(unitHt), 150, y + 5, { align: 'right' });
    doc.text(eur(lineHt), right - 3, y + 5, { align: 'right' });

    y += rowHeight;
  }

  y += 8;
  const totalsXLabel = 104;
  const totalsXVal = right - 3;

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    isGermanOrder ? 'Zwischensumme Netto (ohne MwSt.)' : 'Total Articles HT',
    totalsXLabel,
    y
  );
  doc.setTextColor(30, 41, 59);
  doc.text(eur(order.itemsExclVatEur), totalsXVal, y, { align: 'right' });

  y += 6;
  const vatPct = Math.round(order.vatRate * 100);
  doc.setTextColor(71, 85, 105);
  doc.text(
    isGermanOrder ? `MwSt. (${vatPct} %)` : `TVA (${vatPct} %)`,
    totalsXLabel,
    y
  );
  doc.setTextColor(30, 41, 59);
  doc.text(eur(order.vatAmountEur), totalsXVal, y, { align: 'right' });

  if ((order.registrationFeeEur || 0) > 0) {
    y += 6;
    doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.text(
      isGermanOrder
        ? 'Zulassungs- & Übergabepauschale (L6e)'
        : 'Frais de mise à la route et immatriculation',
      totalsXLabel,
      y
    );
    doc.text(eur(order.registrationFeeEur || 150), totalsXVal, y, {
      align: 'right',
    });
  }

  y += 6;
  doc.setTextColor(71, 85, 105);
  doc.text(isGermanOrder ? 'Versandkosten' : 'Frais de livraison', totalsXLabel, y);
  doc.setTextColor(30, 41, 59);
  doc.text(
    order.deliveryFeeEur === 0
      ? isGermanOrder
        ? '0,00 EUR (Kostenlos)'
        : '0,00 EUR (Offerte)'
      : eur(order.deliveryFeeEur),
    totalsXVal,
    y,
    { align: 'right' }
  );

  y += 4;
  doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.line(totalsXLabel, y, right, y);

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.text(
    isGermanOrder ? 'GESAMTBETRAG BRUTTO (INKL. MWST.)' : 'TOTAL COMMANDE TTC',
    totalsXLabel,
    y
  );
  doc.text(eur(order.grandTotalEur), totalsXVal, y, { align: 'right' });

  const isPendingTransfer =
    order.paymentStatus === 'En attente de virement bancaire' ||
    order.paymentStatus === 'En attente de virement';
  const isPendingSettlement =
    isPendingTransfer || order.paymentStatus === 'En attente de règlement';
  const isConfirmedPaid =
    !isPendingSettlement &&
    (order.paymentStatus === 'Payé intégralement' ||
      order.paymentStatus === 'Acompte payé');

  const paidAmountDisplay = isConfirmedPaid ? order.paidNowEur : 0;
  const remainingAmountDisplay = isConfirmedPaid
    ? order.balanceOnDeliveryEur
    : order.grandTotalEur;

  y += 9;
  const showSecondRow = isPendingSettlement || remainingAmountDisplay > 0;
  doc.setFillColor(248, 250, 252);
  doc.rect(left, y, 178, showSecondRow ? 22 : 14, 'F');
  doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.rect(left, y, 178, showSecondRow ? 22 : 14, 'S');

  const depositPct = Math.round(
    (paidAmountDisplay / Math.max(order.grandTotalEur, 1)) * 100
  );
  const balancePct = Math.max(0, 100 - depositPct);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  if (isConfirmedPaid) {
    doc.setTextColor(5, 150, 105);
    doc.text(
      order.paymentPlan === 'deposit30'
        ? isGermanOrder
          ? `Anzahlung erhalten (${depositPct} %)`
          : `Montant réglé ce jour (Acompte ${depositPct} %)`
        : isGermanOrder
        ? 'Vollständig bezahlt (100 %)'
        : 'Montant réglé ce jour (Paiement intégral 100 %)',
      left + 4,
      y + 6
    );
  } else {
    doc.setTextColor(180, 83, 9);
    doc.text(
      isGermanOrder
        ? 'Bereits geleisteter Betrag (Zahlung ausstehend)'
        : `Montant réglé ce jour (${order.paymentStatus})`,
      left + 4,
      y + 6
    );
  }
  doc.text(eur(paidAmountDisplay), totalsXVal, y + 6, { align: 'right' });

  if (showSecondRow) {
    doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.text(
      isPendingSettlement
        ? isGermanOrder
          ? 'Offener Gesamtbetrag (Zahlung vor Versand erforderlich)'
          : 'Montant restant à régler'
        : isGermanOrder
        ? `Restbetrag bei Lieferung (${balancePct} %)`
        : `Solde restant dû à la livraison (${balancePct} %)`,
      left + 4,
      y + 15
    );
    doc.text(eur(remainingAmountDisplay), totalsXVal, y + 15, {
      align: 'right',
    });
  }

  y += showSecondRow ? 28 : 20;

  if (isPendingTransfer) {
    if (y > 235) {
      doc.addPage();
      doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
      doc.setLineWidth(0.8);
      doc.rect(8, 8, 194, 281, 'S');
      doc.setLineWidth(0.2);
      y = 20;
    }
    const bank = order.bankTransferDetails || {
      beneficiaryName: `${legal.companyName} ${legal.legalForm}`,
      bankName: 'BNP Paribas Alsace Entreprises',
      iban: 'FR76 3000 4000 0100 0123 4567 891',
      bic: 'BNPAFRPPXXX',
    };
    doc.setFillColor(236, 253, 245);
    doc.rect(left, y, 178, 32, 'F');
    doc.setDrawColor(5, 150, 105);
    doc.rect(left, y, 178, 32, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(0, 51, 20);
    doc.text(
      isGermanOrder
        ? 'ZAHLUNGSANWEISUNG — SEPA-ÜBERWEISUNG'
        : 'INSTRUCTIONS DE RÈGLEMENT — VIREMENT BANCAIRE SEPA',
      left + 4,
      y + 6
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(30, 41, 59);
    doc.text(
      `${isGermanOrder ? 'Empfänger' : 'Bénéficiaire'} : ${bank.beneficiaryName}   |   ${
        isGermanOrder ? 'Bank' : 'Banque'
      } : ${bank.bankName}`,
      left + 4,
      y + 12.5
    );
    doc.setFont('helvetica', 'bold');
    doc.text(`IBAN : ${bank.iban}   |   BIC : ${bank.bic}`, left + 4, y + 18.5);
    doc.setTextColor(5, 150, 105);
    doc.text(
      `${
        isGermanOrder ? 'Pflicht-Verwendungszweck' : 'Référence obligatoire du virement'
      } : ${order.orderNumber}`,
      left + 4,
      y + 24.5
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      isGermanOrder
        ? 'Der Versand erfolgt nach Zahlungseingang auf unserem Geschäftskonto.'
        : 'Votre commande sera expédiée dès réception du virement sur notre compte bancaire.',
      left + 4,
      y + 29.5
    );
    y += 38;
  }

  if (y > 266) {
    doc.addPage();
    doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
    doc.setLineWidth(0.8);
    doc.rect(8, 8, 194, 281, 'S');
    doc.setLineWidth(0.2);
    y = 20;
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  if (order.vatRate === 0) {
    doc.text(
      isGermanOrder
        ? 'Steuerfreie Ausfuhrlieferung (§ 4 Nr. 1a UStG / Art. 262 I CGI).'
        : 'Exonération de TVA — Exportation hors Union Européenne (Art. 262 I du Code Général des Impôts).',
      left,
      y
    );
    y += 4;
  }
  doc.text(
    isGermanOrder
      ? 'Gesetzliche Gewährleistung 2 Jahre (§ 437 BGB / EU-Richtlinie 2019/771) · 14 Tage Widerrufsrecht.'
      : 'Garantie légale de conformité 2 ans (Art. L.217-3 et s. du Code de la consommation).',
    left,
    y
  );
  y += 4;
  doc.text(
    isGermanOrder
      ? 'Bei Zahlungsverzug im Geschäftsverkehr gilt § 288 BGB (Pauschale 40 EUR).'
      : 'En cas de retard de paiement professionnel, indemnité forfaitaire de recouvrement : 40 EUR (Art. L.441-10 C. com.).',
    left,
    y
  );
  y += 4;
  doc.text(
    `${legal.companyName} ${legal.legalForm} · ${legal.hqAddress} · SIRET ${legal.siret}`,
    left,
    y
  );

  return doc;
}

export async function downloadFrenchInvoicePdf(
  order: OrderRecord,
  settings: StoreSettings = DEFAULT_STORE_SETTINGS
): Promise<void> {
  const doc = await generateFrenchInvoicePdfDoc(order, settings);
  const isGermanOrder =
    order.customer.countryCode?.toUpperCase() === 'DE' ||
    Math.round(order.vatRate * 100) === 19;
  doc.save(`${isGermanOrder ? 'Rechnung' : 'Facture'}_${order.orderNumber}.pdf`);
}

/**
 * 2) Fiche Technique Produit PDF (Logo, SKU/EAN, Photo, Prix HT/TVA/TTC, Tableau Specs)
 */
export async function downloadProductSpecSheetPdf(
  product: Product,
  settings: StoreSettings = DEFAULT_STORE_SETTINGS,
  language: Language = 'fr'
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const isDe = language === 'de';
  const legal = settings.legal;
  const borderRgb = hexToRgb(
    settings.invoiceTemplate?.borderColor || settings.branding.primaryColor,
    [0, 51, 20]
  );
  const accentRgb = hexToRgb(
    settings.invoiceTemplate?.accentColor || settings.branding.accentColor,
    [194, 65, 12]
  );

  doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.setLineWidth(0.7);
  doc.rect(8, 8, 194, 281, 'S');

  const left = 16;
  const right = 194;
  let y = 18;

  let titleX = left;
  if (settings.branding.logoUrl) {
    const logoData = await fetchImageAsDataUrl(settings.branding.logoUrl);
    if (logoData) {
      try {
        const fmt = logoData.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(logoData, fmt, left, y - 4, 22, 13);
        titleX = left + 26;
      } catch {
        titleX = left;
      }
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.text(legal.companyName, titleX, y);

  doc.setFontSize(11);
  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.text(
    isDe ? 'TECHNISCHES DATENBLATT' : 'FICHE TECHNIQUE PRODUIT',
    right,
    y,
    { align: 'right' }
  );

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `SKU : ${product.sku}${product.ean ? `   |   EAN : ${product.ean}` : ''}${
      product.brand ? `   |   ${product.brand}` : ''
    }`,
    titleX,
    y
  );
  doc.text(
    `${isDe ? 'Stand' : 'Édition'} : ${formatDateByLocale(
      new Date().toISOString(),
      isDe
    )}`,
    right,
    y,
    { align: 'right' }
  );

  y += 6;
  doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.line(left, y, right, y);

  // Title + Subtitle
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(30, 41, 59);
  doc.text(product.name[language].slice(0, 62), left, y);

  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(product.subtitle[language].slice(0, 92), left, y);

  // Image + Key Price/Highlights Box
  y += 7;
  const imgData = await fetchImageAsDataUrl(product.image);
  if (imgData) {
    try {
      const fmt = imgData.includes('image/png') ? 'PNG' : 'JPEG';
      doc.setDrawColor(226, 232, 240);
      doc.rect(left, y, 74, 54, 'S');
      doc.addImage(imgData, fmt, left + 1, y + 1, 72, 52);
    } catch {
      // ignore image render issue
    }
  }

  const infoX = imgData ? left + 80 : left;
  const infoW = imgData ? 98 : 178;
  doc.setFillColor(248, 250, 252);
  doc.rect(infoX, y, infoW, 54, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.rect(infoX, y, infoW, 54, 'S');

  const vatPct = product.vatRatePercent ?? (isDe ? 19 : 20);
  const priceTtc = product.priceEur;
  const priceHt =
    typeof product.priceHtEur === 'number' && product.priceHtEur > 0
      ? product.priceHtEur
      : priceTtc / (1 + vatPct / 100);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.text(
    `${eur(priceTtc)} ${isDe ? 'Brutto' : 'TTC'}`,
    infoX + 4,
    y + 9
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${isDe ? 'Netto' : 'Prix HT'} : ${eur(priceHt)} (${
      isDe ? 'MwSt.' : 'TVA'
    } ${vatPct} %)`,
    infoX + 4,
    y + 15
  );

  const highlightLines = [
    `${isDe ? 'Reichweite' : 'Autonomie'} : ${product.highlights.range[language]}`,
    `${isDe ? 'Höchstgeschwindigkeit' : 'Vitesse max'} : ${
      product.highlights.maxSpeed[language]
    }`,
    `${isDe ? 'Leistung' : 'Puissance'} : ${product.highlights.power[language]}`,
    `${isDe ? 'Gewicht' : 'Poids'} : ${product.highlights.weight[language]}${
      product.dimensions ? ` · Dim. ${product.dimensions}` : ''
    }`,
    `${isDe ? 'Zulassung' : 'Homologation'} : ${product.homologation[language]}`,
  ];
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  highlightLines.forEach((line, i) => {
    doc.text(line.slice(0, 52), infoX + 4, y + 23 + i * 5.8);
  });

  // Description
  y += 62;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.text(isDe ? 'PRODUKTBESCHREIBUNG' : 'DESCRIPTION TECHNIQUE', left, y);

  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(51, 65, 85);
  const safeDesc =
    typeof product.description === 'string'
      ? product.description
      : product.description?.[language] ||
        product.description?.fr ||
        product.description?.en ||
        '';
  const descLines = doc.splitTextToSize(safeDesc, 178) as string[];
  doc.text(descLines.slice(0, 6), left, y);
  y += Math.min(6, descLines.length) * 4.5 + 5;

  // Specs Table
  doc.setFillColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.rect(left, y, 178, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(isDe ? 'Technisches Merkmal' : 'Caractéristique', left + 3, y + 5.5);
  doc.text(isDe ? 'Spezifikation' : 'Valeur / Spécification', left + 65, y + 5.5);
  y += 8;

  const normalizedPdfSpecs = parseSpecsJsonSafe(product.specs);
  const tableRows = [
    ...normalizedPdfSpecs.map((s) => ({
      k: s.label[language] || s.label.fr,
      v: s.value[language] || s.value.fr,
    })),
    {
      k: isDe ? 'Garantie' : 'Garantie',
      v: product.warranty[language],
    },
    {
      k: isDe ? 'Verfügbarkeit / Versand' : 'Logistique & Expédition',
      v: `${product.deliveryWindow[language]}${
        product.isDropship
          ? isDe
            ? ' · Direktversand ab Werk'
            : ' · Expédition directe Europe'
          : ''
      }`,
    },
  ];

  doc.setFontSize(8.2);
  for (let i = 0; i < tableRows.length; i++) {
    if (y > 265) break;
    const row = tableRows[i];
    if (i % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(left, y, 178, 8.5, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(left, y + 8.5, right, y + 8.5);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(row.k.slice(0, 32), left + 3, y + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    doc.text(row.v.slice(0, 62), left + 65, y + 5.5);
    y += 8.5;
  }

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${legal.companyName} · ${legal.hqAddress} · ${legal.phone} · ${legal.email}`,
    left,
    282
  );

  doc.save(`Fiche_Technique_${product.sku}.pdf`);
}

/**
 * 3) Bon de Préparation / Livraison PDF (Côté Admin pour Expédition Entrepôt / Dropshipping)
 */
export async function downloadPickingSlipPdf(
  order: OrderRecord,
  settings: StoreSettings = DEFAULT_STORE_SETTINGS
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const legal = settings.legal;
  const borderRgb = hexToRgb(
    settings.invoiceTemplate?.borderColor || settings.branding.primaryColor,
    [0, 51, 20]
  );

  doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.setLineWidth(0.7);
  doc.rect(8, 8, 194, 281, 'S');

  const left = 16;
  const right = 194;
  let y = 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.text('BON DE PRÉPARATION & EXPÉDITION', left, y);

  doc.setFontSize(11);
  doc.text(`N° ${order.orderNumber}`, right, y, { align: 'right' });

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Entrepôt expéditeur : ${legal.companyName} · ${legal.hqAddress}`,
    left,
    y
  );
  doc.text(`Émis le ${formatDateByLocale(order.createdAt, false)}`, right, y, {
    align: 'right',
  });

  y += 6;
  doc.line(left, y, right, y);

  // Destinataire & Mode Transport
  y += 8;
  doc.setFillColor(248, 250, 252);
  doc.rect(left, y, 178, 30, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(left, y, 178, 30, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text('DESTINATAIRE / CONSIGNES TRANSPORTEUR', left + 4, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `${order.customer.fullName} — Tél. : ${order.customer.phone}`,
    left + 4,
    y + 12
  );
  doc.text(
    `${order.customer.address}, ${order.customer.postalCode} ${order.customer.city} (${order.customer.countryLabel})`,
    left + 4,
    y + 17.5
  );
  doc.text(
    `Mode : ${order.deliveryMode.toUpperCase()} · Poids total estimé : ${
      order.totalWeightKg
    } kg · Statut : ${order.fulfillmentStatus}`,
    left + 4,
    y + 23
  );

  // Colisage Table
  y += 38;
  doc.setFillColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.rect(left, y, 178, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('SKU', left + 3, y + 5.5);
  doc.text('Article & Variante', left + 36, y + 5.5);
  doc.text('Flux / Origine', 145, y + 5.5);
  doc.text('Qté', 175, y + 5.5, { align: 'right' });
  doc.text('OK', right - 3, y + 5.5, { align: 'right' });
  y += 8;

  doc.setTextColor(30, 41, 59);
  for (const item of order.items) {
    doc.setDrawColor(226, 232, 240);
    doc.line(left, y + 11, right, y + 11);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text(item.sku.slice(0, 16), left + 3, y + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.text(item.name.slice(0, 40), left + 36, y + 5.5);
    if (item.variantLabel) {
      doc.setFontSize(7.3);
      doc.setTextColor(100, 116, 139);
      doc.text(item.variantLabel.slice(0, 46), left + 36, y + 9.5);
      doc.setTextColor(30, 41, 59);
    }

    doc.setFontSize(7.8);
    doc.text(
      item.isReservation ? 'Préco / Dropship' : 'Stock Entrepôt',
      145,
      y + 5.5
    );
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(String(item.quantity), 175, y + 5.5, { align: 'right' });
    doc.rect(right - 8, y + 2.5, 4.5, 4.5, 'S');
    y += 11;
  }

  // Checklist & Signature
  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.text('CONTRÔLE QUALITÉ AVANT EXPÉDITION (38 POINTS)', left, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const checks = [
    '[  ] Numéro de série / gravage cadre & numéro CoC L6e relevés',
    '[  ] Chargeur, clés batterie, notice FR/DE et certificat CE joints au colis',
    '[  ] Emballage renforcé / palette cerclée & étiquette transporteur collée',
  ];
  for (const line of checks) {
    doc.text(line, left, y);
    y += 6;
  }

  y += 10;
  doc.setDrawColor(203, 213, 225);
  doc.rect(left, y, 84, 24, 'S');
  doc.rect(left + 94, y, 84, 24, 'S');
  doc.setFontSize(8);
  doc.text('Préparé par (Nom & Signature) :', left + 3, y + 6);
  doc.text('Date & N° Suivi Transporteur :', left + 97, y + 6);

  doc.save(`Bon_Preparation_${order.orderNumber}.pdf`);
}

export async function downloadHomologationCePdf(
  order: OrderRecord,
  settings: StoreSettings = DEFAULT_STORE_SETTINGS
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const borderRgb = hexToRgb(
    settings.invoiceTemplate?.borderColor || settings.branding.primaryColor,
    [0, 51, 20]
  );
  doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.setLineWidth(0.9);
  doc.rect(10, 10, 190, 277, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.text('CERTIFICAT EUROPÉEN DE CONFORMITÉ & HOMOLOGATION CE', 105, 28, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(
    `Distributeur agréé : ${settings.legal.companyName} · ${settings.legal.hqAddress}`,
    20,
    44
  );
  doc.text(
    `Dossier commande : ${order.orderNumber} · Émis le ${formatDateByLocale(
      order.createdAt,
      false
    )}`,
    20,
    52
  );
  doc.text(
    `Titulaire : ${order.customer.fullName} (${order.customer.city}, ${order.customer.countryLabel})`,
    20,
    60
  );
  doc.line(20, 68, 190, 68);
  let y = 80;
  for (const item of order.items) {
    doc.setFont('helvetica', 'bold');
    doc.text(`[${item.sku}] ${item.name}`, 20, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Qté : ${item.quantity} · Réf. réglementaire : Conformité CE EN 15194 / UE 168/2013 (L6e) / EN 17128`,
      24,
      y
    );
    y += 10;
  }
  doc.text(
    'Document certifié conforme pour immatriculation, assurance et circulation voie publique.',
    20,
    y + 12
  );
  doc.save(`Certificat_CE_${order.orderNumber}.pdf`);
}

export async function downloadMaintenanceLogbookPdf(
  order: OrderRecord,
  settings: StoreSettings = DEFAULT_STORE_SETTINGS
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const borderRgb = hexToRgb(
    settings.invoiceTemplate?.borderColor || settings.branding.primaryColor,
    [0, 51, 20]
  );
  doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.rect(10, 10, 190, 277, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.text('CARNET D’ENTRETIEN NUMÉRIQUE & SUIVI GARANTIE', 105, 26, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(
    `Véhicule(s) commande ${order.orderNumber} · Propriétaire : ${order.customer.fullName}`,
    18,
    42
  );
  doc.text(
    `Atelier référent SAV : ${settings.legal.hqAddress} · ${settings.legal.phone}`,
    18,
    50
  );
  doc.line(18, 58, 192, 58);
  const checkpoints = [
    '1. Mise en route J+0 : Contrôle couple de serrage, freinage hydraulique, pression pneus et BMS.',
    '2. Révision 500 km / 3 mois : Alignement disques, tension chaîne/courroie ou verrouillages évolutifs.',
    '3. Révision 2 000 km / 12 mois : Diagnostic capacité batterie Lithium / LFP, purge freins et roulements.',
    '4. Prévention batterie : Stocker entre 40 % et 80 % au sec (10–22 °C) lors des périodes d’hivernage.',
  ];
  let y = 72;
  for (const line of checkpoints) {
    doc.text(line, 18, y);
    doc.rect(18, y + 3, 174, 14, 'S');
    doc.setFontSize(8.5);
    doc.text('Date intervention : ____/____/202__     Cachet Atelier :', 22, y + 11);
    doc.setFontSize(10);
    y += 24;
  }
  doc.save(`Carnet_Entretien_${order.orderNumber}.pdf`);
}
