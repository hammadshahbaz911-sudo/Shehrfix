import { z } from 'zod';

export const issueCategorySchema = z.enum([
  'garbage',
  'pothole',
  'blocked_footpath',
  'drainage_overflow',
]);

export const affectedPeopleRangeSchema = z.enum([
  '1_20',
  '21_75',
  '76_200',
  '200_plus',
]);

export const newIssueSchema = z.object({
  title: z
    .string()
    .trim()
    .min(6, 'Please write a short title (at least 6 characters).')
    .max(90, 'Title should be under 90 characters.'),
  description: z
    .string()
    .trim()
    .min(12, 'Please describe what is happening (at least 12 characters).')
    .max(600, 'Description should be under 600 characters.'),
  category: issueCategorySchema,
  latitude: z
    .number()
    .finite()
    .min(24.7, 'Pick a valid location inside Karachi.')
    .max(25.25, 'Pick a valid location inside Karachi.'),
  longitude: z
    .number()
    .finite()
    .min(66.75, 'Pick a valid location inside Karachi.')
    .max(67.45, 'Pick a valid location inside Karachi.'),
  area: z
    .string()
    .trim()
    .min(3, 'Enter a neighborhood or landmark area label.')
    .max(80, 'Area label should be under 80 characters.'),
  photoUrl: z
    .string()
    .min(1, 'Please attach a photo (or select a sample demo image) before submitting.'),
  photoIsIllustration: z.boolean(),
  impact: z.object({
    severity: z.union([
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal(4),
      z.literal(5),
    ]),
    pedestrianAccessBlocked: z.boolean(),
    roadAccessBlocked: z.boolean(),
    schoolOrHospitalAffected: z.boolean(),
    affectedPeopleRange: affectedPeopleRangeSchema,
  }),
});

export const aiAnalysisResponseSchema = z.object({
  mode: z.literal('live'),
  model: z.string(),
  suggestedCategory: issueCategorySchema,
  suggestedTitle: z.string().min(4).max(90),
  description: z.string().min(8).max(400),
  visibleEvidence: z.array(z.string().min(2).max(120)).min(1).max(6),
  needsConfirmation: z.literal(true),
  disclaimer: z.string(),
});

export const resolutionSchema = z.object({
  resolutionNotes: z
    .string()
    .trim()
    .min(8, 'Add brief resolution notes explaining what was completed.')
    .max(400, 'Notes should be under 400 characters.'),
  resolutionPhotoUrl: z.string().optional(),
});
