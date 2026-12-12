import {BrowserProvider,Contract,ContractFactory,Interface,AbiCoder,keccak256,getBytes,parseEther,toBeHex,concat,zeroPadValue,isAddress} from 'ethers';
import artifact from './account-artifact.json';
import {splitVss,verifyVss,combineVss} from './vss.js';
const EP='0x0000000071727De22E5E9d8BAf0edAc6f37da032';
const $=id=>document.getElementById(id);
let provider,signer,account,lastOp,requestId=0;
const status=text=>{$('status').textContent=text;};
async function connect(){
 if(!window.ethereum)throw Error('Install or enable a browser wallet extension.');
 await window.ethereum.request({method:'eth_requestAccounts'});
 try{await window.ethereum.request({method:'wallet_switchEthereumChain',params:[{chainId:'0x14a34'}]});}catch(error){if(error.code!==4902)throw error;await window.ethereum.request({method:'wallet_addEthereumChain',params:[{chainId:'0x14a34',chainName:'Base Sepolia',nativeCurrency:{name:'Test ETH',symbol:'ETH',decimals:18},rpcUrls:['https://sepolia.base.org'],blockExplorerUrls:['https://sepolia.basescan.org']}]});}
 provider=new BrowserProvider(window.ethereum);signer=await provider.getSigner();
 if((await provider.getNetwork()).chainId!==84532n)throw Error('Base Sepolia required');
 $('connection').textContent=await signer.getAddress()+' · Base Sepolia';
 if($('account').value)account=new Contract($('account').value,artifact.abi,signer);
}
async function ready(){await connect();if(!account)throw Error('Deploy or enter an account first');}
async function refresh(){
 if(!account)return;
 const [owner,epoch,id,candidate,votes,readyAt]=await Promise.all([account.owner(),account.ownerEpoch(),account.recoveryId(),account.proposedOwner(),account.approvals(),account.readyAt()]);
 $('account-state').textContent=`Address: ${await account.getAddress()}\nOwner: ${owner}\nOwnership epoch: ${epoch}\nRecovery #${id}: ${candidate}\nApprovals: ${votes}/3\nReady: ${readyAt===0n?'threshold not met':new Date(Number(readyAt)*1000).toISOString()}`;
}
async function transaction(promise){const tx=await promise;status('Submitted: '+tx.hash);await tx.wait();status('Confirmed: https://sepolia.basescan.org/tx/'+tx.hash);await refresh();}
function bind(id,fn){$(id).onclick=async()=>{const button=$(id);button.disabled=true;try{await fn();}catch(e){status(e.shortMessage||e.message);}finally{button.disabled=false;}};}
bind('connect',connect);
bind('deploy',async()=>{await connect();const guardians=$('guardians').value.trim().split(/\s+/);if(guardians.length!==5||!guardians.every(isAddress)||new Set(guardians.map(g=>g.toLowerCase())).size!==5)throw Error('Enter five distinct addresses');if(await provider.getCode(EP)==='0x')throw Error('EntryPoint v0.7 is missing on this chain');const factory=new ContractFactory(artifact.abi,artifact.bytecode,signer);const deployed=await factory.deploy(EP,await signer.getAddress(),guardians);status('Deployment submitted: '+deployed.deploymentTransaction().hash);await deployed.waitForDeployment();$('account').value=await deployed.getAddress();account=deployed;await refresh();status('Deployed: https://sepolia.basescan.org/address/'+$('account').value);});
bind('load',async()=>{await connect();if(!isAddress($('account').value)||await provider.getCode($('account').value)==='0x')throw Error('No contract at this address');account=new Contract($('account').value,artifact.abi,signer);await refresh();});
bind('start',async()=>{await ready();await transaction(account.initiateRecovery($('candidate').value));});
bind('approve',async()=>{await ready();await transaction(account.approveRecovery(await account.recoveryId()));});
bind('cancel',async()=>{await ready();await transaction(account.cancelRecovery());});
bind('finalize',async()=>{await ready();await transaction(account.finalizeRecovery(await account.recoveryId()));});
const args=()=>[$('target').value,parseEther($('value').value),$('data').value];
bind('execute',async()=>{await ready();await transaction(account.execute(...args()));});
async function rpc(method,params){const url=new URL($('bundler').value);if(url.protocol!=='https:')throw Error('HTTPS bundler endpoint required');const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:++requestId,method,params})});const json=await response.json();if(json.error)throw Error(json.error.message);return json.result;}
const pair=(a,b)=>concat([zeroPadValue(toBeHex(a),16),zeroPadValue(toBeHex(b),16)]);
bind('userop',async()=>{
 await ready();if((await account.owner()).toLowerCase()!==(await signer.getAddress()).toLowerCase())throw Error('Connect the owner to sign a UserOperation');
 if(BigInt(await rpc('eth_chainId',[]))!==84532n)throw Error('Bundler must use Base Sepolia');
 const supported=await rpc('eth_supportedEntryPoints',[]);if(!supported.some(a=>a.toLowerCase()===EP.toLowerCase()))throw Error('Bundler must support EntryPoint v0.7');
 const entry=new Contract(EP,['function getNonce(address,uint192) view returns(uint256)','function getUserOpHash((address sender,uint256 nonce,bytes initCode,bytes callData,bytes32 accountGasLimits,uint256 preVerificationGas,bytes32 gasFees,bytes paymasterAndData,bytes signature)) view returns(bytes32)'],provider);
 const fees=await provider.getFeeData();
 const op={sender:await account.getAddress(),nonce:toBeHex(await entry.getNonce(await account.getAddress(),0)),callData:new Interface(artifact.abi).encodeFunctionData('execute',args()),callGasLimit:'0x186a0',verificationGasLimit:'0x493e0',preVerificationGas:'0xc350',maxFeePerGas:toBeHex(fees.maxFeePerGas??fees.gasPrice),maxPriorityFeePerGas:toBeHex(fees.maxPriorityFeePerGas??0n),signature:'0x'+'11'.repeat(64)+'1b'};
 const estimate=await rpc('eth_estimateUserOperationGas',[op,EP]);for(const field of ['callGasLimit','verificationGasLimit','preVerificationGas'])op[field]=toBeHex(BigInt(estimate[field])*120n/100n);
 const packed={sender:op.sender,nonce:op.nonce,initCode:'0x',callData:op.callData,accountGasLimits:pair(op.verificationGasLimit,op.callGasLimit),preVerificationGas:op.preVerificationGas,gasFees:pair(op.maxPriorityFeePerGas,op.maxFeePerGas),paymasterAndData:'0x',signature:'0x'};
 const hash=await entry.getUserOpHash(packed);const epoch=await account.ownerEpoch();op.signature=await signer.signMessage(getBytes(keccak256(AbiCoder.defaultAbiCoder().encode(['bytes32','uint256'],[hash,epoch]))));
 lastOp=await rpc('eth_sendUserOperation',[op,EP]);status('UserOperation submitted (not yet confirmed): '+lastOp);
});
bind('receipt',async()=>{if(!lastOp)throw Error('Submit a UserOperation first');const receipt=await rpc('eth_getUserOperationReceipt',[lastOp]);status(receipt?JSON.stringify(receipt,null,2):'Pending');await refresh();});
bind('vss-generate',()=>{let backup;while(!backup){try{backup=splitVss(Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''));}catch{}}$('manifest').value=JSON.stringify(backup.manifest,null,2);$('vss-shares').value=JSON.stringify(backup.shares,null,2);$('vss-result').textContent='Five example shares generated. Keep any three to reconstruct.';});
bind('vss-verify',()=>{const manifest=JSON.parse($('manifest').value),shares=JSON.parse($('vss-shares').value);if(!Array.isArray(shares))throw Error('Shares must be a JSON array');const valid=shares.map(s=>verifyVss(s,manifest));$('vss-result').textContent='Verification: '+valid.join(', ');const secret=combineVss(shares,manifest);$('vss-result').textContent+='\nRecovered disposable example scalar: '+secret;});
