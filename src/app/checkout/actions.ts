'use server';

import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { placeOrder, type OrderField } from '@/lib/orders';
import { paymentProvider } from '@/lib/payments';
import { clientAddress } from '@/lib/visitor';

/**
 * What a refused payment gets back, rendered in the answer to the post. The card number and security code are
 * never sent back into the page; the rest of what was typed is, so it need not be typed again.
 */
export interface PayState {
  reason?: 'invalid' | 'declined' | 'not-a-test-card' | 'rate-limited';
  errors?: Partial<Record<OrderField, string>>;
  values?: { email: string; name: string; expiry: string };
}

const field = (form: FormData, name: string) => String(form.get(name) ?? '').slice(0, 300);

/** Works as a plain form post without JavaScript: a refusal answers in place, payment goes to the receipt. */
export async function payAction(_: PayState, form: FormData): Promise<PayState> {
  const input = {
    plan: field(form, 'plan'), period: field(form, 'period'), code: field(form, 'code'), key: field(form, 'key'),
    email: field(form, 'email'), name: field(form, 'name'), number: field(form, 'number'), expiry: field(form, 'expiry'), cvc: field(form, 'cvc'),
  };
  const result = await placeOrder(db(), input, await clientAddress(), paymentProvider());
  if (result.ok) redirect(`/orders/${result.token}`);
  return { reason: result.reason, errors: result.reason === 'invalid' ? result.errors : undefined, values: { email: input.email, name: input.name, expiry: input.expiry } };
}
