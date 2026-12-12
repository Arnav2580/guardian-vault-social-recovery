import {spawnSync} from 'node:child_process';
const command=process.platform==='win32'?'node_modules/@foundry-rs/forge-win32-amd64/bin/forge.exe':'forge';
const result=spawnSync(command,process.argv.slice(2),{stdio:'inherit'});
if(result.error)console.error('Install Foundry first: https://getfoundry.sh',result.error.message);
process.exit(result.status??1);
