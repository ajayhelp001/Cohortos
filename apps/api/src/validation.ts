import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

// Unknown JSON property names may themselves contain secrets. Do not echo them.
function safeIssue(issue: z.ZodIssue) {
  if (issue.code === 'unrecognized_keys') return 'Unexpected field in request.';
  if (issue.code === 'invalid_union' || issue.code === 'invalid_union_discriminator' ||
      issue.code === 'invalid_enum_value' || issue.code === 'invalid_literal')
    return 'Check the required fields and selected options.';
  const path = issue.path.filter(part => typeof part === 'number' || (typeof part === 'string' && /^[A-Za-z][A-Za-z0-9_]{0,60}$/.test(part))).join('.');
  return path ? `${path}: ${issue.message}` : issue.message;
}

export function validate<T extends z.ZodTypeAny>(schema: T, input: unknown): z.infer<T> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new BadRequestException(parsed.error.issues.slice(0, 8).map(safeIssue).join('; '));
  return parsed.data;
}
