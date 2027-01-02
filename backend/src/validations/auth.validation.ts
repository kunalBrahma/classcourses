import { z } from "zod";
import { GENDERS } from "../services/profile.service";

// Indian mobile number: accepts spaces, dashes and a +91 / 91 / 0 prefix,
// and is stored as the plain 10 digits.
export const phoneSchema = z
  .string({ required_error: "Enter your mobile number", invalid_type_error: "Enter your mobile number" })
  .transform((v) => v.replace(/[\s()-]/g, "").replace(/^(\+?91|0)(?=\d{10}$)/, ""))
  .refine((v) => /^[6-9]\d{9}$/.test(v), "Enter a 10-digit mobile number");

// Optional mobile number (Helpline form): "", null or missing = none.
export const optionalPhoneSchema = z
  .union([z.literal("").transform(() => null), z.null(), phoneSchema])
  .optional()
  .transform((v) => v ?? null);

// The student profile (rules in src/services/profile.service.ts): class,
// district, date of birth ("YYYY-MM-DD") and gender. No school name. The mobile
// number is required too (client, 2 Jan 2027).
export const genderSchema = z.enum(GENDERS, {
  errorMap: () => ({ message: "Please choose male, female or other" }),
});
const profileFields = {
  gender: genderSchema,
  classLevelId: z.string({ required_error: "Please choose your class" }).uuid("Please choose your class"),
  districtId: z.string({ required_error: "Please choose your district" }).uuid("Please choose your district"),
  dateOfBirth: z.string({ required_error: "Please enter your date of birth" }).regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a real date of birth"),
};

// Refer and Earn: the invite code from /register?ref=, and a random id the
// browser keeps (spots many accounts from one device). Both optional.
const referralFields = {
  referralCode: z.string().trim().max(20).optional(),
  deviceId: z.string().trim().regex(/^[A-Za-z0-9-]{8,64}$/).optional(),
};

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().trim().min(1, "Name is required").max(80),
  phone: phoneSchema,
  ...profileFields,
  ...referralFields,
});

// "Complete your profile" and later edits. Every field is optional so the
// student can change one thing; the date of birth can only be set once.
// phone: missing = keep; it can be changed, never removed.
export const updateProfileSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80).optional(),
  phone: phoneSchema.optional(),
  classLevelId: profileFields.classLevelId.optional(),
  districtId: profileFields.districtId.optional(),
  dateOfBirth: profileFields.dateOfBirth.optional(),
  gender: profileFields.gender.optional(),
});

export const verifyEmailSchema = z.object({
  email: z.string().email(),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

export const resendCodeSchema = z.object({
  email: z.string().email(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Password is required"),
});

export const googleLoginSchema = z.object({
  credential: z.string().min(1, "Google sign-in failed").max(5000),
  ...referralFields,
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

const sixDigits = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code");

export const resetPasswordSchema = z.object({
  email: z.string().email(),
  code: sixDigits,
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const unlockRequestSchema = z.object({ email: z.string().email() });
export const unlockSchema = z.object({ email: z.string().email(), code: sixDigits });
