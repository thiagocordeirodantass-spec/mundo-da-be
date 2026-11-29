import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {access,readdir,stat,unlink} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const exec=promisify(execFile),root=path.dirname(fileURLToPath(import.meta.url));
const binaryCache=new Map();
export async function binary(name){
  if(binaryCache.has(name))return binaryCache.get(name);
  const executable=name+(process.platform==='win32'?'.exe':'');
  const candidates=[process.env[name.toUpperCase()+'_PATH'],path.join(root,'.tools','ffmpeg','bin',executable)];
  try{for(const entry of await readdir(path.join(root,'.tools'),{withFileTypes:true}))if(entry.isDirectory())candidates.push(path.join(root,'.tools',entry.name,'bin',executable));}catch{}
  for(const candidate of candidates.filter(Boolean)){try{await access(candidate);binaryCache.set(name,candidate);return candidate;}catch{}}
  try{await exec(executable,['-version'],{windowsHide:true,timeout:15000,maxBuffer:65536});binaryCache.set(name,executable);return executable;}catch{}
  throw new Error('O conversor de vídeo não está disponível. Configure FFmpeg e FFprobe no servidor.');
}
export async function probeMedia(inputPath){
  const executable=await binary('ffprobe');
  let result;
  try{result=await exec(executable,['-v','error','-show_streams','-show_format','-of','json',inputPath],{windowsHide:true,timeout:60000,maxBuffer:2*1024*1024});}
  catch{throw new Error('Não foi possível analisar o arquivo de vídeo. Verifique se o upload está completo.');}
  const data=JSON.parse(result.stdout),video=(data.streams||[]).find(stream=>stream.codec_type==='video');
  if(!video)throw new Error('Este arquivo não contém uma faixa de vídeo.');
  const audios=(data.streams||[]).filter(stream=>stream.codec_type==='audio');
  const preferred=audios.find(stream=>/^(por|pt|pt-br|pob)$/i.test(stream.tags?.language||''))||audios[0];
  return {videoCodec:video.codec_name,pixelFormat:video.pix_fmt,audioCodec:preferred?.codec_name||'',duration:Number(data.format?.duration)||0,width:video.width||0,height:video.height||0,videoIndex:video.index,audioIndex:preferred?.index,audioTracks:audios.map(stream=>({index:stream.index,codec:stream.codec_name,channels:stream.channels,language:stream.tags?.language||'und',title:stream.tags?.title||''})),subtitleTracks:(data.streams||[]).filter(stream=>stream.codec_type==='subtitle').map(stream=>({index:stream.index,codec:stream.codec_name,language:stream.tags?.language||'und'}))};
}
export function conversionPlan(info){
  const copyVideo=info.videoCodec==='h264'&&['yuv420p','yuvj420p'].includes(info.pixelFormat);
  const copyAudio=!info.audioCodec||['aac','mp3'].includes(info.audioCodec);
  return {copyVideo,copyAudio,mode:copyVideo?(copyAudio?'remux':'audio'):'transcode'};
}
export async function prepareCompatible({inputPath,outputPath,onProgress=()=>{},signal}){
  if(!path.isAbsolute(inputPath)||!path.isAbsolute(outputPath)||inputPath===outputPath)throw new Error('Caminhos de conversão inválidos.');
  const info=await probeMedia(inputPath),plan=conversionPlan(info),executable=await binary('ffmpeg');
  const args=['-hide_banner','-loglevel','error','-nostdin','-i',inputPath,'-map','0:'+info.videoIndex];
  if(info.audioIndex!==undefined)args.push('-map','0:'+info.audioIndex);
  args.push('-sn','-dn','-c:v',plan.copyVideo?'copy':'libx264');
  if(!plan.copyVideo)args.push('-preset','veryfast','-crf','21','-pix_fmt','yuv420p','-vf','scale=trunc(iw/2)*2:trunc(ih/2)*2','-threads','2');
  if(info.audioIndex!==undefined){args.push('-c:a',plan.copyAudio?'copy':'aac');if(!plan.copyAudio)args.push('-b:a','192k','-ac','2','-threads','2');}
  args.push('-map_metadata','0','-movflags','+faststart','-progress','pipe:1','-nostats','-f','mp4','-n',outputPath);
  onProgress({progress:0,mode:plan.mode,duration:info.duration});
  try{
    await new Promise((resolve,reject)=>{
      const child=spawn(executable,args,{windowsHide:true,stdio:['ignore','pipe','pipe'],signal});
      let buffer='',lastProgress=0,diagnostic='';
      child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
      child.stdout.on('data',chunk=>{
        buffer+=chunk;const lines=buffer.split(/\r?\n/);buffer=lines.pop().slice(-4096);
        for(const line of lines)if(line.startsWith('out_time_us=')&&info.duration>0){const seconds=Number(line.slice(12))/1000000,progress=Math.min(98,Math.floor(seconds/info.duration*100));if(progress>lastProgress){lastProgress=progress;onProgress({progress,mode:plan.mode,duration:info.duration});}}
      });
      child.stderr.on('data',chunk=>{diagnostic=(diagnostic+chunk).slice(-4000);});
      child.once('error',()=>reject(new Error('Não foi possível iniciar o conversor de vídeo.')));
      child.once('close',code=>code===0?resolve():reject(new Error(/space|disk|No space/i.test(diagnostic)?'Não há espaço suficiente para a cópia compatível.':'Não foi possível criar a versão compatível deste vídeo. O original foi preservado.')));
    });
    const result=await stat(outputPath);if(!result.size)throw new Error('O conversor não produziu um vídeo válido.');
    onProgress({progress:100,mode:plan.mode,duration:info.duration});
    return {...info,mode:plan.mode,size:result.size,mime:'video/mp4'};
  }catch(error){await unlink(outputPath).catch(()=>{});throw error;}
}
