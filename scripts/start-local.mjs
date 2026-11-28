import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const mode=process.argv[2]||'dev';
if(process.platform!=='win32'){
  console.error('This launcher uses Windows PowerShell. On another platform run Docker Compose with the existing backend/.env, then npm run dev:ui.');process.exit(1);
}
const psArgs=['-NoLogo','-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(root,'Start-StageFront.ps1'),'-Mode',mode==='dev'?'Backend':'Web'];
if(process.argv.includes('--skip-build'))psArgs.push('-SkipBuild');
const startup=spawn('powershell.exe',psArgs,{cwd:root,stdio:'inherit',windowsHide:true});
let active=startup;
startup.on('error',error=>{console.error(`Cannot start StageFront: ${error.message}`);process.exitCode=1;});
startup.on('exit',code=>{
  if(code!==0){process.exitCode=code||1;return;}
  if(mode!=='dev')return;
  console.log('\nStarting the website development server. The live backend is ready.\n');
  active=spawn(process.execPath,[path.join(root,'frontend','node_modules','vite','bin','vite.js'),'--host','127.0.0.1'],{cwd:path.join(root,'frontend'),stdio:'inherit',windowsHide:true});
  active.on('error',error=>{console.error(error.message);process.exitCode=1;});active.on('exit',exit=>{process.exitCode=exit||0;});
});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{active.kill(signal);});
