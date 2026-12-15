import { getCollection } from 'astro:content';
export const getPosts = async () => (await getCollection('blog', ({ data }) => !data.draft)).sort((a,b) => b.data.date.getTime()-a.data.date.getTime());
export { formatDate, readingTime } from './post-format';
