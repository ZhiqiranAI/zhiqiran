// Local compatibility candidate, not a claimed upstream release or production promotion.
import {existsSync,mkdirSync,readFileSync,writeFileSync,readdirSync,symlinkSync} from 'node:fs';
import {createRequire,isBuiltin} from 'node:module';
import {gzipSync} from 'node:zlib';
import path from 'node:path';
import {pkg,work,source,vendor,lock,nodeVersion,run,hash,json} from './common.mjs';
import {prepareSource} from './source.mjs';
nodeVersion();prepareSource();
const args=process.argv.slice(2);if(args.length&&args.join()!=='--verify')throw Error('UNKNOWN_CANDIDATE_ARGUMENT');
const dir=path.join(work,'candidate-b-source'),core=path.join(dir,'packages/core');
const patch='patches/candidate-b-server-identity.patch';
if(!existsSync(dir)){
 run('git',['clone','--no-checkout',path.join(vendor,'upstream.bundle'),dir],{cwd:work});
 run('git',['checkout','--detach',lock.upstreamSha],{cwd:dir});
 for(const p of [...lock.patches.map(p=>p.file),patch])run('git',['apply',path.join(vendor,p)],{cwd:dir});
}
if(run('git',['rev-parse','HEAD'],{cwd:dir})!==lock.upstreamSha)throw Error('CANDIDATE_SOURCE_CHANGED');
if(readFileSync(path.join(core,'src/server.ts'),'utf8')!=='export const INTERNAL_ENGINE_IDENTITY = "candidate-b-v1";\n'+readFileSync(path.join(source,'packages/core/src/server.ts'),'utf8'))throw Error('CANDIDATE_PATCH_CHANGED');
if(run('git',['diff','--name-only'],{cwd:dir})!=='pnpm-workspace.yaml'||run('git',['ls-files','--others','--exclude-standard'],{cwd:dir})!=='packages/core/src/server.ts')throw Error('UNREGISTERED_CANDIDATE_PATCH');
if(hash(readFileSync(path.join(dir,'pnpm-lock.yaml')))!==lock.lockSha256)throw Error('CANDIDATE_LOCK_CHANGED');
if(readFileSync(path.join(dir,'pnpm-workspace.yaml'),'utf8')!==readFileSync(path.join(source,'pnpm-workspace.yaml'),'utf8'))throw Error('CANDIDATE_WORKSPACE_PATCH_CHANGED');
for(const rel of ['node_modules','packages/core/node_modules']){
 const link=path.join(dir,rel);if(!existsSync(link)){mkdirSync(path.dirname(link),{recursive:true});symlinkSync(path.relative(path.dirname(link),path.join(source,rel)),link)}
}
const require=createRequire(path.join(core,'package.json'));
run(process.execPath,[path.join(core,'node_modules/tsup/dist/cli-default.js'),'src/server.ts','--format','cjs,esm','--dts'],{cwd:core,log:'candidate-b-build.log'});
const esbuild=require('esbuild');
const result=await esbuild.build({absWorkingDir:core,entryPoints:['dist/server.js'],bundle:true,platform:'node',target:'node'+lock.node,format:'cjs',mainFields:['module','main'],write:false,metafile:true,legalComments:'inline',sourcemap:false});
for(const output of Object.values(result.metafile.outputs))for(const i of output.imports)if(!i.external||!isBuiltin(i.path))throw Error('CANDIDATE_EXTERNAL_IMPORT');
const content=result.outputFiles[0].contents,bytes=gzipSync(content,{level:9});
const original=JSON.parse(readFileSync(path.join(pkg,'releases/build.json')));
const inputs={upstreamSha:lock.upstreamSha,coreTree:lock.coreTree,lockSha256:lock.lockSha256,node:lock.node,pnpm:lock.pnpm,
 patches:[...lock.patches,{file:patch,sha256:hash(readFileSync(path.join(vendor,patch))),purpose:'Add a distinguishable server export for controlled candidate compatibility only'}],
 recipeSha256:hash(readFileSync(new URL('./build-candidate.mjs',import.meta.url))),tsup:require('tsup/package.json').version,esbuild:esbuild.version};
const manifest={...original,...inputs,buildId:'po-controlled-b-'+hash(JSON.stringify(inputs)).slice(0,16),
 scope:'F1003_CONTROLLED_COMPATIBILITY_CANDIDATE_ONLY',controlledOnly:true,identity:'candidate-b-v1',
 artifactSha256:hash(bytes),contentSha256:hash(content),typesSha256:hash(readFileSync(path.join(core,'dist/server.d.ts'))),
 exports:[...original.exports,'INTERNAL_ENGINE_IDENTITY'].sort()};
if(manifest.contentSha256===original.contentSha256)throw Error('CANDIDATES_NOT_DISTINGUISHABLE');
const release=path.join(pkg,'releases/candidate-b');mkdirSync(release,{recursive:true});
const notices=readFileSync(path.join(pkg,'releases/THIRD_PARTY_NOTICES.json'));
const embed='// Generated controlled candidate B; original core A remains unchanged.\nexport const manifest = '+JSON.stringify(manifest)+';\nexport const packed = '+JSON.stringify(bytes.toString('base64'))+';\n';
const outputs={'build.json':JSON.stringify(manifest,null,2)+'\n','core.cjs.gz':bytes,'server.d.ts':readFileSync(path.join(core,'dist/server.d.ts')),'THIRD_PARTY_NOTICES.json':notices};
for(const [name,data] of Object.entries(outputs)){
 if(args.length){if(hash(readFileSync(path.join(release,name)))!==hash(data))throw Error('CANDIDATE_REPRODUCIBILITY_MISMATCH:'+name)}else writeFileSync(path.join(release,name),data);
}
const embedded=path.join(pkg,'src/frozen-candidate-b.server.mjs');
if(args.length){if(readFileSync(embedded,'utf8')!==embed)throw Error('CANDIDATE_EMBED_STALE')}else writeFileSync(embedded,embed);
json(path.join(work,'candidate-b-receipt.json'),{result:'PASS_CONTROLLED_B_REPRODUCED',...manifest,dependencyPreparation:'Reuse existing exact locked core dependencies; no installation or network',outputs:readdirSync(path.join(core,'dist')).filter(n=>n.startsWith('server.')).map(file=>({file,sha256:hash(readFileSync(path.join(core,'dist',file)))})),realCloudCalls:0,modelCalls:0,networkCalls:0,gate:'NOT_RUN'});
console.log(JSON.stringify({result:'PASS_CONTROLLED_B_REPRODUCED',buildId:manifest.buildId,artifactSha256:manifest.artifactSha256}));
