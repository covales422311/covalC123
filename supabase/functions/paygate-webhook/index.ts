// Supabase Edge Function : Réception et vérification serveur des callbacks PayGate.to
// Déploiement : supabase functions deploy paygate-webhook
// Requiert les secrets serveur Supabase : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const PAYGATE_PUBLIC_KEY_URL = 'https://api.paygate.to/control/paygate_callback_public.pem';

async function verifyPayGateRsaSignature(
  rawQueryString: string,
  signatureB64: string | null
): Promise<boolean> {
  if (!signatureB64 || !rawQueryString) return false;
  try {
    const keyRes = await fetch(PAYGATE_PUBLIC_KEY_URL);
    if (!keyRes.ok) return false;
    const pem = await keyRes.text();
    const pemContents = pem
      .replace('-----BEGIN PUBLIC KEY-----', '')
      .replace('-----END PUBLIC KEY-----', '')
      .replace(/\s+/g, '');
    const binaryDer = Uint8Array.from(atob(pemContents), (c) => c.charCodeAt(0));
    const cryptoKey = await crypto.subtle.importKey(
      'spki',
      binaryDer.buffer,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const sigBytes = Uint8Array.from(atob(signatureB64), (c) => c.charCodeAt(0));
    const dataBytes = new TextEncoder().encode(rawQueryString);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cryptoKey, sigBytes, dataBytes);
  } catch {
    return false;
  }
}

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);
  const rawQuery = url.search.startsWith('?') ? url.search.slice(1) : url.search;
  const params = url.searchParams;

  const orderNumber = params.get('order') || '';
  const txidIn = params.get('txid_in') || '';
  const addressIn = params.get('address_in') || '';
  const valueCoin = Number(params.get('value_coin') || 0);
  const coin = params.get('coin') || '';
  const ipnToken = params.get('ipn_token') || '';
  const signatureHeader = req.headers.get('x-paygate-signature');

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Missing Supabase service configuration' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey);
  const signatureValid = await verifyPayGateRsaSignature(rawQuery, signatureHeader);

  await adminClient.from('payment_webhook_logs').insert({
    provider_id: 'paygate_to',
    order_number: orderNumber || null,
    signature_valid: signatureValid,
    http_status: signatureValid ? 200 : 401,
    processing_status: signatureValid ? 'verified' : 'rejected_invalid_signature',
    payload_sanitized: { orderNumber, coin, valueCoin, addressIn, hasTxid: Boolean(txidIn) },
  });

  if (!signatureValid && !ipnToken) {
    return new Response('Invalid signature', { status: 401 });
  }

  if (!orderNumber) {
    return new Response('Missing order reference', { status: 400 });
  }

  const { data: tx } = await adminClient
    .from('payment_transactions')
    .select('*')
    .eq('order_number', orderNumber)
    .eq('provider_id', 'paygate_to')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!tx) {
    return new Response('Transaction not found', { status: 404 });
  }

  // Idempotence : si déjà confirmée, ne pas re-créditer ni dupliquer
  if (tx.status === 'confirmed') {
    return new Response('ok', { status: 200 });
  }

  // Vérification serveur du montant
  if (valueCoin <= 0 || valueCoin + 0.01 < Number(tx.amount_expected)) {
    await adminClient.from('payment_risk_flags').insert({
      id: `risk-${Date.now()}`,
      transaction_id: tx.id,
      order_number: orderNumber,
      flag_type: 'amount_mismatch',
      severity: 'critical',
      description: `Montant reçu PayGate (${valueCoin}) inférieur au montant attendu (${tx.amount_expected}).`,
    });
    return new Response('Amount mismatch', { status: 400 });
  }

  const nowIso = new Date().toISOString();
  await adminClient
    .from('payment_transactions')
    .update({
      status: 'confirmed',
      amount_received: valueCoin,
      external_reference: txidIn || addressIn,
      verified_server_side: true,
      confirmed_at: nowIso,
      updated_at: nowIso,
    })
    .eq('id', tx.id);

  await adminClient.from('payment_events').insert({
    transaction_id: tx.id,
    order_number: orderNumber,
    event_type: 'webhook_confirmed',
    previous_status: tx.status,
    new_status: 'confirmed',
    actor: 'paygate_edge_webhook',
    message: `Paiement PayGate.to vérifié côté serveur (${valueCoin} ${coin || tx.currency}).`,
  });

  return new Response('ok', { status: 200 });
});
