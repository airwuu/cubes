import { markdownToMdast, type MdastNode } from 'satteri';
import { getPosts } from '../lib/posts';
function plain(node: MdastNode): string {
 if (node.type === 'html' || node.type === 'definition') return '';
 if ('value' in node && typeof node.value === 'string') return node.value;
 return ('children' in node ? node.children ?? [] : []).map(plain).join(' ');
}
export async function GET() {
 const posts = await getPosts();
 return new Response(JSON.stringify(posts.map(post => ({
  url: `/blog/${post.id}/`, title: post.data.title, description: post.data.description,
  tags: post.data.tags.join(' '), text: plain(markdownToMdast(post.body ?? '', {features:{math:true,directive:true}})).replace(/\s+/g,' ').trim(),
 }))), { headers: {'Content-Type':'application/json'} });
}
