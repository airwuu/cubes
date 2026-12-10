import rss from '@astrojs/rss';
import { getPosts } from '../lib/posts';
export async function GET(){return rss({title:'airwu.dev',description:'Notes on technology, things I build, and everything in between.',site:'https://airwu.dev',items:(await getPosts()).map(post=>({title:post.data.title,description:post.data.description,pubDate:post.data.date,link:`/blog/${post.id}/`}))});}
