import {mkdtemp,mkdir,readFile,writeFile,copyFile,cp,readdir,rm,realpath} from 'node:fs/promises';
import {execFile} from 'node:child_process';import {promisify} from 'node:util';import {createHash} from 'node:crypto';import path from 'node:path';
const app='/Users/anray/Documents/project/zhiqiran/zhiqiranxyz/apps/learn',bundle='/Users/anray/.cache/codex-runtimes/codex-primary-runtime/dependencies';
const {converterSandboxProfile}=await import(app+'/.output/package-worker/document.mjs');
const manifest=JSON.parse(await readFile(app+'/content/private/fde-edition/generated.json','utf8'));manifest.files=manifest.files.map(f=>({...f,id:f.day,path:f.file,mime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));const unused=null,result={result:'FAIL',renderer:'documents/render_docx.py',network:'native sandbox deny network',inputs:[]};
const out=app+'/.artifacts/edition-canonical';await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const f of manifest.files.filter(f=>f.mime.includes('wordprocessingml'))){
 const dir=await realpath(await mkdtemp('/private/tmp/f0702-qa-'));try{
  await mkdir(dir+'/home');await copyFile(app+'/content/private/fde-edition/'+f.path,dir+'/source.docx');await copyFile('/Users/anray/.codex/plugins/cache/openai-primary-runtime/documents/26.1017.22136/skills/documents/render_docx.py',dir+'/render_docx.py');
  await writeFile(dir+'/profile.sb',converterSandboxProfile(dir,bundle));await writeFile(dir+'/fonts.conf','<?xml version="1.0"?><fontconfig><dir>/System/Library/Fonts</dir><dir>'+bundle+'/native/libreoffice-headless/libreoffice/LibreOfficeDev.app/Contents/Resources/fonts/truetype</dir><cachedir>'+dir+'/font-cache</cachedir></fontconfig>');
  await writeFile(dir+'/run_render.py', `import importlib.util,tempfile,os\nspec=importlib.util.spec_from_file_location('canonical_renderer',${JSON.stringify(dir+'/render_docx.py')})\nm=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)\n# Preserve the sandbox job temp root; the upstream helper otherwise forces /private/tmp.\ntempfile.tempdir=${JSON.stringify(dir)}\nm._default_macos_tmpdir_for_soffice=lambda:None\nm.main()\n`);
  const r=await promisify(execFile)('/usr/bin/sandbox-exec',['-f',dir+'/profile.sb',bundle+'/python/bin/python3',dir+'/run_render.py',dir+'/source.docx','--output_dir',dir+'/render','--emit_pdf','--verbose'],{cwd:dir,env:{PATH:'/usr/bin:/bin',HOME:dir+'/home',TMPDIR:dir,LANG:'en_US.UTF-8',FONTCONFIG_FILE:dir+'/fonts.conf'},timeout:60000,maxBuffer:2*1024*1024});
  await cp(dir+'/render',out+'/'+f.id,{recursive:true});await writeFile(out+'/'+f.id+'/render.log',r.stdout+r.stderr);
  const pages=(await readdir(out+'/'+f.id)).filter(n=>/^page-\d+\.png$/.test(n)).sort();if(!pages.length)throw Error('NO_CANONICAL_PAGES');
  result.inputs.push({id:f.id,path:f.path,sha256:f.sha256,pages:await Promise.all(pages.map(async n=>({file:f.id+'/'+n,sha256:createHash('sha256').update(await readFile(out+'/'+f.id+'/'+n)).digest('hex')})))});
 }finally{await rm(dir,{recursive:true,force:true});}
}
result.result='PASS_CANONICAL_NATIVE_DOCX_RENDER';await writeFile(out+'/receipt.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({result:result.result,files:result.inputs.length,pages:result.inputs.reduce((a,f)=>a+f.pages.length,0),network:result.network}));
