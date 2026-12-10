import { getCollection } from 'astro:content';
export const getPosts = async () => (await getCollection('blog', ({ data }) => !data.draft)).sort((a,b) => b.data.date.getTime()-a.data.date.getTime());
export const formatDate = (date: Date) => new Intl.DateTimeFormat('en-US', { month:'short',day:'numeric',year:'numeric',timeZone:'UTC' }).format(date);
export const readingTime = (body = '') => Math.max(1, Math.ceil(body.trim().split(/\s+/).length / 220));
