import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type {Part} from './anatomy';

/** Static hosts may serve .gz as a compressed response or as a gzip file.
 * Fetch already decodes Content-Encoding; inspect the payload to avoid decoding twice.
 */
export async function decodeModelResponse(response:Response,expectedBytes:number,compressed:boolean):Promise<ArrayBuffer>{
 if(!response.ok)throw new Error('An anatomy file could not be loaded.');
 const payload=await response.arrayBuffer(),signature=new Uint8Array(payload,0,Math.min(2,payload.byteLength));
 const gzip=compressed&&signature[0]===0x1f&&signature[1]===0x8b;
 const buffer=gzip?await new Response(new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():payload;
 if(buffer.byteLength!==expectedBytes)throw new Error('An anatomy file was incomplete. Please reload the viewer.');
 return buffer;
}

export const meshDecoderReady:Promise<void>=MeshoptDecoder.ready;

/** Decodes one part's meshopt streams (see scripts/encode-models.mjs). Await meshDecoderReady first. */
export function decodePart(buffer:ArrayBuffer,p:Part){
 const view=([offset,length]:[number,number])=>new Uint8Array(buffer,offset,length),count=p.vertexCount;
 const quantized=new Uint16Array(count*4);MeshoptDecoder.decodeVertexBuffer(new Uint8Array(quantized.buffer),count,8,view(p.positions));
 const [x,y,z,scale]=p.quantization,positions=new Float32Array(count*3);
 for(let i=0;i<count;i++){positions[i*3]=x+quantized[i*4]*scale;positions[i*3+1]=y+quantized[i*4+1]*scale;positions[i*3+2]=z+quantized[i*4+2]*scale;}
 const octahedral=new Int8Array(count*4);MeshoptDecoder.decodeVertexBuffer(new Uint8Array(octahedral.buffer),count,4,view(p.normals),'OCTAHEDRAL');
 const normals=new Int8Array(count*3);for(let i=0;i<count;i++){normals[i*3]=octahedral[i*4];normals[i*3+1]=octahedral[i*4+1];normals[i*3+2]=octahedral[i*4+2];}
 const indices=new Uint32Array(p.indexCount);MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),p.indexCount,4,view(p.indices));
 return {positions,normals,indices};
}
