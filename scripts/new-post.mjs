import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const slug=process.argv[2];
if(!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)){console.error('Usage: npm run new-post -- my-post-slug');process.exit(1);}
const directory=resolve('src/content/blog',slug);
try {
 await mkdir(directory);
 const title=slug.replaceAll('-',' ');
 await writeFile(resolve(directory,'index.md'),`---\ntitle: '${title}'\ndescription: 'A short summary for the journal and search results.'\ndate: ${new Date().toISOString().slice(0,10)}\nauthors: ['airwu']\ntags: []\ndraft: true\n# image: './cover.jpg'\n---\n\nStart writing here.\n`);
 console.log(`Created src/content/blog/${slug}/index.md (draft). Run npm run dev to preview. Remove draft: true to publish.`);
} catch(error) {console.error(error.code==='EEXIST'?'That post already exists; no files were changed.':error.message);process.exit(1);}
