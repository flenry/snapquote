'use client';

import { useActionState, useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Badge, Button, Card, Field, TextareaField } from '@/factory/ui/ui';
import type { PhotoPrompt } from '@/content/jobs';
import { site } from '@/content/site';
import type { BookingField } from '@/lib/bookings';
import { detectImageType, MAX_PHOTO_BYTES } from '@/lib/photos';
import { bookAction, type BookState } from './actions';

const none: BookState = {};

const STATIC_LABELS: Record<string, string> = {
  customerName: 'Your name',
  customerPhone: 'Phone number',
  customerEmail: 'Email',
  address: 'Street address',
  preferredDays: 'Preferred days and times',
  note: 'Note for the tradesperson',
  name: 'Name on card',
  number: 'Card number',
  expiry: 'Expiry date',
  cvc: 'Security code',
  booking: 'Booking',
};

interface PhotoPreview {
  url: string;
  fileName: string;
  sizeLabel: string;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function BookForm({
  jobId,
  prompts,
  checkoutKey,
  amount,
  summary,
}: {
  jobId: string;
  prompts: readonly PhotoPrompt[];
  checkoutKey: string;
  amount: string;
  summary: ReactNode;
}) {
  const [state, action, pending] = useActionState(bookAction, none);
  const refusal = useRef<HTMLDivElement>(null);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});
  const selectedFiles = useRef<Record<string, File>>({});
  const [previews, setPreviews] = useState<Record<string, PhotoPreview>>({});
  const [clientPhotoErrors, setClientPhotoErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (state.reason) refusal.current?.focus();
  }, [state]);

  useEffect(() => {
    return () => {
      for (const p of Object.values(previews)) URL.revokeObjectURL(p.url);
    };
  }, [previews]);

  const serverErrors = state.errors ?? {};
  const promptLabels: Record<string, string> = {};
  for (const p of prompts) promptLabels[`photo:${p.id}`] = p.label;

  const labelFor = (field: BookingField) => promptLabels[field] ?? STATIC_LABELS[field] ?? field;
  const anchorFor = (field: BookingField) =>
    field.startsWith('photo:') ? `photo-input-${field.slice('photo:'.length)}` : field;

  const listed = (Object.keys(serverErrors) as BookingField[]).filter((f) => f !== 'booking');

  async function handleFileChange(promptId: string, file: File | undefined) {
    if (!file) return;

    const clearPrevious = () => {
      delete selectedFiles.current[promptId];
      setPreviews((prev) => {
        const old = prev[promptId];
        if (old) URL.revokeObjectURL(old.url);
        const next = { ...prev };
        delete next[promptId];
        return next;
      });
    };

    if (file.size === 0) {
      clearPrevious();
      if (fileInputs.current[promptId]) fileInputs.current[promptId]!.value = '';
      setClientPhotoErrors((prev) => ({
        ...prev,
        [promptId]: 'This file is empty. Choose a JPEG, PNG or WebP photo.',
      }));
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      clearPrevious();
      if (fileInputs.current[promptId]) fileInputs.current[promptId]!.value = '';
      setClientPhotoErrors((prev) => ({
        ...prev,
        [promptId]: 'Photo is larger than 8 MB. Choose a smaller photo.',
      }));
      return;
    }

    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const detected = detectImageType(head);
    if (!detected) {
      clearPrevious();
      if (fileInputs.current[promptId]) fileInputs.current[promptId]!.value = '';
      setClientPhotoErrors((prev) => ({
        ...prev,
        [promptId]: 'Only JPEG, PNG or WebP photos are accepted.',
      }));
      return;
    }

    selectedFiles.current[promptId] = file;
    const url = URL.createObjectURL(file);
    setClientPhotoErrors((prev) => {
      const next = { ...prev };
      delete next[promptId];
      return next;
    });
    setPreviews((prev) => {
      const old = prev[promptId];
      if (old) URL.revokeObjectURL(old.url);
      return {
        ...prev,
        [promptId]: { url, fileName: file.name || 'Selected photo', sizeLabel: formatSize(file.size) },
      };
    });
  }

  function handleRemovePhoto(promptId: string) {
    delete selectedFiles.current[promptId];
    if (fileInputs.current[promptId]) {
      fileInputs.current[promptId]!.value = '';
    }
    setPreviews((prev) => {
      const old = prev[promptId];
      if (old) URL.revokeObjectURL(old.url);
      const next = { ...prev };
      delete next[promptId];
      return next;
    });
    setClientPhotoErrors((prev) => {
      const next = { ...prev };
      delete next[promptId];
      return next;
    });
  }

  function submitWithPhotos(formData: FormData) {
    for (const prompt of prompts) {
      const file = selectedFiles.current[prompt.id];
      if (file) {
        formData.set(`photo:${prompt.id}`, file);
      } else {
        formData.delete(`photo:${prompt.id}`);
      }
    }
    action(formData);
  }

  return (
    <>
      {state.reason ? (
        <div ref={refusal} tabIndex={-1} data-refusal className="mb-8">
          <Alert title={site.booking.refused[state.reason]}>
            {serverErrors.booking ? <p>{serverErrors.booking}</p> : null}
            {listed.length ? (
              <ul className="mt-2 list-disc pl-5">
                {listed.map((f) => (
                  <li key={f}>
                    <a className="k-link" href={`#${anchorFor(f)}`}>
                      {labelFor(f)}: {serverErrors[f]}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </Alert>
        </div>
      ) : null}

      <div className="grid items-start gap-8 lg:grid-cols-[0.95fr_1.15fr] lg:gap-12">
        {summary}
        <form action={submitWithPhotos} noValidate className="grid gap-8">
          <input type="hidden" name="jobId" value={jobId} />
          <input type="hidden" name="key" value={checkoutKey} />

          <fieldset className="grid gap-5">
            <legend className="k-h3 mb-2">{site.booking.photosHeading}</legend>
            <p className="k-small k-muted">{site.booking.photosLead}</p>

            {prompts.map((prompt) => {
              const preview = previews[prompt.id];
              const error = clientPhotoErrors[prompt.id] ?? serverErrors[`photo:${prompt.id}`];
              const inputId = `photo-input-${prompt.id}`;
              const helpId = `${inputId}-help`;
              const errorId = `${inputId}-error`;
              const described = [helpId, error && errorId].filter(Boolean).join(' ');

              return (
                <Card key={prompt.id} quiet className="grid gap-4" data-photo-prompt={prompt.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="k-label !mb-0" htmlFor={inputId}>
                      {prompt.label}
                    </label>
                    <Badge>{prompt.required ? 'Required' : 'Optional'}</Badge>
                  </div>
                  <p className="k-small k-muted" id={helpId}>
                    {prompt.guidance}
                  </p>

                  <input
                    ref={(el) => {
                      fileInputs.current[prompt.id] = el;
                    }}
                    id={inputId}
                    name={`photo:${prompt.id}`}
                    type="file"
                    accept="image/*"
                    aria-describedby={described}
                    aria-invalid={error ? true : undefined}
                    onChange={(e) => {
                      void handleFileChange(prompt.id, e.currentTarget.files?.[0]);
                    }}
                    className={
                      preview
                        ? 'hidden'
                        : 'k-field py-2.5 file:mr-4 file:rounded-control file:border-0 file:bg-surface-2 file:px-4 file:py-1.5 file:text-fg file:font-normal cursor-pointer'
                    }
                  />

                  {preview ? (
                    <div className="grid gap-4 sm:grid-cols-[120px_1fr] sm:items-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={preview.url}
                        alt={`Preview for ${prompt.label}`}
                        className="aspect-[4/3] w-full rounded-card bg-surface-2 object-cover sm:w-[140px]"
                      />
                      <div className="grid gap-3">
                        <p className="k-small [overflow-wrap:anywhere]">
                          <span className="k-strong">{preview.fileName}</span>{' '}
                          <span className="k-muted">({preview.sizeLabel})</span>
                        </p>
                        <div className="flex flex-wrap gap-3">
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => fileInputs.current[prompt.id]?.click()}
                          >
                            Replace photo
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => handleRemovePhoto(prompt.id)}
                          >
                            Remove photo
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {error ? (
                    <p className="k-error !mt-0" id={errorId} role="alert">
                      {error}
                    </p>
                  ) : null}
                </Card>
              );
            })}
          </fieldset>

          <fieldset className="grid gap-5">
            <legend className="k-h3 mb-2">{site.booking.detailsHeading}</legend>
            <Field
              id="customerName"
              name="customerName"
              autoComplete="name"
              maxLength={100}
              label={STATIC_LABELS.customerName!}
              defaultValue={state.values?.customerName}
              error={serverErrors.customerName}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                id="customerPhone"
                name="customerPhone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                maxLength={40}
                label={STATIC_LABELS.customerPhone!}
                placeholder="555-0192"
                defaultValue={state.values?.customerPhone}
                error={serverErrors.customerPhone}
              />
              <Field
                id="customerEmail"
                name="customerEmail"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={254}
                label={STATIC_LABELS.customerEmail!}
                defaultValue={state.values?.customerEmail}
                error={serverErrors.customerEmail}
              />
            </div>
            <Field
              id="address"
              name="address"
              autoComplete="street-address"
              maxLength={240}
              label={STATIC_LABELS.address!}
              placeholder="412 Oak Street, Apt 3B"
              defaultValue={state.values?.address}
              error={serverErrors.address}
            />
            <Field
              id="preferredDays"
              name="preferredDays"
              maxLength={160}
              label={STATIC_LABELS.preferredDays!}
              placeholder="Weekdays after 3pm or Saturday morning"
              defaultValue={state.values?.preferredDays}
              error={serverErrors.preferredDays}
            />
            <TextareaField
              id="note"
              name="note"
              maxLength={1000}
              rows={3}
              label={`${STATIC_LABELS.note!} (optional)`}
              placeholder="Gate code, parking notes, or anything else helpful."
              defaultValue={state.values?.note}
            />
          </fieldset>

          <fieldset className="grid gap-5">
            <legend className="k-h3 mb-2">{site.booking.paymentHeading}</legend>
            <Field
              id="name"
              name="name"
              autoComplete="cc-name"
              maxLength={100}
              label={STATIC_LABELS.name!}
              defaultValue={state.values?.name}
              error={serverErrors.name}
            />
            <Field
              id="number"
              name="number"
              inputMode="numeric"
              autoComplete="cc-number"
              maxLength={23}
              label={STATIC_LABELS.number!}
              placeholder="1234 1234 1234 1234"
              error={serverErrors.number}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                id="expiry"
                name="expiry"
                inputMode="numeric"
                autoComplete="cc-exp"
                maxLength={7}
                label={STATIC_LABELS.expiry!}
                placeholder="MM / YY"
                defaultValue={state.values?.expiry}
                error={serverErrors.expiry}
              />
              <Field
                id="cvc"
                name="cvc"
                inputMode="numeric"
                autoComplete="cc-csc"
                maxLength={4}
                label={STATIC_LABELS.cvc!}
                placeholder="123"
                error={serverErrors.cvc}
              />
            </div>
          </fieldset>

          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {site.booking.payPrefix} {amount} {site.booking.paySuffix}
          </Button>
        </form>
      </div>
    </>
  );
}
