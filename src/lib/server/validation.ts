import 'server-only';
import { z } from 'zod';
import { isValidDateKey, parseSlot } from '@/lib/schedule';

const trimmed = (max: number) => z.string().trim().max(max);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(190)
  .pipe(z.email({ message: 'A valid email is required.' }));

export const phoneSchema = z
  .string()
  .trim()
  .max(40)
  .refine((v) => {
    const digits = v.replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15;
  }, 'A valid phone number is required.');

export const dateSchema = z.string().trim().refine(isValidDateKey, 'Invalid date (expected YYYY-MM-DD).');

export const timeSchema = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const parsed = parseSlot(v);
    if (!parsed) {
      ctx.addIssue({ code: 'custom', message: 'Invalid time.' });
      return z.NEVER;
    }
    return parsed;
  });

export const publicBookingSchema = z.object({
  firstName: trimmed(100).min(1, 'First name is required.'),
  lastName: trimmed(100).optional().default(''),
  email: emailSchema,
  /** required: the team calls/texts the customer on the day of service */
  phone: z.string({ error: 'Your mobile number is required.' }).trim().min(1, 'Your mobile number is required.').pipe(phoneSchema),
  address: trimmed(255).min(5, 'Service address is required.'),
  /** optional: only used to warn people outside Washington */
  zip: z.union([z.string().trim().regex(/^\d{5}$/, 'Please enter a valid 5-digit ZIP code.'), z.literal('')]).optional().default(''),
  notes: trimmed(2000).optional().default(''),
  packageId: trimmed(80).min(1, 'Please select a package.'),
  vehicleSize: trimmed(64).min(1, 'Please select a vehicle size.'),
  addons: z.array(trimmed(80)).max(30).optional().default([]),
  date: dateSchema,
  time: timeSchema,
  hasWaterAccess: z.boolean().optional().default(false),
  hasPowerAccess: z.boolean().optional().default(false),
  /** honeypot — must stay empty */
  website: z.string().optional().default(''),
});
export type PublicBookingInput = z.infer<typeof publicBookingSchema>;

export const appointmentStatuses = ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'] as const;
export type AppointmentStatus = (typeof appointmentStatuses)[number];

export const adminAppointmentCreateSchema = z.object({
  customerId: z.number().int().positive().optional().nullable(),
  firstName: trimmed(100).min(1, 'Nombre requerido.'),
  lastName: trimmed(100).optional().default(''),
  email: emailSchema,
  phone: z.union([phoneSchema, z.literal('')]).optional().default(''),
  address: trimmed(255).min(3, 'Dirección requerida.'),
  notes: trimmed(2000).optional().default(''),
  adminNotes: trimmed(2000).optional().default(''),
  packageId: z.number().int().positive(),
  vehicleSizeId: z.number().int().positive(),
  addonIds: z.array(z.number().int().positive()).max(30).optional().default([]),
  date: dateSchema,
  time: timeSchema,
  waterAccess: trimmed(80).optional().default(''),
  powerAccess: trimmed(80).optional().default(''),
  status: z.enum(['pending', 'confirmed']).default('confirmed'),
  /** total override (e.g. discount); null = computed */
  totalOverride: z.number().min(0).max(100000).optional().nullable(),
  sendEmail: z.boolean().optional().default(true),
  ignoreCapacity: z.boolean().optional().default(false),
});
export type AdminAppointmentCreateInput = z.infer<typeof adminAppointmentCreateSchema>;

export const adminAppointmentUpdateSchema = z.object({
  date: dateSchema.optional(),
  time: timeSchema.optional(),
  address: trimmed(255).min(3).optional(),
  notes: trimmed(2000).optional(),
  adminNotes: trimmed(2000).optional(),
  customerName: trimmed(200).min(1).optional(),
  customerEmail: emailSchema.optional(),
  customerPhone: z.union([phoneSchema, z.literal('')]).optional(),
  packageId: z.number().int().positive().optional(),
  vehicleSizeId: z.number().int().positive().optional(),
  addonIds: z.array(z.number().int().positive()).max(30).optional(),
  totalOverride: z.number().min(0).max(100000).optional().nullable(),
  status: z.enum(appointmentStatuses).optional(),
  notifyCustomer: z.boolean().optional().default(false),
  ignoreCapacity: z.boolean().optional().default(false),
});
export type AdminAppointmentUpdateInput = z.infer<typeof adminAppointmentUpdateSchema>;

const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9-_]+$/, 'Solo letras, números, guiones y guion bajo.');

export const vehicleSizeSchema = z.object({
  slug: slugSchema.optional(),
  name: trimmed(120).min(1, 'Nombre requerido.'),
  shortName: trimmed(60).optional().default(''),
  description: trimmed(255).optional().default(''),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
  active: z.boolean().optional().default(true),
});

const featureList = z.array(trimmed(300)).max(50);

export const packageSchema = z.object({
  slug: slugSchema.optional(),
  name: trimmed(160).min(1, 'Nombre requerido.'),
  description: trimmed(5000).optional().default(''),
  features: z.union([featureList, z.object({ exterior: featureList, interior: featureList })]).optional().default([]),
  durationLabel: trimmed(60).optional().default(''),
  durationMinutes: z.number().int().min(15).max(24 * 60),
  image: trimmed(255).optional().default(''),
  tag: trimmed(120).optional().default(''),
  featured: z.boolean().optional().default(false),
  category: z.string().trim().min(1).max(20).regex(/^[a-z0-9-]+$/, 'Categoría inválida.').optional().default('full'),
  active: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
  /** price by vehicle size id; null/undefined = not offered for that size */
  prices: z.record(z.string(), z.number().min(0).max(100000).nullable()).optional().default({}),
});

export const categorySchema = z.object({
  slug: z.string().trim().toLowerCase().min(1).max(20).regex(/^[a-z0-9-]+$/, 'Solo minúsculas, números y guiones (máx. 20).').optional(),
  name: trimmed(120).min(1, 'Nombre requerido.'),
  shortName: trimmed(60).optional().default(''),
  description: trimmed(255).optional().default(''),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
  active: z.boolean().optional().default(true),
});

export const addonSchema = z.object({
  slug: slugSchema.optional(),
  name: trimmed(160).min(1, 'Nombre requerido.'),
  description: trimmed(500).optional().default(''),
  price: z.number().min(0).max(100000),
  active: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
});

export const priceMatrixSchema = z.object({
  prices: z
    .array(
      z.object({
        packageId: z.number().int().positive(),
        vehicleSizeId: z.number().int().positive(),
        price: z.number().min(0).max(100000).nullable(),
      }),
    )
    .max(2000),
});

export const customerSchema = z.object({
  firstName: trimmed(100).min(1, 'Nombre requerido.'),
  lastName: trimmed(100).optional().default(''),
  email: emailSchema,
  phone: z.union([phoneSchema, z.literal('')]).optional().default(''),
  address: trimmed(255).optional().default(''),
  notes: trimmed(5000).optional().default(''),
});

export const settingsSchema = z.object({
  bookingCapacity: z.number().int().min(1).max(50),
  minLeadHours: z.number().min(0).max(240),
  maxDaysAhead: z.number().int().min(1).max(730),
  blockOverlapping: z.boolean(),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'La nueva contraseña debe tener al menos 8 caracteres.').max(200),
});

export function slugify(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 70) || 'item'
  );
}
