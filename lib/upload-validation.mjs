const invalid=()=>Object.assign(new Error('O conteúdo do arquivo não corresponde ao formato informado.'),{code:'INVALID_ASSET_CONTENT'});
const starts=(bytes,signature,offset=0)=>signature.every((value,index)=>bytes[offset+index]===value);
const ascii=(value)=>Array.from(value,char=>char.charCodeAt(0));
const isText=type=>type.startsWith('text/');

function contentMatches(type,bytes){
 if(type==='image/jpeg')return starts(bytes,[0xff,0xd8,0xff]);
 if(type==='image/png')return starts(bytes,[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
 if(type==='image/webp')return starts(bytes,ascii('RIFF'))&&starts(bytes,ascii('WEBP'),8);
 if(type==='image/gif')return starts(bytes,ascii('GIF87a'))||starts(bytes,ascii('GIF89a'));
 if(type==='application/pdf')return starts(bytes,ascii('%PDF-'));
 if(type==='video/mp4'||type==='audio/mp4')return bytes.length>=8&&starts(bytes,ascii('ftyp'),4);
 if(type==='video/webm'||type==='audio/webm')return starts(bytes,[0x1a,0x45,0xdf,0xa3]);
 if(type==='video/ogg'||type==='audio/ogg')return starts(bytes,ascii('OggS'));
 if(type==='audio/wav')return starts(bytes,ascii('RIFF'))&&starts(bytes,ascii('WAVE'),8);
 if(type==='audio/mpeg')return starts(bytes,ascii('ID3'))||(bytes.length>=2&&bytes[0]===0xff&&(bytes[1]&0xe0)===0xe0);
 if(type==='application/msword'||type==='application/vnd.ms-excel'||type==='application/vnd.ms-powerpoint')return starts(bytes,[0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1]);
 if(type.startsWith('application/vnd.openxmlformats-officedocument.'))return starts(bytes,[0x50,0x4b,0x03,0x04])||starts(bytes,[0x50,0x4b,0x05,0x06]);
 return isText(type);
}

/** Validate declared MIME against the streamed bytes without buffering the whole upload. */
export function assetContentValidator(type,scope){
 const prefix=[];
 const decoder=isText(type)?new TextDecoder('utf-8',{fatal:true}):null;
 let textPrefix='';
 const capture=chunk=>{for(let i=0;i<chunk.length&&prefix.length<32;i++)prefix.push(chunk[i])};
 const inspectText=chunk=>{
  let text;
  try{text=decoder.decode(chunk,{stream:true})}catch{throw invalid()}
  if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text))throw invalid();
  if(textPrefix.length<512)textPrefix+=text.slice(0,512-textPrefix.length);
 };
 return new TransformStream({
  transform(chunk,controller){
   if(!(chunk instanceof Uint8Array))throw invalid();
   capture(chunk);
   if(decoder)inspectText(chunk);
   controller.enqueue(chunk);
  },
  flush(){
   if(decoder){try{const rest=decoder.decode();if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(rest))throw invalid();if(textPrefix.length<512)textPrefix+=rest.slice(0,512-textPrefix.length)}catch(error){if(error?.code==='INVALID_ASSET_CONTENT')throw error;throw invalid()}}
   const bytes=Uint8Array.from(prefix);
   if(!contentMatches(type,bytes))throw invalid();
   if(scope==='subtitle'&&!/^\uFEFF?WEBVTT(?:[\t\r\n ]|$)/i.test(textPrefix))throw invalid();
  }
 });
}
