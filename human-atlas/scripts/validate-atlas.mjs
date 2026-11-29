import fs from 'node:fs';
import assert from 'node:assert/strict';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
await MeshoptDecoder.ready;
const filename=process.argv[2]??'atlas.json';
const base=new URL('../public/models/',import.meta.url),atlas=JSON.parse(fs.readFileSync(new URL(filename,base)));
assert.equal(atlas.parts.length,2234);assert.equal(atlas.concepts.length,3432);
const ids=new Set(atlas.parts.map(p=>p.id));assert.equal(ids.size,2234);
const files=atlas.chunks.map(c=>{const b=fs.readFileSync(new URL(c.url.split('/').pop(),base));assert.equal(b.length,c.bytes);return b;});
let tris=0;
for(const p of atlas.parts){assert.ok(p.name.trim()&&p.name!=='-'&&!p.name.includes('Bounds('));assert.ok(p.conceptId!=='-');assert.ok(p.system);const b=files[p.chunk];for(const [o,l] of [p.positions,p.normals,p.indices])assert.ok(o+l<=b.length);const view=([o,l])=>new Uint8Array(b.buffer,b.byteOffset+o,l);const pos=new Uint16Array(p.vertexCount*4);MeshoptDecoder.decodeVertexBuffer(new Uint8Array(pos.buffer),p.vertexCount,8,view(p.positions));MeshoptDecoder.decodeVertexBuffer(new Uint8Array(p.vertexCount*4),p.vertexCount,4,view(p.normals),'OCTAHEDRAL');const indices=new Uint32Array(p.indexCount);MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),p.indexCount,4,view(p.indices));assert.ok(p.quantization.every(Number.isFinite));assert.ok(indices.length>=3);for(const i of indices)assert.ok(i<p.vertexCount,`${p.id}: invalid vertex`);for(const value of pos)assert.ok(Number.isFinite(value));tris+=p.indexCount/3;}
for(const c of atlas.concepts){assert.ok(c.elements.length);for(const id of c.elements)assert.ok(ids.has(id),`${c.id}: missing ${id}`);}
assert.equal(tris,atlas.triangles);
console.log(`Verified ${ids.size} individually indexed meshes, ${atlas.concepts.length} complete concept mappings, ${tris.toLocaleString()} triangles, and every meshopt-encoded buffer.`);
