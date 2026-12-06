import { ErrorSchema, ValidationErrorResponseSchema } from '../schemas'

/** Reusable OpenAPI response blocks for banking routes */

export function validationError(description: string, field: string, message: string) {
  return {
    content: {
      'application/json': {
        schema: ValidationErrorResponseSchema,
        example: { error: 'Validation failed', details: [{ field, message }] },
      },
    },
    description,
  } as const
}

export function businessError(description: string, error: string, message: string) {
  return {
    content: {
      'application/json': {
        schema: ErrorSchema,
        example: { error, message },
      },
    },
    description,
  } as const
}

export const accountNotFound = businessError(
  'Account not found',
  'Not Found',
  'Account ACC-9999 does not exist'
)

export const accountInactive = businessError(
  'Account is frozen or closed',
  'Account not active',
  'Account ACC-1001 is frozen. Unfreeze it with PATCH /accounts/ACC-1001 first.'
)

export const badAccountId = validationError(
  'Account id has the wrong format',
  'id',
  'Account id must look like ACC-1001'
)
