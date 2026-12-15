import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canSavePost } from '../src/editor/save-conflict.mjs';
const base = {meta:{title:'Post',draft:true},body:'Original'};
const incoming = {...base,body:'Edited'};
test('save tolerates serialization changes when the loaded post is unchanged',()=>{
 assert.equal(canSavePost({exists:true,revisionMatches:false,disk:{meta:{draft:true,title:'Post'},body:'Original'},base,incoming}),true);
});
test('retry after a completed save is idempotent even without a revision',()=>{
 assert.equal(canSavePost({exists:true,revisionMatches:false,disk:incoming,incoming}),true);
});
test('different existing posts and external edits remain protected',()=>{
 assert.equal(canSavePost({exists:true,revisionMatches:false,disk:base,incoming}),false);
 assert.equal(canSavePost({exists:true,revisionMatches:false,disk:{...base,body:'External edit'},base,incoming}),false);
 assert.equal(canSavePost({exists:true,revisionMatches:false,disk:{...base,meta:{...base.meta,title:'Changed'}},base,incoming}),false);
});
test('new and current revision saves succeed',()=>{
 assert.equal(canSavePost({exists:false,incoming}),true);
 assert.equal(canSavePost({exists:true,revisionMatches:true,incoming}),true);
});
