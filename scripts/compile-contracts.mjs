import solc from 'solc';
import fs from 'node:fs';
const input = {language:'Solidity', sources:{'GuardianAccount.sol':{content:fs.readFileSync('contracts/GuardianAccount.sol','utf8')}},settings:{optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}};
const result=JSON.parse(solc.compile(JSON.stringify(input),{import:path=>{try{return {contents:fs.readFileSync('node_modules/'+path,'utf8')}}catch{return {error:'Import not found: '+path}}}}));
for(const error of result.errors||[]) console.error(error.formattedMessage);
if((result.errors||[]).some(error=>error.severity==='error')) process.exit(1);
const contract=result.contracts['GuardianAccount.sol'].GuardianAccount;
fs.writeFileSync('src/account-artifact.json',JSON.stringify({abi:contract.abi,bytecode:'0x'+contract.evm.bytecode.object}));
