import { z } from 'zod';

const usernameMinLength = 1;
const passwordMinLength = 4;
const passwordSchema = z.string().min(passwordMinLength).refine(
    password => Buffer.byteLength(password, "utf8") <= 72,
    "Password must not exceed 72 UTF-8 bytes",
);

export const parseWithSchema = <T>(schema: z.ZodSchema<T>, data: unknown): T => {
    const parseResult = schema.safeParse(data);
    if (!parseResult.success) {
        throw new Error(`Validation failed: ${JSON.stringify(parseResult.error.format())}`);
    }
    else return parseResult.data;
}

// Request Schemas
export const CreateUserSchema = z.object({
    username: z.string().min(usernameMinLength),
    password: passwordSchema,
});

export const LinkGammaSchema = z.object({ password: passwordSchema });

export const UpdateUserSchema = z.object({
    username: z.string().min(usernameMinLength).optional(),
    password: passwordSchema.optional(),
});

export type CreateUserDTO = z.infer<typeof CreateUserSchema>;


// Response Schemas
export const UserResponseSchema = z.object({
    id: z.string(),
    username: z.string(),
    role: z.string(),
    createdAt: z.date(),
    updatedAt: z.date(),
});

export const UserResponseArraySchema = z.array(UserResponseSchema);
export const CurrentUserResponseSchema = UserResponseSchema.extend({ gammaConnected: z.boolean() });

  
export type UserResponseDTO = z.infer<typeof UserResponseSchema>;
export type UserResponseArrayDTO = z.infer<typeof UserResponseArraySchema>;