// GitHub-hosted runner only. Ship a fixed, same-origin copy of the two v6
// models. Never fetch code or send telemetry when the learner is recording.
// https://github.com/yazinsai/tilawa/tree/main/packages/tilawa-core
import {createHash} from 'node:crypto';
import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {build} from 'esbuild';

const here=dirname(fileURLToPath(import.meta.url)), require=createRequire(import.meta.url);
const out=resolve(here,'../../assets/voice');
const tilawa=dirname(require.resolve('@tilawa/core/package.json'));
const ort=dirname(require.resolve('onnxruntime-web/wasm'));
const json=async file=>JSON.parse(await readFile(file,'utf8'));
const sdkVersion=(await json(join(tilawa,'package.json'))).version;
const ortVersion=(await json(join(ort,'../package.json'))).version;
if(sdkVersion!=='3.0.0'||ortVersion!=='1.30.0')throw Error('Recheck the voice model registry and WASM ABI before upgrading.');
const registry=await json(join(tilawa,'dist/models-v6.json'));
const stream=registry.tiers.find(x=>x.tier==='lite'), verifier=registry.verifier;
const digest=data=>createHash('sha256').update(data).digest('hex');

async function mirror(spec,file){
  const path=spec.base+file, dest=join(out,path);
  const valid=data=>data?.byteLength===spec.bytes&&digest(data)===spec.sha256;
  if(valid(await readFile(dest).catch(()=>null)))return;
  for(let i=0;i<3;i++){
    try{
      const response=await fetch('https://tilawa.dev/v6/'+path,{signal:AbortSignal.timeout(90000)});
      if(!response.ok)throw Error('HTTP '+response.status+' fetching '+path);
      const data=new Uint8Array(await response.arrayBuffer());
      if(!valid(data))throw Error('Invalid Tilawa model size or checksum for '+path);
      await mkdir(dirname(dest),{recursive:true});
      await writeFile(dest,data);
      console.log(path,spec.bytes,spec.sha256);
      return;
    }catch(error){
      if(i===2)throw error;
      console.warn(error.message);
      await delay(1500*2**i);
    }
  }
}
await mkdir(out,{recursive:true});
await mirror(stream,stream.manifest.file);
await mirror(verifier,verifier.file);
await copyFile(join(tilawa,'LICENSE'),join(out,'tilawa-LICENSE.txt'));
await copyFile(join(tilawa,'NOTICE.md'),join(out,'tilawa-NOTICE.txt'));

// The SDK normally requests this same JSON separately. Embed the verbatim
// Uthmani reference once, and reuse the same object to verify word boundaries.
const reference=await readFile(join(tilawa,'assets/ref-v6-45.json'));
if(digest(reference)!=='09d628ac59dde4dd5f2c6cb159a3019f1ac95761c012d2eea347991aadc8ee08')throw Error('Unexpected Hafs reference');
await build({
  stdin:{resolveDir:here,contents:`
    import {createTilawa as create} from '@tilawa/core/web';
    import reference from '@tilawa/core/assets/ref-v6-45.json';
    export function referenceWords(surah,ayah){
      const row=reference.packedAyahs.find(([s,a])=>s===surah&&a===ayah);
      return row?.[2].map(i=>reference.dict[i][0]);
    }
    export const createTilawa=options=>create({...options,reference,telemetry:false});
  `},
  platform:'browser',bundle:true,format:'esm',target:'es2022',charset:'utf8',minify:true,
  // The default "all" build requires JSEP. Select plain WASM and use the
  // same versioned ort-wasm-simd-threaded.{mjs,wasm} as the other courses.
  alias:{'onnxruntime-web/all':join(ort,'ort.wasm.min.mjs')},
  outfile:join(out,'tilawa.mjs'),
  banner:{js:'/*! Tilawa v6, MIT (tilawa-LICENSE.txt). Tanzil Quran Text © 2007-2021 Tanzil Project, CC BY 3.0, https://tanzil.net. See tilawa-NOTICE.txt. */'}
});
