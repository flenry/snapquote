'use client';

import { useActionState, useEffect, useRef, type ReactNode } from 'react';
import { Alert, Button, Field } from '@/factory/ui/ui';
import { site } from '@/content/site';
import type { OrderField } from '@/lib/orders';
import { payAction, type PayState } from './actions';

const none: PayState = {};
const LABELS: Record<OrderField, string> = { email: 'Email', name: 'Name on card', number: 'Card number', expiry: 'Expiry date', cvc: 'Security code', order: 'Order' };

/**
 * The order summary beside contact and card fields and one button that names the amount. A refusal is shown
 * above both columns, so it is the first thing on the answer page without JavaScript, and with JavaScript it
 * takes focus, which brings it on screen: on a phone the button is far below it (found 6 Dec).
 */
export function PayForm({ plan, period, code, checkoutKey, amount, summary }: { plan: string; period: string; code: string; checkoutKey: string; amount: string; summary: ReactNode }) {
  const [state, action, pending] = useActionState(payAction, none);
  const refusal = useRef<HTMLDivElement>(null);
  useEffect(() => { if (state.reason) refusal.current?.focus(); }, [state]);
  const errors = state.errors ?? {};
  const listed = (Object.keys(errors) as OrderField[]).filter((f) => f !== 'order');
  return (
    <>
      {state.reason ? (
        <div ref={refusal} tabIndex={-1} data-refusal className="mb-8">
          <Alert title={site.checkout.refused[state.reason]}>
            {errors.order ? <p>{errors.order}</p> : null}
            {listed.length ? <ul className="mt-2 list-disc pl-5">{listed.map((f) => <li key={f}><a className="k-link" href={`#${f}`}>{LABELS[f]}: {errors[f]}</a></li>)}</ul> : null}
          </Alert>
        </div>
      ) : null}
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_1.1fr] lg:gap-12">
        {summary}
        <form action={action} noValidate className="grid gap-6">
          <input type="hidden" name="plan" value={plan} />
          <input type="hidden" name="period" value={period} />
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="key" value={checkoutKey} />
          <fieldset className="grid gap-5">
            <legend className="k-h3 mb-4">{site.checkout.contact}</legend>
            <Field id="email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254}
              label={LABELS.email} help={site.checkout.emailHelp} defaultValue={state.values?.email} error={errors.email} />
          </fieldset>
          <fieldset className="grid gap-5">
            <legend className="k-h3 mb-4">{site.checkout.payment}</legend>
            <Field id="name" name="name" autoComplete="cc-name" maxLength={100} label={LABELS.name} defaultValue={state.values?.name} error={errors.name} />
            <Field id="number" name="number" inputMode="numeric" autoComplete="cc-number" maxLength={23} label={LABELS.number} placeholder="1234 1234 1234 1234" error={errors.number} />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="expiry" name="expiry" inputMode="numeric" autoComplete="cc-exp" maxLength={7} label={LABELS.expiry} placeholder="MM / YY" defaultValue={state.values?.expiry} error={errors.expiry} />
              <Field id="cvc" name="cvc" inputMode="numeric" autoComplete="cc-csc" maxLength={4} label={LABELS.cvc} placeholder="123" error={errors.cvc} />
            </div>
          </fieldset>
          <Button type="submit" size="lg" className="w-full" disabled={pending}>{site.checkout.pay} {amount}</Button>
        </form>
      </div>
    </>
  );
}
