import type { GatewayDescriptor, GatewayProviderId } from '../types.ts';
import { GATEWAY_DESCRIPTORS, type PaymentGatewayAdapter } from './base.ts';
import { paygateAdapter } from './paygateAdapter.ts';
import {
  bankTransferAdapter,
  createScaffoldAdapter,
  cryptoDirectAdapter,
  mollieAdapter,
  nowpaymentsAdapter,
  paypalAdapter,
  stripeAdapter,
} from './legacyAndDirectAdapters.ts';

const ADAPTERS: Record<GatewayProviderId, PaymentGatewayAdapter> = {
  paygate: paygateAdapter,
  stripe: stripeAdapter,
  mollie: mollieAdapter,
  paypal: paypalAdapter,
  bank_transfer: bankTransferAdapter,
  crypto_direct: cryptoDirectAdapter,
  paymegate: createScaffoldAdapter('paymegate'),
  oxapay: createScaffoldAdapter('oxapay'),
  plisio: createScaffoldAdapter('plisio'),
  nowpayments: nowpaymentsAdapter,
  btcpay: createScaffoldAdapter('btcpay'),
};

export function getGatewayAdapter(
  providerId: GatewayProviderId
): PaymentGatewayAdapter {
  return ADAPTERS[providerId];
}

export function listGatewayDescriptors(): GatewayDescriptor[] {
  return Object.values(GATEWAY_DESCRIPTORS);
}
