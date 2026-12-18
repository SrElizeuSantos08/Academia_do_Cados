import assert from 'node:assert/strict';
import {assetContentValidator} from '../lib/upload-validation.mjs';

const bytes=(...values)=>Uint8Array.from(values);
async function accepted(type,scope,content){
 const chunks=Array.isArray(content)?content:[content];
 const stream=new ReadableStream({start(controller){for(const chunk of chunks)controller.enqueue(chunk);controller.close()}});
 return new Response(stream.pipeThrough(assetContentValidator(type,scope))).arrayBuffer();
}
async function rejected(type,scope,content){
 await assert.rejects(accepted(type,scope,content),error=>error?.code==='INVALID_ASSET_CONTENT');
}

await accepted('image/png','photo',[bytes(0x89,0x50,0x4e),bytes(0x47,0x0d,0x0a,0x1a,0x0a)]);
await accepted('image/jpeg','photo',bytes(0xff,0xd8,0xff,0x00));
await accepted('image/webp','forum',bytes(0x52,0x49,0x46,0x46,0,0,0,0,0x57,0x45,0x42,0x50));
await accepted('image/gif','forum',new TextEncoder().encode('GIF89a'));
await accepted('application/pdf','forum',new TextEncoder().encode('%PDF-1.7'));
await accepted('video/mp4','video',bytes(0,0,0,24,0x66,0x74,0x79,0x70));
await accepted('video/webm','video',bytes(0x1a,0x45,0xdf,0xa3));
await accepted('video/ogg','video',new TextEncoder().encode('OggS'));
await accepted('audio/wav','forum',new TextEncoder().encode('RIFF\0\0\0\0WAVE'));
await accepted('audio/mpeg','forum',new TextEncoder().encode('ID3'));
await accepted('application/msword','forum',bytes(0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1));
await accepted('application/vnd.openxmlformats-officedocument.wordprocessingml.document','forum',bytes(0x50,0x4b,0x03,0x04));
await accepted('text/plain','forum',new TextEncoder().encode('Material de apoio'));
await accepted('text/vtt','subtitle',new TextEncoder().encode('WEBVTT\n\n00:00.000 --> 00:01.000\nLegenda'));

await rejected('image/png','photo',new TextEncoder().encode('<svg/onload=alert(1)>'));
await rejected('application/pdf','forum',new TextEncoder().encode('documento'));
await rejected('video/mp4','video',new TextEncoder().encode('not a video'));
await rejected('text/vtt','subtitle',new TextEncoder().encode('<script>not a caption</script>'));
await rejected('text/plain','forum',bytes(0xff,0xfe,0x00));
console.log('PASS: streamed MIME/signature matching, split headers, UTF-8 text safety and WebVTT validation.');
