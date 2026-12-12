import {test} from 'node:test';
import assert from 'node:assert/strict';
import {splitVss,verifyVss,combineVss} from '../src/vss.js';
test('every three-share combination recovers the scalar',()=>{const secret='01'.padStart(64,'0');const {manifest,shares}=splitVss(secret);for(let a=0;a<3;a++)for(let b=a+1;b<4;b++)for(let c=b+1;c<5;c++)assert.equal(combineVss([shares[a],shares[b],shares[c]],manifest),secret);});
test('rejects altered shares, duplicate shares and insufficient shares',()=>{const {manifest,shares}=splitVss('02'.padStart(64,'0'));assert.equal(verifyVss({...shares[0],y:'ff'.repeat(32)},manifest),false);assert.throws(()=>combineVss(shares.slice(0,2),manifest));assert.throws(()=>combineVss([shares[0],shares[0],shares[1]],manifest));});
test('rejects a different backup set',()=>{const a=splitVss('03'.padStart(64,'0')),b=splitVss('04'.padStart(64,'0'));assert.equal(verifyVss(a.shares[0],b.manifest),false);});
