// Re-encodes the optimized raw chunks with meshoptimizer's vertex/index codecs so the
// viewer downloads ~12 MB instead of ~33 MB. Run after optimize-anatomy.mjs, then compress-models.mjs.
// Positions: 14-bit per-part quantization (≈0.06 mm worst case on the largest part).
// Normals: 8-bit octahedral. Indices: meshopt triangle codec. Decoded in app/model-download.ts.
import fs from 'node:fs';
import {MeshoptEncoder} from 'meshoptimizer';
await MeshoptEncoder.ready;
const POSITION_BITS=14,NORMAL_BITS=8,CHUNK_BYTES=1_000_000;
const name=process.argv[2]??'atlas.json',prefix=name.includes('female')?'female':'body';
const dir=new URL('../public/models/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL(name,dir),'utf8'));
if(manifest.encoding)throw new Error('Already encoded. Restore the raw optimized chunks first.');
const originals=manifest.chunks.flatMap(c=>[c.url,c.gzip].filter(Boolean).map(u=>u.split('/').pop()));
const source=manifest.chunks.map(c=>fs.readFileSync(new URL(c.url.split('/').pop(),dir)));
const levels=(1<<POSITION_BITS)-1;
let chunks=[],segments=[],bytes=0;
const flush=()=>{if(!bytes)return;const url=`/models/${prefix}-${chunks.length}.mesh`;fs.writeFileSync(new URL(url.split('/').pop(),dir),Buffer.concat(segments));chunks.push({url,bytes});segments=[];bytes=0;};
const append=data=>{const offset=bytes;segments.push(Buffer.from(data.buffer,data.byteOffset,data.byteLength));bytes+=data.byteLength;return [offset,data.byteLength];};
for(const p of manifest.parts){
 const b=source[p.chunk];
 const pos=new Float32Array(b.buffer,b.byteOffset+p.positions,p.vertexCount*3),normal=new Int16Array(b.buffer,b.byteOffset+p.normals,p.vertexCount*3);
 const indices=new Uint32Array(b.buffer,b.byteOffset+p.indices,p.indexCount).slice();
 // Reorders indices in place for compression; remap maps old vertex -> new vertex.
 const [remap,count]=MeshoptEncoder.reorderMesh(indices,true,false);
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<pos.length;i++){const a=i%3;if(pos[i]<min[a])min[a]=pos[i];if(pos[i]>max[a])max[a]=pos[i];}
 const extent=Math.max(max[0]-min[0],max[1]-min[1],max[2]-min[2])||1;
 const q=new Uint16Array(count*4),n=new Float32Array(count*4);
 for(let old=0;old<p.vertexCount;old++){const v=remap[old];if(v===0xffffffff)continue;for(let a=0;a<3;a++){q[v*4+a]=Math.round((pos[old*3+a]-min[a])/extent*levels);n[v*4+a]=normal[old*3+a]/32767;}}
 const positions=MeshoptEncoder.encodeVertexBufferLevel(new Uint8Array(q.buffer),count,8,2,0);
 const normals=MeshoptEncoder.encodeVertexBufferLevel(MeshoptEncoder.encodeFilterOct(n,count,4,NORMAL_BITS),count,4,2,0);
 const encodedIndices=MeshoptEncoder.encodeIndexBuffer(new Uint8Array(indices.buffer),indices.length,4);
 if(bytes>CHUNK_BYTES)flush();
 p.chunk=chunks.length;p.positions=append(positions);p.normals=append(normals);p.indices=append(encodedIndices);
 p.vertexCount=count;p.quantization=[min[0],min[1],min[2],extent/levels];
}
flush();manifest.chunks=chunks;
manifest.encoding={method:'meshopt',vertexVersion:0,positionBits:POSITION_BITS,normalBits:NORMAL_BITS};
fs.writeFileSync(new URL(name,dir),JSON.stringify(manifest));
for(const file of originals)fs.rmSync(new URL(file,dir),{force:true});
console.log(JSON.stringify({parts:manifest.parts.length,chunks:chunks.length,bytes:chunks.reduce((s,c)=>s+c.bytes,0)}));
