import type { EnquiryFormPayload, TestDriveFormPayload, TradeInFormPayload } from './form-schemas';

export interface FormSubmitResult {
  ok: boolean;
  id?: number;
  confirmationMessage?: string;
  photoKeys?: string[];
  error?: string;
  fieldErrors?: Record<string, string>;
}

const NETWORK_ERROR_MESSAGE =
  'We could not reach our server just now — please check your connection and try again, or message Joseph on WhatsApp.';

async function parseJsonSafe(response: Response): Promise<FormSubmitResult> {
  try {
    const data = (await response.json()) as FormSubmitResult;
    if (typeof data?.ok === 'boolean') {
      return data;
    }
  } catch {
    // Non-JSON error body; fall through to friendly message
  }

  return {
    ok: false,
    error:
      response.status === 429
        ? 'You have sent several requests in a short time. Please wait a few minutes or chat with Joseph on WhatsApp.'
        : 'Something went wrong while sending your details. Please try again or reach us on WhatsApp.',
  };
}

export async function submitEnquiry(payload: EnquiryFormPayload): Promise<FormSubmitResult> {
  try {
    const response = await fetch('/api/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return await parseJsonSafe(response);
  } catch {
    return { ok: false, error: NETWORK_ERROR_MESSAGE };
  }
}

export async function submitTestDrive(payload: TestDriveFormPayload): Promise<FormSubmitResult> {
  try {
    const response = await fetch('/api/test-drives', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return await parseJsonSafe(response);
  } catch {
    return { ok: false, error: NETWORK_ERROR_MESSAGE };
  }
}

export async function submitTradeIn(
  payload: TradeInFormPayload,
  photos: File[],
): Promise<FormSubmitResult> {
  try {
    const formData = new FormData();
    formData.set('name', payload.name);
    formData.set('phone', payload.phone);
    formData.set('email', payload.email ?? '');
    formData.set('make', payload.make);
    formData.set('model', payload.model);
    formData.set('year', String(payload.year));
    formData.set('mileageKm', String(payload.mileageKm));
    if (payload.askingPrice !== null && payload.askingPrice !== undefined) {
      formData.set('askingPrice', String(payload.askingPrice));
    }
    formData.set('notes', payload.notes ?? '');
    formData.set('turnstileToken', payload.turnstileToken ?? '');
    formData.set('website', payload.website ?? '');

    for (const file of photos) {
      formData.append('photos', file);
    }

    const response = await fetch('/api/trade-ins', {
      method: 'POST',
      body: formData,
    });
    return await parseJsonSafe(response);
  } catch {
    return { ok: false, error: NETWORK_ERROR_MESSAGE };
  }
}
