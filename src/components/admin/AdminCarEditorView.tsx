import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  GripVertical,
  Plus,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BODY_TYPES,
  CAR_STATUSES,
  CONDITION_TYPES,
  DRIVE_TYPES,
  FUEL_TYPES,
  TRANSMISSION_TYPES,
  type BodyType,
  type CarListingStatus,
  type ConditionType,
  type DriveType,
  type FuelType,
  type TransmissionType,
} from '../../lib/vehicle-constants';
import type { LiveCarRecord } from '../../server/admin-handlers';
import {
  createAdminCarApi,
  fetchAdminCar,
  updateAdminCarApi,
  uploadAdminPhotosApi,
} from '../../lib/admin-api';
import {
  generateCarSlug,
  type AdminCarSavePayload,
} from '../../lib/admin-schemas';
import { cn, formatMileage, formatPrice } from '../../lib/format';
import { getCarImageUrl } from '../../lib/images';
import { AppLink, useRouter } from '../../lib/router';
import { Button, Card, Input, Select, Skeleton, Textarea } from '../ui';

const STEPS = [
  { id: 0, label: 'Basics' },
  { id: 1, label: 'Photos' },
  { id: 2, label: 'Details' },
  { id: 3, label: 'Inspection' },
  { id: 4, label: 'Description' },
] as const;

const COMMON_FEATURES = [
  'Reverse camera',
  'Push to start',
  'Alloy wheels',
  'Leather seats',
  'Apple CarPlay / Android Auto',
  'Bluetooth hands-free',
  'Dual-zone climate control',
  'Cruise control',
  'Parking sensors',
  'Sunroof',
  'Roof rails',
  'Fog lights',
  'Steering audio controls',
  'Side steps',
  'Keyless entry',
  'ABS & traction control',
];

const INSPECTION_ITEMS = [
  { key: 'engine', label: 'Engine' },
  { key: 'gearbox', label: 'Gearbox' },
  { key: 'brakes', label: 'Brakes' },
  { key: 'suspension', label: 'Suspension' },
  { key: 'tyres', label: 'Tyres' },
  { key: 'electrics', label: 'Electrics' },
  { key: 'airConditioning', label: 'Air conditioning' },
  { key: 'accidentHistory', label: 'Accident history checked' },
  { key: 'ownershipDocuments', label: 'Ownership documents checked' },
] as const;

type InspectionBooleanKey = (typeof INSPECTION_ITEMS)[number]['key'];

interface EditorPhoto {
  r2Key: string;
  altText: string;
}

interface AdminCarEditorViewProps {
  carId: number | null;
  onSaved: () => void;
}

function getDefaultInspection() {
  return {
    engine: true,
    gearbox: true,
    brakes: true,
    suspension: true,
    tyres: true,
    electrics: true,
    airConditioning: true,
    accidentHistory: true,
    ownershipDocuments: true,
    inspectedBy: 'Mutai Motors Nakuru Workshop',
    inspectedAt: new Date().toISOString().slice(0, 10),
  };
}

export function AdminCarEditorView({ carId, onSaved }: AdminCarEditorViewProps) {
  const { navigate } = useRouter();
  const isEditing = carId !== null;

  const [step, setStep] = useState(0);
  const [loadingCar, setLoadingCar] = useState(isEditing);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Original pricing metadata when editing
  const [originalPrice, setOriginalPrice] = useState<number | null>(null);
  const [existingPreviousPrice, setExistingPreviousPrice] = useState<number | null>(null);
  const [clearPriceDrop, setClearPriceDrop] = useState(false);

  // Step 1: Basics
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear() - 5));
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [price, setPrice] = useState('');
  const [bodyType, setBodyType] = useState<BodyType>('SUV');
  const [condition, setCondition] = useState<ConditionType>('Foreign used');
  const [status, setStatus] = useState<CarListingStatus>('available');
  const [arrivalDate, setArrivalDate] = useState('');
  const [featured, setFeatured] = useState(false);

  // Step 2: Photos
  const [photos, setPhotos] = useState<EditorPhoto[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Step 3: Details
  const [mileageKm, setMileageKm] = useState('');
  const [engineCc, setEngineCc] = useState('2000');
  const [fuel, setFuel] = useState<FuelType>('Petrol');
  const [transmission, setTransmission] = useState<TransmissionType>('Automatic');
  const [drive, setDrive] = useState<DriveType>('2WD');
  const [colour, setColour] = useState('');
  const [registrationStatus, setRegistrationStatus] = useState('Unregistered — duty paid');
  const [features, setFeatures] = useState<string[]>([
    'Reverse camera',
    'Push to start',
    'Alloy wheels',
  ]);
  const [customFeature, setCustomFeature] = useState('');

  // Step 4: Inspection
  const [inspection, setInspection] = useState(getDefaultInspection);

  // Step 5: Description
  const [description, setDescription] = useState('');

  // Submit state
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Load existing car when editing
  useEffect(() => {
    if (!isEditing || carId === null) return;
    let active = true;

    const load = async () => {
      setLoadingCar(true);
      setLoadError(null);
      const res = await fetchAdminCar(carId);
      if (!active) return;
      setLoadingCar(false);

      if (!res.ok || !res.data?.car) {
        setLoadError(res.error ?? 'Could not load that car.');
        return;
      }

      const car: LiveCarRecord = res.data.car;
      setMake(car.make);
      setModel(car.model);
      setYear(String(car.year));
      setSlug(car.slug);
      setSlugManuallyEdited(true);
      setPrice(String(car.price));
      setOriginalPrice(car.price);
      setExistingPreviousPrice(car.previousPrice);
      setClearPriceDrop(false);
      setBodyType(car.bodyType);
      setCondition(car.condition);
      setStatus(car.status);
      setArrivalDate(car.arrivalDate ?? '');
      setFeatured(car.featured);
      setPhotos(car.images.map((img) => ({ r2Key: img.r2Key, altText: img.altText })));
      setMileageKm(String(car.mileageKm));
      setEngineCc(String(car.engineCc));
      setFuel(car.fuel);
      setTransmission(car.transmission);
      setDrive(car.drive);
      setColour(car.colour);
      setRegistrationStatus(car.registrationStatus);
      setFeatures(car.features);
      setInspection({
        engine: car.inspection.engine ?? car.inspection.engineAndGearbox ?? true,
        gearbox: car.inspection.gearbox ?? car.inspection.engineAndGearbox ?? true,
        brakes: car.inspection.brakes ?? car.inspection.suspensionAndBrakes ?? true,
        suspension: car.inspection.suspension ?? car.inspection.suspensionAndBrakes ?? true,
        tyres: car.inspection.tyres ?? car.inspection.tyresAndSpare ?? true,
        electrics: car.inspection.electrics ?? car.inspection.electricalAndLights ?? true,
        airConditioning: car.inspection.airConditioning ?? true,
        accidentHistory: car.inspection.accidentHistory ?? car.inspection.bodyAndPaint ?? true,
        ownershipDocuments:
          car.inspection.ownershipDocuments ?? car.inspection.logbookAndChassisMatch ?? true,
        inspectedBy: car.inspection.inspectedBy ?? 'Mutai Motors Nakuru Workshop',
        inspectedAt: car.inspection.inspectedAt ?? new Date().toISOString().slice(0, 10),
      });
      setDescription(car.description);
    };

    void load();
    return () => {
      active = false;
    };
  }, [isEditing, carId]);

  // Auto-generate slug from year + make + model when creating (until manually edited)
  useEffect(() => {
    if (slugManuallyEdited) return;
    if (!make.trim() && !model.trim()) {
      setSlug('');
      return;
    }
    setSlug(generateCarSlug(year || new Date().getFullYear(), make, model));
  }, [year, make, model, slugManuallyEdited]);

  const numericPrice = Number(price) || 0;
  const willTriggerPriceDrop =
    isEditing && originalPrice !== null && numericPrice > 0 && numericPrice < originalPrice && !clearPriceDrop;
  const hasExistingPriceDrop =
    isEditing && existingPreviousPrice !== null && originalPrice !== null && existingPreviousPrice > originalPrice;

  const handlePhotoFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setPhotoError(null);
    setUploadingPhotos(true);
    const targetSlug = slug.trim() || generateCarSlug(year || '2020', make || 'car', model || 'stock');
    const res = await uploadAdminPhotosApi(targetSlug, files);
    setUploadingPhotos(false);

    if (!res.ok || !res.data) {
      setPhotoError(res.error ?? 'Could not upload photos. Please try JPG, PNG, or WebP images.');
      return;
    }

    setPhotos((prev) => [
      ...prev,
      ...res.data!.images.map((img) => ({ r2Key: img.r2Key, altText: img.altText })),
    ]);
  };

  const movePhoto = (fromIndex: number, toIndex: number) => {
    setPhotos((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const toggleFeature = (item: string) => {
    setFeatures((prev) =>
      prev.includes(item) ? prev.filter((f) => f !== item) : [...prev, item],
    );
  };

  const addCustomFeature = () => {
    const trimmed = customFeature.trim();
    if (!trimmed) return;
    if (!features.includes(trimmed)) {
      setFeatures((prev) => [...prev, trimmed]);
    }
    setCustomFeature('');
  };

  const toggleInspectionItem = (key: InspectionBooleanKey) => {
    setInspection((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async () => {
    setSubmitError(null);
    setFieldErrors({});

    const payload: AdminCarSavePayload = {
      make: make.trim(),
      model: model.trim(),
      year: Number(year),
      slug: slug.trim() || generateCarSlug(Number(year) || 2020, make, model),
      price: Number(price),
      clearPriceDrop,
      mileageKm: Number(mileageKm),
      fuel,
      transmission,
      bodyType,
      engineCc: Number(engineCc),
      drive,
      colour: colour.trim(),
      condition,
      registrationStatus: registrationStatus.trim(),
      description: description.trim(),
      features,
      inspection,
      status,
      featured,
      arrivalDate: status === 'arriving' ? arrivalDate.trim() || null : null,
      images: photos.map((photo, idx) => ({
        r2Key: photo.r2Key,
        altText:
          photo.altText.trim() ||
          `${year} ${make} ${model} photo ${idx + 1}`.trim(),
      })),
    };

    // Quick client-side check before sending so we jump directly to the step with missing info
    const clientErrors: Record<string, string> = {};
    if (payload.make.length < 2) clientErrors.make = 'Please enter the car make (e.g. Toyota).';
    if (payload.model.length < 1) clientErrors.model = 'Please enter the car model.';
    if (!Number.isInteger(payload.year) || payload.year < 1990) {
      clientErrors.year = 'Please enter a valid year (1990 or newer).';
    }
    if (!Number.isInteger(payload.price) || payload.price < 100_000) {
      clientErrors.price = 'Please enter a price of at least KSh 100,000.';
    }
    if (!Number.isInteger(payload.mileageKm) || payload.mileageKm < 0) {
      clientErrors.mileageKm = 'Please enter the mileage in km.';
    }
    if (!Number.isInteger(payload.engineCc) || payload.engineCc < 0) {
      clientErrors.engineCc = 'Please enter the engine size in cc.';
    }
    if (payload.colour.length < 2) clientErrors.colour = 'Please enter the car colour.';
    if (payload.registrationStatus.length < 3) {
      clientErrors.registrationStatus = 'Please enter the registration status.';
    }
    if (payload.description.length < 12) {
      clientErrors.description = 'Please write a short description (at least 12 characters).';
    }

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setSubmitError('Please fill in the highlighted fields before saving.');
      if (clientErrors.make || clientErrors.model || clientErrors.year || clientErrors.price) {
        setStep(0);
      } else if (
        clientErrors.mileageKm ||
        clientErrors.engineCc ||
        clientErrors.colour ||
        clientErrors.registrationStatus
      ) {
        setStep(2);
      } else {
        setStep(4);
      }
      return;
    }

    setSaving(true);
    const res =
      isEditing && carId !== null
        ? await updateAdminCarApi(carId, payload)
        : await createAdminCarApi(payload);
    setSaving(false);

    if (!res.ok) {
      setSubmitError(res.error ?? 'Could not save the car. Please check your entries.');
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      return;
    }

    onSaved();
    navigate('/admin/cars');
  };

  const passedChecks = INSPECTION_ITEMS.filter((item) => inspection[item.key]).length;

  if (loadingCar) {
    return (
      <div className="space-y-4 max-w-3xl">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-12 w-full" />
        <Card className="p-6 space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </Card>
      </div>
    );
  }

  if (loadError) {
    return (
      <Card className="p-6 max-w-2xl space-y-4">
        <p className="text-sm text-signal font-medium">{loadError}</p>
        <AppLink href="/admin/cars" className="text-sm font-semibold text-midnight underline">
          Back to cars list
        </AppLink>
      </Card>
    );
  }

  return (
    <div className="space-y-5 max-w-3xl" data-testid="admin-car-editor">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <AppLink
            href="/admin/cars"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-midnight"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to cars</span>
          </AppLink>
          <h1 className="font-heading font-semibold text-2xl sm:text-3xl text-midnight tracking-[-0.02em] mt-1">
            {isEditing ? `Edit ${year} ${make} ${model}` : 'Add a new car'}
          </h1>
        </div>
      </div>

      {/* 5-step progress tabs */}
      <nav
        aria-label="Car form steps"
        className="grid grid-cols-5 gap-1.5 sm:gap-2"
        data-testid="car-editor-steps"
      >
        {STEPS.map((item) => {
          const active = step === item.id;
          const completed = step > item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setStep(item.id)}
              data-testid={`editor-step-tab-${item.id}`}
              className={cn(
                'flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 min-h-[48px] px-1.5 sm:px-2.5 rounded-[8px] border text-xs sm:text-sm font-medium transition-colors cursor-pointer',
                active
                  ? 'bg-midnight text-white border-midnight'
                  : completed
                    ? 'bg-surface text-midnight border-brass'
                    : 'bg-surface text-ink-secondary border-line hover:bg-bone',
              )}
            >
              <span
                className={cn(
                  'inline-flex items-center justify-center w-5 h-5 rounded-[4px] text-[11px] font-bold shrink-0',
                  active
                    ? 'bg-signal text-white'
                    : completed
                      ? 'bg-brass text-midnight'
                      : 'bg-bone text-ink-secondary',
                )}
              >
                {item.id + 1}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {submitError ? (
        <div
          role="alert"
          data-testid="car-editor-error"
          className="flex items-start gap-2.5 p-4 rounded-[8px] bg-signal/10 border border-signal/30 text-sm text-signal"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      ) : null}

      <Card className="p-5 sm:p-6 space-y-5">
        {/* STEP 1: BASICS */}
        {step === 0 ? (
          <div className="space-y-4" data-testid="editor-step-basics">
            <div>
              <h2 className="font-heading font-semibold text-lg text-midnight">
                1. Basic car details
              </h2>
              <p className="text-sm text-ink-secondary">
                Start with the car name, year, price, and current status.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                id="car-make"
                label="Make"
                value={make}
                onChange={(e) => setMake(e.target.value)}
                error={fieldErrors.make}
                placeholder="e.g. Toyota"
                className="min-h-[48px] text-base"
                required
              />
              <Input
                id="car-model"
                label="Model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                error={fieldErrors.model}
                placeholder="e.g. Harrier Premium"
                className="min-h-[48px] text-base"
                required
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                id="car-year"
                label="Year"
                type="number"
                inputMode="numeric"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                error={fieldErrors.year}
                min={1990}
                max={new Date().getFullYear() + 1}
                className="min-h-[48px] text-base"
                required
              />
              <Input
                id="car-price"
                label="Price (KSh)"
                type="number"
                inputMode="numeric"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                error={fieldErrors.price}
                placeholder="e.g. 3200000"
                className="min-h-[48px] text-base"
                required
              />
            </div>

            {numericPrice > 0 ? (
              <p className="text-sm text-ink-secondary -mt-1">
                Shown to buyers as:{' '}
                <strong className="text-signal tabular-nums">{formatPrice(numericPrice)}</strong>
              </p>
            ) : null}

            {/* Automatic price drop feedback */}
            {willTriggerPriceDrop && originalPrice ? (
              <div
                data-testid="price-drop-preview"
                className="flex items-start gap-2.5 p-3.5 rounded-[8px] bg-brass/15 border border-brass text-sm text-midnight"
              >
                <Tag className="w-5 h-5 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Price drop badge will appear automatically</p>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Old price {formatPrice(originalPrice)} will be crossed out next to{' '}
                    {formatPrice(numericPrice)}.
                  </p>
                </div>
              </div>
            ) : null}

            {hasExistingPriceDrop && existingPreviousPrice ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-[8px] bg-bone border border-line">
                <div className="text-sm">
                  <p className="font-medium text-midnight">
                    {clearPriceDrop
                      ? 'Price drop badge will be removed when you save'
                      : `Price drop badge active (old price: ${formatPrice(existingPreviousPrice)})`}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="editor-toggle-clear-price-drop"
                  onClick={() => setClearPriceDrop((prev) => !prev)}
                  className="min-h-[42px] px-3.5 rounded-[8px] border border-line bg-surface text-sm font-medium text-midnight hover:bg-bone cursor-pointer shrink-0"
                >
                  {clearPriceDrop ? 'Keep Price drop badge' : 'Remove Price drop badge'}
                </button>
              </div>
            ) : null}

            <div className="grid sm:grid-cols-2 gap-4">
              <Select
                id="car-body-type"
                label="Body type"
                value={bodyType}
                onChange={(e) => setBodyType(e.target.value as BodyType)}
                options={BODY_TYPES.map((bt) => ({ value: bt, label: bt }))}
                className="min-h-[48px] text-base"
              />

              <Select
                id="car-condition"
                label="Condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as ConditionType)}
                options={CONDITION_TYPES.map((cond) => ({ value: cond, label: cond }))}
                className="min-h-[48px] text-base"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Select
                id="car-status"
                label="Status"
                value={status}
                onChange={(e) => setStatus(e.target.value as CarListingStatus)}
                options={CAR_STATUSES.map((st) => ({
                  value: st,
                  label:
                    st === 'available'
                      ? 'Available'
                      : st === 'reserved'
                        ? 'Reserved'
                        : st === 'arriving'
                          ? 'Arriving soon'
                          : 'Sold',
                }))}
                className="min-h-[48px] text-base"
              />

              {status === 'arriving' ? (
                <Input
                  id="car-arrival-date"
                  label="Expected arrival date"
                  type="date"
                  value={arrivalDate}
                  onChange={(e) => setArrivalDate(e.target.value)}
                  className="min-h-[48px] text-base"
                />
              ) : (
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setFeatured((prev) => !prev)}
                    data-testid="editor-featured-toggle"
                    className={cn(
                      'w-full min-h-[48px] px-4 rounded-[8px] border text-sm font-medium flex items-center justify-between transition-colors cursor-pointer',
                      featured
                        ? 'bg-midnight text-white border-midnight'
                        : 'bg-bone text-midnight border-line',
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <Star
                        className={cn('w-4 h-4', featured ? 'fill-brass text-brass' : 'text-ink-secondary')}
                        aria-hidden="true"
                      />
                      <span>Show in Featured cars</span>
                    </span>
                    <span className="text-xs font-semibold uppercase">
                      {featured ? 'On' : 'Off'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            <Input
              id="car-slug"
              label="Website link (auto-filled)"
              value={slug}
              onChange={(e) => {
                setSlugManuallyEdited(true);
                setSlug(e.target.value);
              }}
              hint={`Public page: mutaimotors.co.ke/cars/${slug || 'year-make-model'}`}
              className="min-h-[48px] text-base"
            />
          </div>
        ) : null}

        {/* STEP 2: PHOTOS */}
        {step === 1 ? (
          <div className="space-y-4" data-testid="editor-step-photos">
            <div>
              <h2 className="font-heading font-semibold text-lg text-midnight">
                2. Car photos
              </h2>
              <p className="text-sm text-ink-secondary">
                Upload several photos at once from your phone or computer. The first photo is the
                main cover image.
              </p>
            </div>

            {/* Drag-and-drop & camera roll picker */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files?.length) {
                  void handlePhotoFiles(e.dataTransfer.files);
                }
              }}
              className={cn(
                'p-6 rounded-[8px] border-2 border-dashed text-center space-y-3 transition-colors',
                dragOver ? 'border-signal bg-signal/5' : 'border-line bg-bone',
              )}
            >
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-[8px] bg-surface border border-line text-midnight">
                {uploadingPhotos ? (
                  <Upload className="w-6 h-6 animate-pulse text-signal" aria-hidden="true" />
                ) : (
                  <Camera className="w-6 h-6 text-brass-dark" aria-hidden="true" />
                )}
              </div>

              <div className="space-y-1">
                <p className="font-medium text-midnight">
                  {uploadingPhotos
                    ? 'Resizing and saving photos...'
                    : 'Tap below to choose photos, or drag and drop them here'}
                </p>
                <p className="text-xs text-ink-secondary">
                  JPG, PNG, or WebP · automatically resized to fast-loading WebP images
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                data-testid="admin-photo-file-input"
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void handlePhotoFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
              />

              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={uploadingPhotos}
                onClick={() => fileInputRef.current?.click()}
                data-testid="admin-upload-photos-btn"
                className="min-h-[48px]"
              >
                {uploadingPhotos ? 'Uploading...' : 'Add photos from camera roll'}
              </Button>
            </div>

            {photoError ? (
              <div className="flex items-start gap-2 p-3.5 rounded-[8px] bg-signal/10 border border-signal/30 text-sm text-signal">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{photoError}</span>
              </div>
            ) : null}

            {/* Uploaded photo previews with drag-to-reorder + phone arrows + set cover + delete */}
            {photos.length > 0 ? (
              <div className="space-y-2.5">
                <p className="text-xs text-ink-secondary">
                  Drag photos to change their order, or use the arrows on your phone.
                </p>
                <div
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                  data-testid="admin-photos-grid"
                >
                  {photos.map((photo, index) => (
                    <div
                      key={`${photo.r2Key}-${index}`}
                      draggable
                      onDragStart={() => setDraggedIndex(index)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedIndex !== null && draggedIndex !== index) {
                          movePhoto(draggedIndex, index);
                        }
                        setDraggedIndex(null);
                      }}
                      onDragEnd={() => setDraggedIndex(null)}
                      className={cn(
                        'rounded-[8px] border bg-surface overflow-hidden',
                        index === 0 ? 'border-brass ring-1 ring-brass/40' : 'border-line',
                      )}
                    >
                      <div className="relative aspect-[4/3] bg-bone">
                        <img
                          src={getCarImageUrl(photo.r2Key, 400)}
                          alt={photo.altText || `Photo ${index + 1}`}
                          width={400}
                          height={300}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-2 left-2 flex items-center gap-1.5">
                          {index === 0 ? (
                            <span
                              data-testid="cover-photo-badge"
                              className="px-2.5 py-1 rounded-[6px] bg-midnight text-brass text-xs font-semibold"
                            >
                              Cover photo
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-[6px] bg-midnight/80 text-white text-xs font-medium tabular-nums">
                              #{index + 1}
                            </span>
                          )}
                        </div>
                        <span
                          className="absolute top-2 right-2 w-7 h-7 rounded-[6px] bg-midnight/70 text-white inline-flex items-center justify-center cursor-grab"
                          title="Drag to reorder"
                        >
                          <GripVertical className="w-4 h-4" aria-hidden="true" />
                        </span>
                      </div>

                      <div className="p-2.5 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => movePhoto(index, index - 1)}
                          aria-label="Move photo earlier"
                          className="min-h-[38px] px-2.5 rounded-[6px] border border-line bg-bone text-midnight disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={index === photos.length - 1}
                          onClick={() => movePhoto(index, index + 1)}
                          aria-label="Move photo later"
                          className="min-h-[38px] px-2.5 rounded-[6px] border border-line bg-bone text-midnight disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>

                        {index !== 0 ? (
                          <button
                            type="button"
                            onClick={() => movePhoto(index, 0)}
                            data-testid={`set-cover-${index}`}
                            className="min-h-[38px] px-2.5 rounded-[6px] border border-line bg-surface text-xs font-medium text-midnight hover:bg-bone cursor-pointer"
                          >
                            Set as cover
                          </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => removePhoto(index)}
                          aria-label={`Delete photo ${index + 1}`}
                          data-testid={`delete-photo-${index}`}
                          className="min-h-[38px] px-2.5 rounded-[6px] border border-signal/30 text-signal hover:bg-signal/10 ml-auto cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-ink-secondary">
                No photos added yet. You can add them now or come back to edit later.
              </p>
            )}
          </div>
        ) : null}

        {/* STEP 3: DETAILS */}
        {step === 2 ? (
          <div className="space-y-4" data-testid="editor-step-details">
            <div>
              <h2 className="font-heading font-semibold text-lg text-midnight">
                3. Car specifications &amp; features
              </h2>
              <p className="text-sm text-ink-secondary">
                Fill in the key details Kenyan buyers ask about first.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                id="car-mileage"
                label="Mileage (km)"
                type="number"
                inputMode="numeric"
                value={mileageKm}
                onChange={(e) => setMileageKm(e.target.value)}
                error={fieldErrors.mileageKm}
                placeholder="e.g. 68000"
                className="min-h-[48px] text-base"
                required
              />
              <Input
                id="car-engine"
                label="Engine size (cc)"
                type="number"
                inputMode="numeric"
                value={engineCc}
                onChange={(e) => setEngineCc(e.target.value)}
                error={fieldErrors.engineCc}
                placeholder="e.g. 2000"
                className="min-h-[48px] text-base"
                required
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <Select
                id="car-fuel"
                label="Fuel"
                value={fuel}
                onChange={(e) => setFuel(e.target.value as FuelType)}
                options={FUEL_TYPES.map((f) => ({ value: f, label: f }))}
                className="min-h-[48px] text-base"
              />

              <Select
                id="car-transmission"
                label="Transmission"
                value={transmission}
                onChange={(e) => setTransmission(e.target.value as TransmissionType)}
                options={TRANSMISSION_TYPES.map((t) => ({ value: t, label: t }))}
                className="min-h-[48px] text-base"
              />

              <Select
                id="car-drive"
                label="Drive"
                value={drive}
                onChange={(e) => setDrive(e.target.value as DriveType)}
                options={DRIVE_TYPES.map((d) => ({ value: d, label: d }))}
                className="min-h-[48px] text-base"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                id="car-colour"
                label="Colour"
                value={colour}
                onChange={(e) => setColour(e.target.value)}
                error={fieldErrors.colour}
                placeholder="e.g. Pearl White"
                className="min-h-[48px] text-base"
                required
              />
              <Input
                id="car-registration"
                label="Registration status"
                value={registrationStatus}
                onChange={(e) => setRegistrationStatus(e.target.value)}
                error={fieldErrors.registrationStatus}
                placeholder="e.g. Unregistered — duty paid"
                className="min-h-[48px] text-base"
                required
              />
            </div>

            {/* Features selector */}
            <div className="pt-2 space-y-3">
              <p className="text-sm font-medium text-midnight">Features included</p>
              <div className="flex flex-wrap gap-2">
                {COMMON_FEATURES.map((feat) => {
                  const selected = features.includes(feat);
                  return (
                    <button
                      key={feat}
                      type="button"
                      onClick={() => toggleFeature(feat)}
                      className={cn(
                        'min-h-[40px] px-3 rounded-[8px] border text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer',
                        selected
                          ? 'bg-midnight text-white border-midnight'
                          : 'bg-bone text-midnight border-line hover:bg-surface',
                      )}
                    >
                      {selected ? <Check className="w-3.5 h-3.5 text-brass" aria-hidden="true" /> : null}
                      <span>{feat}</span>
                    </button>
                  );
                })}
              </div>

              {/* Any custom features added */}
              {features.filter((f) => !COMMON_FEATURES.includes(f)).length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {features
                    .filter((f) => !COMMON_FEATURES.includes(f))
                    .map((custom) => (
                      <span
                        key={custom}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-midnight text-white text-sm"
                      >
                        <span>{custom}</span>
                        <button
                          type="button"
                          onClick={() => toggleFeature(custom)}
                          aria-label={`Remove ${custom}`}
                          className="hover:text-brass cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                </div>
              ) : null}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={customFeature}
                  onChange={(e) => setCustomFeature(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomFeature();
                    }
                  }}
                  placeholder="Add another feature (e.g. Bull bar)"
                  className="flex-1 min-h-[46px] px-3.5 rounded-[8px] bg-surface border border-line text-base text-midnight placeholder:text-[#5B6472] focus:outline-none focus:border-midnight"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={addCustomFeature}
                  className="min-h-[46px]"
                >
                  Add
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {/* STEP 4: INSPECTION */}
        {step === 3 ? (
          <div className="space-y-4" data-testid="editor-step-inspection">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-heading font-semibold text-lg text-midnight">
                  4. Inspection checklist
                </h2>
                <p className="text-sm text-ink-secondary">
                  Tick every item checked before listing the car.
                </p>
              </div>
              <span className="text-sm font-semibold text-midnight tabular-nums shrink-0">
                {passedChecks} / {INSPECTION_ITEMS.length} checked
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              {INSPECTION_ITEMS.map((item) => {
                const checked = inspection[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleInspectionItem(item.key)}
                    aria-pressed={checked}
                    data-testid={`inspection-toggle-${item.key}`}
                    className={cn(
                      'min-h-[52px] px-4 rounded-[8px] border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer',
                      checked
                        ? 'bg-emerald-50/70 border-emerald-300 text-midnight'
                        : 'bg-bone border-line text-ink-secondary',
                    )}
                  >
                    <span className="text-sm font-medium">{item.label}</span>
                    <span
                      className={cn(
                        'w-6 h-6 rounded-[6px] inline-flex items-center justify-center shrink-0',
                        checked ? 'bg-emerald-700 text-white' : 'bg-surface border border-line',
                      )}
                    >
                      {checked ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <Input
                id="inspected-by"
                label="Inspected by"
                value={inspection.inspectedBy}
                onChange={(e) =>
                  setInspection((prev) => ({ ...prev, inspectedBy: e.target.value }))
                }
                placeholder="Mutai Motors Nakuru Workshop"
                className="min-h-[48px] text-base"
              />
              <Input
                id="inspected-at"
                label="Inspection date"
                type="date"
                value={inspection.inspectedAt}
                onChange={(e) =>
                  setInspection((prev) => ({ ...prev, inspectedAt: e.target.value }))
                }
                className="min-h-[48px] text-base"
              />
            </div>
          </div>
        ) : null}

        {/* STEP 5: DESCRIPTION & REVIEW */}
        {step === 4 ? (
          <div className="space-y-5" data-testid="editor-step-description">
            <div>
              <h2 className="font-heading font-semibold text-lg text-midnight">
                5. Description &amp; save
              </h2>
              <p className="text-sm text-ink-secondary">
                Write a clear, honest note about the car&apos;s condition, tyres, service history,
                and what makes it a good buy.
              </p>
            </div>

            <Textarea
              id="car-description"
              label="Car description"
              rows={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              error={fieldErrors.description}
              placeholder="Clean import, fresh tyres, original paint, verified logbook ready for transfer in Nakuru..."
              className="text-base"
              required
            />

            {/* Quick summary before publishing */}
            <div className="p-4 rounded-[8px] bg-bone border border-line space-y-2 text-sm">
              <p className="font-heading font-semibold text-midnight">Summary before saving</p>
              <dl className="grid grid-cols-2 gap-y-1.5 gap-x-4 text-xs sm:text-sm">
                <dt className="text-ink-secondary">Car</dt>
                <dd className="font-medium text-midnight">
                  {year || '—'} {make || '—'} {model || '—'}
                </dd>
                <dt className="text-ink-secondary">Price</dt>
                <dd className="font-semibold text-signal tabular-nums">
                  {numericPrice > 0 ? formatPrice(numericPrice) : '—'}
                </dd>
                <dt className="text-ink-secondary">Mileage</dt>
                <dd className="text-midnight tabular-nums">
                  {mileageKm ? formatMileage(Number(mileageKm)) : '—'}
                </dd>
                <dt className="text-ink-secondary">Photos</dt>
                <dd className="text-midnight tabular-nums">{photos.length} uploaded</dd>
                <dt className="text-ink-secondary">Inspection</dt>
                <dd className="text-midnight tabular-nums">
                  {passedChecks} of {INSPECTION_ITEMS.length} passed
                </dd>
              </dl>
            </div>
          </div>
        ) : null}

        {/* Step Footer Controls */}
        <div className="pt-4 border-t border-line flex items-center justify-between gap-3">
          {step > 0 ? (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="min-h-[48px]"
            >
              Previous
            </Button>
          ) : (
            <AppLink
              href="/admin/cars"
              className="inline-flex items-center justify-center min-h-[48px] px-4 rounded-[8px] border border-line text-sm font-medium text-midnight hover:bg-bone"
            >
              Cancel
            </AppLink>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            {isEditing && step < STEPS.length - 1 && (
              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={saving}
                onClick={() => void handleSave()}
                data-testid="editor-save-car-btn"
                className="min-h-[48px]"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </Button>
            )}

            {step < STEPS.length - 1 ? (
              <Button
                type="button"
                variant={isEditing ? 'secondary' : 'primary'}
                size="lg"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
                data-testid="editor-next-step-btn"
                className="min-h-[48px]"
              >
                Next: {STEPS[step + 1].label}
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={saving}
                onClick={() => void handleSave()}
                data-testid="editor-save-car-btn"
                className="min-h-[50px] px-6 text-base"
              >
                {saving ? 'Saving car...' : isEditing ? 'Save changes' : 'Publish car'}
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
