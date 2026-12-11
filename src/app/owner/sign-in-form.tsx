'use client';

import { useActionState, useEffect, useRef } from 'react';
import { Alert, Button, Field } from '@/factory/ui/ui';
import { site } from '@/content/site';
import { signInOwnerAction, type OwnerSignInState } from './actions';

const none: OwnerSignInState = {};

const MESSAGES: Record<NonNullable<OwnerSignInState['reason']>, string> = {
  empty: 'Enter the owner password.',
  'not-configured': site.owner.notConfigured,
  wrong: site.owner.wrongPassword,
  'rate-limited': site.owner.rateLimited,
  busy: site.owner.busy,
};

export function OwnerSignInForm({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState(signInOwnerAction, none);
  const refusal = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.reason) refusal.current?.focus();
  }, [state]);

  const message = state.reason ? MESSAGES[state.reason] : undefined;
  const fieldError = state.reason === 'empty' || state.reason === 'wrong' ? message : undefined;

  return (
    <div className="max-w-[28rem] grid gap-6">
      {!configured ? <Alert title={site.owner.notConfigured} /> : null}
      {message ? (
        <div ref={refusal} tabIndex={-1} data-refusal>
          <Alert title={message}>
            {fieldError ? (
              <p className="mt-2">
                <a className="k-link" href="#password">
                  Owner password: {fieldError}
                </a>
              </p>
            ) : null}
          </Alert>
        </div>
      ) : null}
      <form action={action} noValidate className="grid gap-5">
        <Field
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={200}
          label="Owner password"
          error={fieldError}
        />
        <Button type="submit" size="lg" disabled={pending}>
          Sign in
        </Button>
      </form>
    </div>
  );
}
