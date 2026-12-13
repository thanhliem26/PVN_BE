import { z } from 'zod';

export const createPostSchema = z.object({
  content: z.string().trim().min(1).max(5000),
});
export type CreatePostInput = z.infer<typeof createPostSchema>;

export const feedQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type FeedQueryInput = z.infer<typeof feedQuerySchema>;

export const createCommentSchema = z.object({
  content: z.string().trim().min(1).max(1000),
});
export type CreateCommentInput = z.infer<typeof createCommentSchema>;

export const commentsQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type CommentsQueryInput = z.infer<typeof commentsQuerySchema>;
