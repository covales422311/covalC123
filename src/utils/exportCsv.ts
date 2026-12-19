import { OrderRecord } from '../types/store';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportOrdersToExcelCsv(orders: OrderRecord[]): void {
  const headers = [
    'Numero_Commande',
    'Date',
    'Client',
    'Email',
    'Telephone',
    'Adresse',
    'Code_Postal',
    'Ville',
    'Pays',
    'Mode_Livraison',
    'Poids_kg',
    'Sous_Total_HT_EUR',
    'Taux_TVA_Pct',
    'Montant_TVA_EUR',
    'Frais_Livraison_EUR',
    'Total_TTC_EUR',
    'Option_Paiement',
    'Statut_Paiement',
    'Montant_Paye_EUR',
    'Solde_Restant_Du_EUR',
    'Statut_Expedition',
    'Passerelle',
    'Reference_Transaction',
    'Articles',
  ];

  const rows = orders.map((o) => {
    const articlesSummary = o.items
      .map((i) => `${i.quantity}x [${i.sku}] ${i.name} (${i.variantLabel})`)
      .join(' | ');

    return [
      o.orderNumber,
      o.createdAt.slice(0, 19).replace('T', ' '),
      o.customer.fullName,
      o.customer.email,
      o.customer.phone,
      o.customer.address,
      o.customer.postalCode,
      o.customer.city,
      o.customer.countryLabel,
      o.deliveryMode,
      o.totalWeightKg.toFixed(2).replace('.', ','),
      o.itemsExclVatEur.toFixed(2).replace('.', ','),
      Math.round(o.vatRate * 100),
      o.vatAmountEur.toFixed(2).replace('.', ','),
      o.deliveryFeeEur.toFixed(2).replace('.', ','),
      o.grandTotalEur.toFixed(2).replace('.', ','),
      o.paymentPlan === 'deposit30' ? 'Acompte 30% / 70%' : 'Integral 100%',
      o.paymentStatus,
      o.paidNowEur.toFixed(2).replace('.', ','),
      o.balanceOnDeliveryEur.toFixed(2).replace('.', ','),
      o.fulfillmentStatus,
      o.provider,
      o.transactionId,
      articlesSummary,
    ]
      .map(escapeCsvCell)
      .join(';');
  });

  // UTF-8 BOM + semicolon delimiter for seamless opening in French Microsoft Excel
  const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `coval-elec-center-commandes-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
