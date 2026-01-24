import { z } from 'zod';

const PhaseStatusSchema = z.object({
  status: z.enum(['pending', 'in_progress', 'completed', 'failed']),
  completedAt: z.string().datetime().optional(),
  result: z.any().optional(),
});

const ItemStatusSchema = z.object({
  status: z.enum(['pending', 'in_progress', 'completed', 'failed']),
  filePath: z.string().optional(),
  error: z.string().optional(),
  attempts: z.number(),
  lastAttempt: z.string().datetime().optional(),
});

const ModulesPhaseSchema = PhaseStatusSchema.extend({
  total: z.number(),
  completed: z.number(),
  failed: z.number(),
  items: z.record(z.string(), ItemStatusSchema),
});

const CorePhaseSchema = PhaseStatusSchema.extend({
  items: z.record(z.string(), ItemStatusSchema),
});

const GuidesPhaseSchema = PhaseStatusSchema.extend({
  items: z.record(z.string(), ItemStatusSchema),
});

const ErrorEntrySchema = z.object({
  phase: z.string(),
  item: z.string(),
  error: z.string(),
  timestamp: z.string().datetime(),
  retryCount: z.number(),
});

export const CollectionStateSchema = z.object({
  version: z.string(),
  startedAt: z.string().datetime(),
  lastUpdatedAt: z.string().datetime(),
  status: z.enum(['pending', 'in_progress', 'completed', 'failed']),
  
  phases: z.object({
    discovery: PhaseStatusSchema,
    modules: ModulesPhaseSchema,
    core: CorePhaseSchema,
    guides: GuidesPhaseSchema,
    enhancement: PhaseStatusSchema,
    consolidation: PhaseStatusSchema,
  }),
  
  errors: z.array(ErrorEntrySchema),
});

export type CollectionState = z.infer<typeof CollectionStateSchema>;
