import { secp256k1 } from '@noble/curves/secp256k1';
const Point=secp256k1.ProjectivePoint;
const N=secp256k1.CURVE.n;
const mod=x=>((x%N)+N)%N;
const hex=x=>x.toString(16).padStart(64,'0');
function randomScalar(){let x;do{x=BigInt('0x'+Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''));}while(x>=N);return x;}
const point=x=>x===0n?Point.ZERO:Point.BASE.multiply(x);
const encode=p=>p.equals(Point.ZERO)?'identity':p.toHex(true);
const decode=s=>s==='identity'?Point.ZERO:Point.fromHex(s);
export function splitVss(secretHex){
 if(!/^[0-9a-f]{64}$/i.test(secretHex))throw Error('Expected a 32-byte hex scalar');
 const secret=BigInt('0x'+secretHex);if(secret===0n||secret>=N)throw Error('Invalid secp256k1 scalar');
 const coefficients=[secret,randomScalar(),randomScalar()];
 const commitments=coefficients.map(x=>encode(point(x)));
 const setId=crypto.randomUUID();
 const shares=Array.from({length:5},(_,i)=>{const x=BigInt(i+1);return {version:1,setId,x:i+1,y:hex(mod(secret+coefficients[1]*x+coefficients[2]*x*x))};});
 return {manifest:{version:1,setId,threshold:3,total:5,commitments},shares};
}
export function verifyVss(share,manifest){
 try{
 if(manifest.version!==1||manifest.threshold!==3||manifest.total!==5||manifest.commitments.length!==3||share.version!==1||share.setId!==manifest.setId||!Number.isInteger(share.x)||share.x<1||share.x>5||!/^[0-9a-f]{64}$/i.test(share.y))return false;
 const y=BigInt('0x'+share.y);if(y>=N)return false;
 let expected=Point.ZERO,power=1n;
 for(const commitment of manifest.commitments){const c=decode(commitment);expected=expected.add(c.equals(Point.ZERO)?c:c.multiply(power));power=mod(power*BigInt(share.x));}
 return point(y).equals(expected);
 }catch{return false;}
}
function inverse(x){let a=mod(x),b=N,u=1n,v=0n;while(b){const q=a/b;[a,b]=[b,a-q*b];[u,v]=[v,u-q*v];}if(a!==1n)throw Error('Non-invertible coordinate');return mod(u);}
export function combineVss(shares,manifest){
 if(shares.length<3||shares.length>5||new Set(shares.map(s=>s.x)).size!==shares.length||!shares.every(s=>verifyVss(s,manifest)))throw Error('Need 3–5 distinct valid shares from the trusted manifest');
 let secret=0n;
 shares.forEach((s,i)=>{let basis=1n;shares.forEach((other,j)=>{if(i!==j)basis=mod(basis*mod(-BigInt(other.x))*inverse(BigInt(s.x-other.x)));});secret=mod(secret+BigInt('0x'+s.y)*basis);});
 if(secret===0n||!point(secret).equals(decode(manifest.commitments[0])))throw Error('Reconstruction failed');
 return hex(secret);
}
