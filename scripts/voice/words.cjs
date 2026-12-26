// Audio-only references keep the practice dialog independent of MP4 decoding.
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted')
  throw Error('Use a hosted runner');
const {mkdirSync,statSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {trim}=require('../../voice-score.js');
global.window=global;
require('../../arabic-shorts-data.js');
const folder='assets/voice/words';
mkdirSync(folder,{recursive:true});
for(const {id,start,end} of ArabicShorts){
  const path=folder+'/'+id+'.mp3';
  const ffmpeg=(...args)=>execFileSync('ffmpeg',['-nostdin','-v','error',...args]);
  ffmpeg('-y','-ss',String(start),'-i','assets/arabic/shorts/'+id+'.mp4','-t',String(end-start),
    '-vn','-map_metadata','-1','-ac','1','-ar','16000','-c:a','libmp3lame','-b:a','56k',path);
  const buf=ffmpeg('-i',path,'-f','f32le','pipe:1');
  const pcm=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4);
  if(Math.abs(pcm.length/16000-(end-start))>.1)throw Error(id+' invalid cut duration');
  console.log('reference',id,statSync(path).size,trim(pcm)?'clear':'uncertain');
}
