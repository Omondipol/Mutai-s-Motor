import { eq } from 'drizzle-orm';
import { cars, enquiries, testDrives, tradeIns, type MutaiDb } from '../db/index.ts';
import { formatMileage, formatPrice } from '../lib/format.ts';
import {
  MAX_TRADE_IN_PHOTOS,
  createTestDriveSchema,
  enquiryFormSchema,
  extractFriendlyZodErrors,
  normalizeKenyanPhone,
  tradeInFormSchema,
} from '../lib/form-schemas.ts';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_UPLOAD_BYTES,
  uploadCarPhotoToR2,
  type ImageResizer,
  type R2StorageBucket,
} from '../lib/r2-upload.ts';
import { SlidingWindowRateLimiter } from './rate-limit.ts';
import { sendDealerNotificationEmail, type SendDealerEmailInput, type SendDealerEmailResult } from './resend.ts';
import { getSafeSiteSettings } from './site-settings-handlers.ts';
import { verifyTurnstileToken, type VerifyTurnstileInput, type VerifyTurnstileResult } from './turnstile.ts';

export interface FormHandlerDeps {
  db: MutaiDb;
  bucket?: R2StorageBucket;
  rateLimiter: SlidingWindowRateLimiter;
  clientIp: string;
  now?: () => Date;
  verifyTurnstile?: (input: VerifyTurnstileInput) => Promise<VerifyTurnstileResult>;
  sendEmail?: (input: SendDealerEmailInput) => Promise<SendDealerEmailResult>;
  resizer?: ImageResizer;
}

export interface UploadedPhotoFile {
  buffer: Uint8Array;
  mimeType: string;
  originalName?: string;
}

export interface FormHandlerResponse {
  status: number;
  body: {
    ok: boolean;
    id?: number;
    confirmationMessage?: string;
    photoKeys?: string[];
    emailSent?: boolean;
    error?: string;
    fieldErrors?: Record<string, string>;
  };
}

const RATE_LIMIT_FRIENDLY_MESSAGE =
  'You have sent several requests in a short time. Please wait a few minutes or message us directly on WhatsApp.';

const HONEYPOT_FRIENDLY_MESSAGE =
  'We could not process that submission. Please refresh the page and try again, or message us on WhatsApp.';

async function checkCommonProtections(
  deps: FormHandlerDeps,
  bucketName: string,
  honeypotValue: string,
  turnstileToken: string,
): Promise<FormHandlerResponse | null> {
  const limit = deps.rateLimiter.check(`${bucketName}:${deps.clientIp}`);
  if (!limit.allowed) {
    return {
      status: 429,
      body: {
        ok: false,
        error: RATE_LIMIT_FRIENDLY_MESSAGE,
      },
    };
  }

  // Hidden honeypot trap: reject bots before hitting D1, R2, or Resend
  if (honeypotValue.trim().length > 0) {
    return {
      status: 400,
      body: {
        ok: false,
        error: HONEYPOT_FRIENDLY_MESSAGE,
      },
    };
  }

  const verify = deps.verifyTurnstile ?? verifyTurnstileToken;
  const turnstileResult = await verify({
    token: turnstileToken,
    remoteIp: deps.clientIp,
  });

  if (!turnstileResult.ok) {
    return {
      status: 400,
      body: {
        ok: false,
        error:
          turnstileResult.friendlyMessage ??
          'Please complete the security check and try sending your message again.',
      },
    };
  }

  return null;
}

export async function handleEnquirySubmission(
  rawInput: unknown,
  deps: FormHandlerDeps,
): Promise<FormHandlerResponse> {
  const parsed = enquiryFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    const friendly = extractFriendlyZodErrors(parsed.error);
    return {
      status: 400,
      body: {
        ok: false,
        error: friendly.summary,
        fieldErrors: friendly.fieldErrors,
      },
    };
  }

  const data = parsed.data;
  const blocked = await checkCommonProtections(deps, 'enquiry', data.website, data.turnstileToken);
  if (blocked) return blocked;

  const normalizedPhone = normalizeKenyanPhone(data.phone) ?? data.phone;

  try {
    let resolvedCarId: number | null = null;
    let resolvedCarLabel = data.carTitle || 'General enquiry';

    if (data.carSlug) {
      const matchedCars = await deps.db
        .select({
          id: cars.id,
          year: cars.year,
          make: cars.make,
          model: cars.model,
          price: cars.price,
        })
        .from(cars)
        .where(eq(cars.slug, data.carSlug))
        .limit(1);

      const car = matchedCars[0];
      if (car) {
        resolvedCarId = car.id;
        resolvedCarLabel = `${car.year} ${car.make} ${car.model} (${formatPrice(car.price)})`;
      }
    }

    const inserted = await deps.db
      .insert(enquiries)
      .values({
        carId: resolvedCarId,
        name: data.name,
        phone: normalizedPhone,
        email: data.email || null,
        message: data.message,
        source: data.source,
        status: 'new',
      })
      .returning({ id: enquiries.id });

    const recordId = inserted[0]?.id;
    const settings = await getSafeSiteSettings(deps.db);
    const ownerFirst = settings.owner.split(' ')[0] || settings.owner;

    const sendEmail = deps.sendEmail ?? sendDealerNotificationEmail;
    const emailResult = await sendEmail({
      subject:
        resolvedCarId !== null
          ? `New car enquiry: ${resolvedCarLabel} — ${data.name}`
          : `New website message from ${data.name} (${data.source})`,
      heading: resolvedCarId !== null ? 'New Car Enquiry' : 'New Website Enquiry',
      intro: `A customer submitted an enquiry on the ${settings.name} website (${data.source}).`,
      replyTo: data.email || undefined,
      toEmail: settings.email,
      brandName: settings.name,
      dealerCity: settings.city,
      rows: [
        { label: 'Customer', value: data.name },
        { label: 'Phone', value: normalizedPhone },
        { label: 'Email', value: data.email || 'Not provided' },
        { label: 'Vehicle', value: resolvedCarLabel },
        { label: 'Source', value: data.source },
        { label: 'Message', value: data.message },
      ],
    });

    return {
      status: 201,
      body: {
        ok: true,
        id: recordId,
        emailSent: emailResult.sent,
        confirmationMessage: `Asante — we have your message. ${ownerFirst} or one of the team will call you within a few hours during opening times (${settings.hours.summary}).`,
      },
    };
  } catch {
    return {
      status: 500,
      body: {
        ok: false,
        error:
          'We could not save your enquiry right now. Please try again in a moment or chat with us on WhatsApp.',
      },
    };
  }
}

export async function handleTestDriveSubmission(
  rawInput: unknown,
  deps: FormHandlerDeps,
): Promise<FormHandlerResponse> {
  const referenceDate = deps.now ? deps.now() : new Date();
  const schema = createTestDriveSchema(referenceDate);
  const parsed = schema.safeParse(rawInput);

  if (!parsed.success) {
    const friendly = extractFriendlyZodErrors(parsed.error);
    return {
      status: 400,
      body: {
        ok: false,
        error: friendly.summary,
        fieldErrors: friendly.fieldErrors,
      },
    };
  }

  const data = parsed.data;
  const blocked = await checkCommonProtections(
    deps,
    'test-drive',
    data.website,
    data.turnstileToken,
  );
  if (blocked) return blocked;

  const normalizedPhone = normalizeKenyanPhone(data.phone) ?? data.phone;

  try {
    const matchedCars = await deps.db
      .select({
        id: cars.id,
        year: cars.year,
        make: cars.make,
        model: cars.model,
        price: cars.price,
        status: cars.status,
      })
      .from(cars)
      .where(eq(cars.slug, data.carSlug))
      .limit(1);

    const car = matchedCars[0];
    if (!car) {
      return {
        status: 404,
        body: {
          ok: false,
          error: 'We could not find that vehicle on our stock list. Please choose an available car.',
          fieldErrors: { carSlug: 'Please choose an available car from the list.' },
        },
      };
    }

    if (car.status === 'sold') {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'That vehicle has already been sold. Please choose another car to test drive.',
          fieldErrors: { carSlug: 'This vehicle is sold. Please pick another available car.' },
        },
      };
    }

    const inserted = await deps.db
      .insert(testDrives)
      .values({
        carId: car.id,
        name: data.name,
        phone: normalizedPhone,
        preferredDate: data.preferredDate,
        preferredTime: data.preferredTime,
        status: 'pending',
      })
      .returning({ id: testDrives.id });

    const carLabel = `${car.year} ${car.make} ${car.model} (${formatPrice(car.price)})`;
    const settings = await getSafeSiteSettings(deps.db);
    const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
    const sendEmail = deps.sendEmail ?? sendDealerNotificationEmail;
    const emailResult = await sendEmail({
      subject: `Test drive request: ${car.year} ${car.make} ${car.model} — ${data.name}`,
      heading: 'New Test Drive Booking',
      intro: `A buyer has requested a ${settings.city} yard test drive via the ${settings.name} website.`,
      toEmail: settings.email,
      brandName: settings.name,
      dealerCity: settings.city,
      rows: [
        { label: 'Customer', value: data.name },
        { label: 'Phone', value: normalizedPhone },
        { label: 'Vehicle', value: carLabel },
        { label: 'Preferred date', value: data.preferredDate },
        { label: 'Preferred time', value: data.preferredTime },
      ],
    });

    return {
      status: 201,
      body: {
        ok: true,
        id: inserted[0]?.id,
        emailSent: emailResult.sent,
        confirmationMessage:
          `Your test drive slot is noted. ${ownerFirst} or the team will call you within a few hours during opening times (${settings.hours.summary}) to confirm and have the car parked out front — please carry your driving licence.`,
      },
    };
  } catch {
    return {
      status: 500,
      body: {
        ok: false,
        error:
          'We could not book your test drive right now. Please try again or call our showroom directly.',
      },
    };
  }
}

export async function handleTradeInSubmission(
  rawInput: unknown,
  photos: UploadedPhotoFile[],
  deps: FormHandlerDeps,
): Promise<FormHandlerResponse> {
  const parsed = tradeInFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    const friendly = extractFriendlyZodErrors(parsed.error);
    return {
      status: 400,
      body: {
        ok: false,
        error: friendly.summary,
        fieldErrors: friendly.fieldErrors,
      },
    };
  }

  if (photos.length > MAX_TRADE_IN_PHOTOS) {
    return {
      status: 400,
      body: {
        ok: false,
        error: `Please upload up to ${MAX_TRADE_IN_PHOTOS} photos of your car.`,
        fieldErrors: { photos: `You can upload a maximum of ${MAX_TRADE_IN_PHOTOS} photos.` },
      },
    };
  }

  for (const photo of photos) {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(photo.mimeType.toLowerCase())) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'Please upload photos in JPG, PNG, WebP, or AVIF format only.',
          fieldErrors: { photos: 'One of the files is not a supported image (use JPG, PNG, or WebP).' },
        },
      };
    }
    if (photo.buffer.byteLength === 0 || photo.buffer.byteLength > MAX_IMAGE_UPLOAD_BYTES) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'Each photo must be under 10 MB. Please choose smaller photos and try again.',
          fieldErrors: { photos: 'Each photo must be under 10 MB.' },
        },
      };
    }
  }

  const data = parsed.data;
  const blocked = await checkCommonProtections(deps, 'trade-in', data.website, data.turnstileToken);
  if (blocked) return blocked;

  const normalizedPhone = normalizeKenyanPhone(data.phone) ?? data.phone;
  const storedPhotoKeys: string[] = [];

  try {
    if (photos.length > 0) {
      if (!deps.bucket) {
        return {
          status: 500,
          body: {
            ok: false,
            error:
              'Photo storage is temporarily unavailable. Please submit without photos or send them to Joseph on WhatsApp.',
          },
        };
      }

      const tradeSlug = `trade-in-${data.year}-${data.make}-${data.model}`;
      for (const photo of photos) {
        try {
          const uploaded = await uploadCarPhotoToR2({
            bucket: deps.bucket,
            carSlug: tradeSlug,
            fileBuffer: photo.buffer,
            contentType: photo.mimeType,
            resizer: deps.resizer,
          });
          storedPhotoKeys.push(uploaded.r2Key);
        } catch {
          return {
            status: 400,
            body: {
              ok: false,
              error:
                'One of your photos could not be read as an image. Please check the files and try again.',
              fieldErrors: { photos: 'Please upload clear JPG, PNG, or WebP photos.' },
            },
          };
        }
      }
    }

    const inserted = await deps.db
      .insert(tradeIns)
      .values({
        name: data.name,
        phone: normalizedPhone,
        email: data.email || null,
        make: data.make,
        model: data.model,
        year: data.year,
        mileageKm: data.mileageKm,
        askingPrice: data.askingPrice,
        notes: data.notes || null,
        photoKeys: storedPhotoKeys,
        status: 'new',
      })
      .returning({ id: tradeIns.id });

    const settings = await getSafeSiteSettings(deps.db);
    const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
    const sendEmail = deps.sendEmail ?? sendDealerNotificationEmail;
    const emailResult = await sendEmail({
      subject: `Sell / trade-in offer: ${data.year} ${data.make} ${data.model} — ${data.name}`,
      heading: 'New Sell or Trade-In Valuation Request',
      intro: `A car owner submitted their vehicle details for valuation at ${settings.name}.`,
      replyTo: data.email || undefined,
      toEmail: settings.email,
      brandName: settings.name,
      dealerCity: settings.city,
      rows: [
        { label: 'Owner', value: data.name },
        { label: 'Phone', value: normalizedPhone },
        { label: 'Email', value: data.email || 'Not provided' },
        { label: 'Vehicle', value: `${data.year} ${data.make} ${data.model}` },
        { label: 'Mileage', value: formatMileage(data.mileageKm) },
        {
          label: 'Asking price',
          value: data.askingPrice ? formatPrice(data.askingPrice) : 'Open to valuation',
        },
        { label: 'Photos uploaded', value: `${storedPhotoKeys.length} photo(s) resized in R2` },
        { label: 'Notes', value: data.notes || 'None' },
      ],
    });

    return {
      status: 201,
      body: {
        ok: true,
        id: inserted[0]?.id,
        photoKeys: storedPhotoKeys,
        emailSent: emailResult.sent,
        confirmationMessage:
          `Asante for sending your car details. ${ownerFirst} will look over the notes and photos and call you within a few hours during opening times (${settings.hours.summary}) with a fair starting figure.`,
      },
    };
  } catch {
    return {
      status: 500,
      body: {
        ok: false,
        error:
          'We could not submit your car details just now. Please try again in a moment or send the details to us on WhatsApp.',
      },
    };
  }
}
