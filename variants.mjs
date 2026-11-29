import {probeMedia,binary} from './media-compat.mjs';
import {spawn} from 'node:child_process';
import {stat,unlink} from 'node:fs/promises';
export function qualities(info){
 const standard=[360,480,720,1080,2160].filter(h=>h<info.height);
 if(info.height<720)standard.push(720);
 return [...new Set(standard)].sort((a,b)=>a-b);
}
export function variantPlan(info,height,audio){
 const copyVideo=height===info.height&&info.videoCodec==='h264'&&['yuv420p','yuvj420p'].includes(info.pixelFormat);
 const track=info.audioTracks.find(t=>t.index===audio);
 return {copyVideo,copyAudio:track?.codec==='aac'&&track.channels===2};
}
export async function encodeVariant(input,output,info,height,audio,limit,signal,onProgress=()=>{}){
 const executable=await binary('ffmpeg'),plan=variantPlan(info,height,audio);
 const encoders=plan.copyVideo?['copy']:process.env.CINEPLAY_ENCODER==='cpu'?['libx264']:['h264_nvenc','h264_qsv','libx264'];
 let lastError;
 for(const encoder of encoders){
  if(signal?.aborted)throw Error('Conversão cancelada.');
  const args=['-nostdin','-hide_banner','-loglevel','error','-i',input,'-map',`0:${info.videoIndex}`];
  if(audio!==-1)args.push('-map',`0:${audio}`);
  args.push('-sn','-dn','-c:v',encoder);
  if(encoder!=='copy'){
   args.push('-pix_fmt','yuv420p','-vf',`hqdn3d=1.2:1.2:4:4,scale=-2:${height}:flags=lanczos,unsharp=5:5:0.35:5:5:0`);
   if(encoder==='h264_nvenc')args.push('-preset','p4','-rc','vbr','-cq','22','-b:v','0');
   else if(encoder==='h264_qsv')args.push('-preset','fast','-global_quality','23');
   else args.push('-preset','veryfast','-crf','22');
  }
  if(audio!==-1){args.push('-c:a',plan.copyAudio?'copy':'aac');if(!plan.copyAudio)args.push('-b:a','192k','-ac','2');}
  args.push('-movflags','+faststart','-fs',String(limit),'-progress','pipe:1','-f','mp4','-n',output);
  try{
   await new Promise((resolve,reject)=>{const p=spawn(executable,args,{signal,windowsHide:true,stdio:['ignore','pipe','pipe']});let buf='',err='';p.stderr.on('data',c=>{err=(err+c).slice(-2000);});p.stdout.on('data',c=>{buf+=c;const lines=buf.split('\n');buf=lines.pop();for(const l of lines)if(l.startsWith('out_time_us='))onProgress(Math.min(99,Math.max(0,Math.floor(Number(l.slice(12))/1e6/info.duration*100)||0)));});p.once('error',reject);p.once('close',c=>c===0?resolve():reject(Error('Falha FFmpeg: '+err)));});
   const s=await stat(output),result=await probeMedia(output);if(s.size>=limit-65536||result.duration+1<info.duration)throw Error('Espaço insuficiente ou conversão incompleta.');return s.size;
  }catch(e){lastError=e;await unlink(output).catch(()=>{});onProgress(0);}
 }
 throw lastError;
}
