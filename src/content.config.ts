import { glob } from 'astro/loaders';
import { defineCollection, reference } from 'astro:content';
import { z } from 'astro/zod';
const authors = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/authors' }),
  schema: z.object({ name: z.string(), pronouns: z.string().optional(), avatar: z.string(), bio: z.string().optional(), mail: z.email().optional(), socials: z.record(z.string(), z.url()).optional() }),
});
const blog = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/blog' }),
  schema: ({ image }) => z.object({ title: z.string(), description: z.string(), date: z.coerce.date(), tags: z.array(z.string()).default([]), authors: z.array(reference('authors')).default([{ collection: 'authors', id: 'airwu' }]), image: image().optional(), draft: z.boolean().default(false) }),
});
export const collections = { blog, authors };
