import {kemExperiment,createReceiptSigner} from './pqc.mjs';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,generateKeyPairSync,sign,verify} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const runs=30,kem=Array.from({length:runs},kemExperiment);
console.log('ML-KEM-768 local experiment (not network encryption)',{runs,allMatched:kem.every(x=>x.matched),ciphertextBytes:kem[0].ciphertextBytes,...Object.fromEntries(['keygenMs','encapsulateMs','decapsulateMs'].map(k=>[k,kem.reduce((s,x)=>s+x[k],0)/runs]))});
const message=Buffer.from('Cup & Go receipt benchmark v1');
for(const algorithm of ['ed25519','ml-dsa-65']){
 const {privateKey,publicKey}=generateKeyPairSync(algorithm);let signMs=0,verifyMs=0,bytes=0;
 for(let i=0;i<runs;i++){const start=performance.now(),signature=sign(null,message,privateKey),mid=performance.now();if(!verify(null,message,publicKey,signature))throw Error('Verification failed');signMs+=mid-start;verifyMs+=performance.now()-mid;bytes=signature.length;}
 console.log({algorithm,runs,averageSignMs:signMs/runs,averageVerifyMs:verifyMs/runs,signatureBytes:bytes});
}
