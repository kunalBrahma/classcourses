import { z } from "zod";
import prisma from "../config/prisma";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";
import { decryptSecret, encryptSecret, maskSecret } from "../utils/crypto";
import { LOGIN_DEFAULTS, REQUEST_LIMIT_NAMES, REQUEST_LIMITS } from "../config/limits";

// Admin-editable app configuration, stored one row per group in `Setting`.
// Resolution order for every group: database row → env fallback → defaults.
//
// To add a group: add a schema + entry to SETTINGS below. Secret fields are
// encrypted at rest, masked in every API response, and a blank value on save
// keeps the stored secret. See CLAUDE.md → "Settings".

const optionalUrl = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().trim().url().nullable().default(null)
);
const optionalText = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().trim().nullable().default(null)
);

// ---- Group schemas (the complete, stored shape) ----

export const quizSettingsSchema = z.object({
  questionsPerQuiz: z.coerce.number().int().min(1).max(50),
  secondsPerQuestion: z.coerce.number().int().min(3).max(300),
  passMark: z.coerce.number().int().min(1),
  dailyLimit: z.coerce.number().int().min(1).max(1000),
  // Every chapter gets a quiz of random quiz-marked MCQs (custom quizzes are extra).
  autoChapterQuizzes: z.boolean().default(true),
});

export const coinSettingsSchema = z.object({
  perPass: z.coerce.number().int().min(0).max(100000),
  coinValuePaise: z.coerce.number().int().min(0).max(100000),
  maxDiscountPercent: z.coerce.number().int().min(0).max(100),
  // Which passes earn coins (client decision PENDING — task.md). Guards
  // against farming coins by re-passing the same easy chapter.
  awardRule: z.enum(["firstPassPerChapter", "firstPassPerChapterPerDay", "everyPass"]).default("firstPassPerChapter"),
  // Coins expire this many days after they are credited (client: 90). A change
  // applies to coins credited afterwards; earlier coins keep their date.
  validityDays: z.coerce.number().int().min(1).max(3650).default(90),
});

export const socialSettingsSchema = z.object({
  youtube: optionalUrl,
  linkedin: optionalUrl,
  twitter: optionalUrl,
  facebook: optionalUrl,
  instagram: optionalUrl,
});

// WhatsApp support (27 Nov 2026, the owner's request; replaces the earlier
// "email only" rule): off while the number is empty. Stored as digits with
// the country code ("919876543210"); a plain 10-digit Indian mobile gets 91.
export const whatsappNumberSchema = z
  .union([z.literal(""), z.null(), z.string()])
  .transform((v) => {
    if (!v) return null;
    // A pasted wa.me link works too
    const number = /^(?:https?:\/\/)?(?:www\.)?wa\.me\/\+?(\d+)/i.exec(v.trim())?.[1] ?? v;
    const digits = number.replace(/[\s()+-]/g, "").replace(/^00/, "");
    return /^[6-9]\d{9}$/.test(digits) ? `91${digits}` : digits.replace(/^0(?=[6-9]\d{9}$)/, "91");
  })
  .refine((v) => v === null || /^[1-9]\d{9,14}$/.test(v), "Enter a WhatsApp number with country code, e.g. +91 98765 43210");

// Telegram support (27 Dec 2026): stored as a full https://t.me/… link, null =
// hidden. "@name", "name" and "t.me/name" are accepted; so are invite links
// (t.me/+code, t.me/joinchat/code).
export const telegramUrlSchema = z
  .union([z.null(), z.string()])
  .transform((v) => {
    const text = v?.trim();
    if (!text) return null;
    const path = text.replace(/^(?:https?:\/\/)?(?:www\.)?(?:t|telegram)\.me\//i, "").replace(/^@/, "").replace(/\/+$/, "");
    return `https://t.me/${path}`;
  })
  .refine(
    (v) => v === null || /^https:\/\/t\.me\/(?:[a-z]\w{3,31}|\+[\w-]{8,64}|joinchat\/[\w-]{8,64})$/i.test(v),
    "Enter a Telegram link or username, e.g. https://t.me/classcourse or @classcourse"
  );

// The client's support bot (27 Dec 2026), used until the admin changes or clears it
const DEFAULT_TELEGRAM_URL = "https://t.me/MyClassCourseHelplineBot";

export const contactSettingsSchema = z.object({
  email: z.string().trim().email(),
  whatsappNumber: whatsappNumberSchema.default(null),
  // Filled in for the student when WhatsApp opens; they can change it
  whatsappMessage: z.string().trim().max(300).default("Hello Class Course, I need help with "),
  telegramUrl: telegramUrlSchema.default(DEFAULT_TELEGRAM_URL),
  // The round support button at the bottom corner of every page (when WhatsApp
  // or Telegram is set); it opens both. The name is from before Telegram.
  whatsappFloating: z.boolean().default(true),
});

// Who runs the site and the Grievance Officer, shown in the footer, About and the
// policy pages (client requirements of 6 Nov 2026). The designation is
// "Founder, Class Course": never "CEO".
export const operatorSettingsSchema = z.object({
  operatorLine: z.string().trim().min(1).max(200),
  address: z.string().trim().min(1).max(300),
  grievanceName: z.string().trim().min(1).max(120),
  grievanceDesignation: z.string().trim().min(1).max(120),
  grievanceEmail: z.string().trim().email(),
  // Complaint service targets quoted on the Helpline and in the policies
  replyWithinHours: z.coerce.number().int().min(1).max(720),
  resolveWithinDays: z.coerce.number().int().min(1).max(90),
});

// Every rate limit and the failed sign-in rule (src/config/limits.ts).
// Request limits are `<name>Limit` + `<name>WindowMinutes`.
const count = (max: number) => z.coerce.number().int().min(1).max(max);
export const securitySettingsSchema = z.object({
  ...Object.fromEntries(
    REQUEST_LIMIT_NAMES.flatMap((name) => [
      [`${name}Limit`, count(100_000)],
      [`${name}WindowMinutes`, count(1440)],
    ])
  ),
  loginAccountMax: z.coerce.number().int().min(3).max(50),
  loginIpMax: z.coerce.number().int().min(5).max(1000),
  loginWindowMinutes: count(1440),
  loginLockMinutes: count(1440),
  loginLockMaxHours: count(168),
  adminLoginMax: z.coerce.number().int().min(3).max(50),
  adminLockMaxMinutes: count(1440),
}) as unknown as z.ZodType<SecuritySettings, z.ZodTypeDef, unknown>;

export type SecuritySettings = {
  [K in (typeof REQUEST_LIMIT_NAMES)[number] as `${K}Limit` | `${K}WindowMinutes`]: number;
} & typeof LOGIN_DEFAULTS;

export const securityDefaults = (): SecuritySettings =>
  ({
    ...Object.fromEntries(
      REQUEST_LIMIT_NAMES.flatMap((name) => [
        [`${name}Limit`, REQUEST_LIMITS[name].limit],
        [`${name}WindowMinutes`, REQUEST_LIMITS[name].windowMinutes],
      ])
    ),
    ...LOGIN_DEFAULTS,
  }) as SecuritySettings;

// Parent / guardian consent for students under 18 (client requirements of
// 6 Nov 2026; the client's lawyer confirms the rules, so it's a setting).
// Refer and Earn (client requirements of 6 Nov 2026): off, with no coins, until
// the Founder sets it up. Coins follow the same 90-day expiry as all coins.
export const referralSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  // To the student who shared the link, once the friend verifies their email
  coinsPerReferral: z.coerce.number().int().min(0).max(1000).default(0),
  // Welcome coins for the new friend (0 = none)
  friendCoins: z.coerce.number().int().min(0).max(1000).default(0),
  // Rewards per inviter per day; more wait for the Founder ("never unlimited")
  dailyLimit: z.coerce.number().int().min(1).max(100).default(5),
  // Sign-ups through one inviter from the same network or device in 30 days before they wait for review
  sameNetworkLimit: z.coerce.number().int().min(1).max(50).default(3),
});

export const consentSettingsSchema = z.object({
  // Under-18 students need a parent's consent before quizzes, coins and purchases
  required: z.boolean().default(true),
  // How long the emailed link works
  linkValidDays: z.coerce.number().int().min(1).max(30).default(7),
});

export const siteSettingsSchema = z.object({
  name: z.string().trim().min(1).max(100),
  frontendUrl: z.string().trim().url(),
});

export const storageSettingsSchema = z.object({
  endpoint: z
    .string()
    .trim()
    .url("Endpoint must be a URL, e.g. https://<account-id>.r2.cloudflarestorage.com")
    .transform((v) => v.replace(/\/$/, "")),
  accessKeyId: z.string().trim().min(1, "Access key ID is required"),
  secretAccessKey: z
    .string({ invalid_type_error: "Secret access key is required", required_error: "Secret access key is required" })
    .min(1, "Secret access key is required"),
  bucket: z.string().trim().min(3, "Bucket name is required").max(63),
  // Holds premium notes. Paid notes can't be published while this is unset.
  privateBucket: optionalText,
  publicUrl: optionalUrl.transform((v) => (v ? v.replace(/\/$/, "") : v)),
  signedUrlTtlSeconds: z.coerce.number().int().min(60).max(604800).default(300),
});

export const smtpSettingsSchema = z.object({
  host: z.string().trim().min(1, "SMTP host is required"),
  port: z.coerce.number().int().min(1).max(65535).default(587),
  // true = implicit TLS (usually port 465); false = STARTTLS upgrade (587)
  secure: z.boolean().default(false),
  user: optionalText,
  password: z.string().nullable().default(null),
  fromName: z.string().trim().min(1).max(100).default("Class Course"),
  fromEmail: z.string().trim().email("From email must be a valid email"),
  replyTo: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().email().nullable().default(null)
  ),
});

export const razorpaySettingsSchema = z.object({
  keyId: z
    .string()
    .trim()
    .regex(/^rzp_(test|live)_[A-Za-z0-9]+$/, "Key ID looks like rzp_test_… or rzp_live_…"),
  keySecret: z
    .string({ invalid_type_error: "Key secret is required", required_error: "Key secret is required" })
    .min(1, "Key secret is required"),
  // From Razorpay Dashboard → Webhooks. Needed to accept webhook events.
  webhookSecret: z.string().nullable().default(null),
});

// Cashfree Payments (client requirements of 6 Nov 2026: the payment gateway at
// launch). App ID + Secret key from the Cashfree dashboard (Developers → API
// keys). The secret also signs webhooks. Kept encrypted, never sent to a browser.
export const cashfreeSettingsSchema = z.object({
  appId: z.string().trim().min(3, "App ID is required").max(200),
  secretKey: z
    .string({ invalid_type_error: "Secret key is required", required_error: "Secret key is required" })
    .min(1, "Secret key is required"),
  // Test with "sandbox" keys first; switch to "production" with live keys.
  environment: z.enum(["sandbox", "production"]).default("sandbox"),
});

// Which gateway new orders use. Orders already made keep their own.
export const paymentsSettingsSchema = z.object({
  provider: z.enum(["cashfree", "razorpay"]).default("cashfree"),
});

export type QuizSettings = z.infer<typeof quizSettingsSchema>;
export type CoinSettings = z.infer<typeof coinSettingsSchema>;
// Google AdSense (Ads Manager, 1 Dec 2026). The site puts the verification
// script + meta in every page's <head> and serves /ads.txt from these. Ads are
// always non-personalised and tagged for children (frontend/src/components/ads).
export const adsenseSettingsSchema = z.object({
  publisherId: z.string().trim().regex(/^ca-pub-\d{10,20}$/, "Use the publisher ID from AdSense, like ca-pub-1234567890123456"),
  // The exact ads.txt line(s) AdSense gives you
  adsTxt: z.string().trim().min(1).max(2000),
  // The AdSense script + meta tag in every page's <head> (needed to verify the site)
  verification: z.boolean(),
  // A one-time note to students that the site shows non-personalised ads
  showNotice: z.boolean(),
});
export type AdsenseSettings = z.infer<typeof adsenseSettingsSchema>;

export type SocialSettings = z.infer<typeof socialSettingsSchema>;
export type ContactSettings = z.infer<typeof contactSettingsSchema>;
export type SiteSettings = z.infer<typeof siteSettingsSchema>;
export type OperatorSettings = z.infer<typeof operatorSettingsSchema>;
export type StorageSettings = z.infer<typeof storageSettingsSchema>;
export type SmtpSettings = z.infer<typeof smtpSettingsSchema>;
export type RazorpaySettings = z.infer<typeof razorpaySettingsSchema>;
export type CashfreeSettings = z.infer<typeof cashfreeSettingsSchema>;
export type ConsentSettings = z.infer<typeof consentSettingsSchema>;
export type ReferralSettings = z.infer<typeof referralSettingsSchema>;
export type PaymentsSettings = z.infer<typeof paymentsSettingsSchema>;

interface SettingDefinition<T extends Record<string, unknown>> {
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  // Used when there is no database row and no env fallback. null = "not configured".
  defaults: () => T | null;
  fromEnv?: () => T | null;
  secretFields: (keyof T & string)[];
  // Changing the identity field (e.g. access key ID) requires re-entering its secret.
  secretBoundTo?: Partial<Record<keyof T & string, keyof T & string>>;
  // Editable through the generic PUT /api/admin/settings/:key route.
  // Groups needing a live connection test have dedicated routes instead.
  genericAdminEdit: boolean;
  // Included in GET /api/settings/public (never for groups with secrets).
  isPublic: boolean;
}

const SETTINGS = {
  quiz: {
    schema: quizSettingsSchema,
    defaults: () => ({ questionsPerQuiz: 10, secondsPerQuestion: 10, passMark: 7, dailyLimit: 10, autoChapterQuizzes: true }),
    secretFields: [],
    genericAdminEdit: true,
    isPublic: true,
  } satisfies SettingDefinition<QuizSettings>,

  // Client decision PENDING — these are the agreed placeholder defaults.
  coins: {
    schema: coinSettingsSchema,
    defaults: () => ({
      perPass: 10,
      coinValuePaise: 10,
      maxDiscountPercent: 50,
      awardRule: "firstPassPerChapter" as const,
      validityDays: 90,
    }),
    secretFields: [],
    genericAdminEdit: true,
    isPublic: true,
  } satisfies SettingDefinition<CoinSettings>,

  social: {
    schema: socialSettingsSchema,
    defaults: () => ({
      youtube: "https://yt.openinapp.co/classcourse",
      linkedin: "https://linkedin.openinapp.co/classcourse",
      twitter: "https://twtr.openinapp.co/classcourse",
      facebook: "https://fb.openinapp.co/classcourse",
      instagram: "https://insta.openinapp.co/classcourse",
    }),
    secretFields: [],
    genericAdminEdit: true,
    isPublic: true,
  } satisfies SettingDefinition<SocialSettings>,

  contact: {
    schema: contactSettingsSchema,
    defaults: () => ({ email: "about.classcourse@gmail.com", whatsappNumber: null, whatsappMessage: "Hello Class Course, I need help with ", telegramUrl: DEFAULT_TELEGRAM_URL, whatsappFloating: true }),
    secretFields: [],
    genericAdminEdit: true,
    isPublic: true,
  } satisfies SettingDefinition<ContactSettings>,

  operator: {
    schema: operatorSettingsSchema,
    defaults: () => ({
      operatorLine: "Class Course, managed by Mr. Ajaharul Ahmed, Founder",
      address: "Rangaloo, Nagaon, Assam, 782427",
      grievanceName: "Mr. Ajaharul Ahmed",
      grievanceDesignation: "Founder, Class Course",
      grievanceEmail: "mrajaharulahmed.business@gmail.com",
      replyWithinHours: 48,
      resolveWithinDays: 7,
    }),
    secretFields: [],
    genericAdminEdit: true,
    isPublic: true,
  } satisfies SettingDefinition<OperatorSettings>,

  security: {
    schema: securitySettingsSchema,
    defaults: securityDefaults,
    secretFields: [],
    genericAdminEdit: true,
    isPublic: false,
  } satisfies SettingDefinition<SecuritySettings>,

  site: {
    schema: siteSettingsSchema,
    defaults: () => ({ name: "Class Course", frontendUrl: env.FRONTEND_URL }),
    secretFields: [],
    genericAdminEdit: true,
    isPublic: true,
  } satisfies SettingDefinition<SiteSettings>,

  storage: {
    schema: storageSettingsSchema,
    defaults: () => null,
    fromEnv: () =>
      env.R2_ENDPOINT && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET_NAME
        ? storageSettingsSchema.parse({
            endpoint: env.R2_ENDPOINT,
            accessKeyId: env.R2_ACCESS_KEY_ID,
            secretAccessKey: env.R2_SECRET_ACCESS_KEY,
            bucket: env.R2_BUCKET_NAME,
            privateBucket: env.R2_PRIVATE_BUCKET_NAME,
            publicUrl: env.R2_PUBLIC_URL,
          })
        : null,
    secretFields: ["secretAccessKey"],
    secretBoundTo: { secretAccessKey: "accessKeyId" },
    genericAdminEdit: false,
    isPublic: false,
  } satisfies SettingDefinition<StorageSettings>,

  smtp: {
    schema: smtpSettingsSchema,
    defaults: () => null,
    fromEnv: () =>
      env.SMTP_HOST && env.SMTP_FROM_EMAIL
        ? smtpSettingsSchema.parse({
            host: env.SMTP_HOST,
            port: env.SMTP_PORT,
            secure: env.SMTP_SECURE,
            user: env.SMTP_USER,
            password: env.SMTP_PASS ?? null,
            fromName: env.SMTP_FROM_NAME,
            fromEmail: env.SMTP_FROM_EMAIL,
          })
        : null,
    secretFields: ["password"],
    secretBoundTo: { password: "user" },
    genericAdminEdit: false,
    isPublic: false,
  } satisfies SettingDefinition<SmtpSettings>,

  razorpay: {
    schema: razorpaySettingsSchema,
    defaults: () => null,
    fromEnv: () =>
      env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET
        ? razorpaySettingsSchema.parse({
            keyId: env.RAZORPAY_KEY_ID,
            keySecret: env.RAZORPAY_KEY_SECRET,
            webhookSecret: env.RAZORPAY_WEBHOOK_SECRET ?? null,
          })
        : null,
    secretFields: ["keySecret", "webhookSecret"],
    secretBoundTo: { keySecret: "keyId" },
    genericAdminEdit: false,
    isPublic: false,
  } satisfies SettingDefinition<RazorpaySettings>,

  cashfree: {
    schema: cashfreeSettingsSchema,
    defaults: () => null,
    fromEnv: () =>
      env.CASHFREE_APP_ID && env.CASHFREE_SECRET_KEY
        ? cashfreeSettingsSchema.parse({ appId: env.CASHFREE_APP_ID, secretKey: env.CASHFREE_SECRET_KEY, environment: env.CASHFREE_ENV })
        : null,
    secretFields: ["secretKey"],
    secretBoundTo: { secretKey: "appId" },
    // Saved through /settings/cashfree, which checks the keys with Cashfree first
    genericAdminEdit: false,
    isPublic: false,
  } satisfies SettingDefinition<CashfreeSettings>,

  referral: {
    schema: referralSettingsSchema,
    defaults: () => ({ enabled: false, coinsPerReferral: 0, friendCoins: 0, dailyLimit: 5, sameNetworkLimit: 3 }),
    secretFields: [],
    genericAdminEdit: true,
    // The site shows the menu item and the coins on offer
    isPublic: true,
  } satisfies SettingDefinition<ReferralSettings>,

  adsense: {
    schema: adsenseSettingsSchema,
    defaults: () => ({
      publisherId: "ca-pub-9825411629751712",
      adsTxt: "google.com, pub-9825411629751712, DIRECT, f08c47fec0942fa0",
      verification: true,
      showNotice: true,
    }),
    secretFields: [],
    genericAdminEdit: true,
    // The site's <head> tags and /ads.txt read it
    isPublic: true,
  } satisfies SettingDefinition<AdsenseSettings>,

  consent: {
    schema: consentSettingsSchema,
    defaults: () => ({ required: true, linkValidDays: 7 }),
    secretFields: [],
    genericAdminEdit: true,
    isPublic: false,
  } satisfies SettingDefinition<ConsentSettings>,

  payments: {
    schema: paymentsSettingsSchema,
    defaults: () => ({ provider: "cashfree" as const }),
    secretFields: [],
    genericAdminEdit: true,
    isPublic: false,
  } satisfies SettingDefinition<PaymentsSettings>,
};

type Settings = typeof SETTINGS;
export type SettingKey = keyof Settings;
export type SettingValue<K extends SettingKey> = z.infer<Settings[K]["schema"]>;
export type SettingSource = "database" | "env" | "default" | "none";

export const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[];

export const isSettingKey = (key: string): key is SettingKey => key in SETTINGS;

const definition = <K extends SettingKey>(key: K) =>
  SETTINGS[key] as unknown as SettingDefinition<Record<string, unknown>>;

export const isGenericAdminEditable = (key: SettingKey) => definition(key).genericAdminEdit;

// ---- Resolution + cache ----

interface Resolved<K extends SettingKey> {
  value: SettingValue<K> | null;
  source: SettingSource;
}

// Single-process cache; cleared on every save/reset.
const cache = new Map<SettingKey, Resolved<SettingKey>>();

const decryptFields = (key: SettingKey, stored: Record<string, unknown>) => {
  const out = { ...stored };
  for (const field of definition(key).secretFields) {
    const raw = out[field];
    out[field] = typeof raw === "string" && raw.length > 0 ? decryptSecret(raw) : null;
  }
  return out;
};

export const getSettingWithSource = async <K extends SettingKey>(key: K): Promise<Resolved<K>> => {
  const hit = cache.get(key);
  if (hit) return hit as Resolved<K>;

  const def = definition(key);
  let resolved: Resolved<K>;

  const row = await prisma.setting.findUnique({ where: { key } });
  if (row) {
    // Merge over defaults so fields added after the row was saved get a value.
    const merged = { ...(def.defaults() ?? {}), ...decryptFields(key, row.value as Record<string, unknown>) };
    resolved = { value: def.schema.parse(merged) as SettingValue<K>, source: "database" };
  } else {
    const fromEnv = def.fromEnv?.() ?? null;
    if (fromEnv) {
      resolved = { value: fromEnv as SettingValue<K>, source: "env" };
    } else {
      const defaults = def.defaults();
      resolved = { value: defaults as SettingValue<K> | null, source: defaults ? "default" : "none" };
    }
  }

  cache.set(key, resolved);
  return resolved;
};

export const getSetting = async <K extends SettingKey>(key: K): Promise<SettingValue<K> | null> =>
  (await getSettingWithSource(key)).value;

// Like getSetting, but for groups that always have defaults.
export const requireSetting = async <K extends SettingKey>(key: K): Promise<SettingValue<K>> => {
  const value = await getSetting(key);
  if (!value) {
    throw new AppError(503, `The "${key}" setting is not configured`);
  }
  return value;
};

// ---- Building a candidate value from admin input ----

// Merges a (possibly partial) admin submission over the current value and
// validates it. Blank/missing secrets keep the stored secret — unless the
// field the secret belongs to (e.g. access key ID) changed.
export const buildSettingCandidate = async <K extends SettingKey>(
  key: K,
  input: Record<string, unknown>
): Promise<SettingValue<K>> => {
  const def = definition(key);
  const current = ((await getSetting(key)) ?? def.defaults() ?? {}) as Record<string, unknown>;

  const merged: Record<string, unknown> = { ...current };
  for (const [field, value] of Object.entries(input)) {
    if (value !== undefined) merged[field] = value;
  }

  for (const field of def.secretFields) {
    const submitted = input[field];
    const isBlank = submitted === undefined || submitted === null || submitted === "";
    if (!isBlank) continue;

    const boundTo = def.secretBoundTo?.[field];
    if (boundTo && current[field] && input[boundTo] !== undefined && input[boundTo] !== current[boundTo]) {
      throw new AppError(400, `Enter the ${humanize(field)} for the new ${humanize(boundTo)}`);
    }
    merged[field] = current[field] ?? null;
  }

  return def.schema.parse(merged) as SettingValue<K>;
};

const humanize = (field: string) => field.replace(/([A-Z])/g, " $1").toLowerCase();

export const saveSetting = async <K extends SettingKey>(key: K, value: SettingValue<K>) => {
  const def = definition(key);
  const stored: Record<string, unknown> = { ...(value as Record<string, unknown>) };
  for (const field of def.secretFields) {
    const plain = stored[field];
    stored[field] = typeof plain === "string" && plain.length > 0 ? encryptSecret(plain) : null;
  }

  await prisma.setting.upsert({
    where: { key },
    create: { key, value: stored as object },
    update: { value: stored as object },
  });
  cache.delete(key);
};

// Removes the database override; env fallback / defaults apply again.
export const resetSetting = async (key: SettingKey) => {
  await prisma.setting.deleteMany({ where: { key } });
  cache.delete(key);
};

export const clearSettingsCache = () => cache.clear();

// ---- Views ----

// Secrets replaced by `<field>Masked` + `has<Field>`; safe for admin responses.
export const maskSettingValue = (key: SettingKey, value: Record<string, unknown> | null) => {
  if (!value) return null;
  const out: Record<string, unknown> = { ...value };
  for (const field of definition(key).secretFields) {
    const plain = out[field];
    delete out[field];
    const hasIt = typeof plain === "string" && plain.length > 0;
    out[`${field}Masked`] = hasIt ? maskSecret(plain as string) : null;
    out[`has${field.charAt(0).toUpperCase()}${field.slice(1)}`] = hasIt;
  }
  return out;
};

export const getSettingAdminView = async (key: SettingKey) => {
  const { value, source } = await getSettingWithSource(key);
  return { key, source, value: maskSettingValue(key, value as Record<string, unknown> | null) };
};

export const getPublicSettings = async () => {
  const out: Record<string, unknown> = {};
  for (const key of SETTING_KEYS) {
    const def = definition(key);
    if (def.isPublic && def.secretFields.length === 0) {
      out[key] = await getSetting(key);
    }
  }
  return out;
};
