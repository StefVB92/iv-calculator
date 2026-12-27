import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {FORMATS} from './source-projection.mjs';
export function readFixture(dir){
if(!dir)throw Error('Usage: node scripts/i21-data/test-source-projection.mjs SNAPSHOT_DIR');
const read=name=>readFileSync(join(dir,name));
return {
 databaseBytes:read('db.json'),availabilityBytes:read('availability.json'),
 gameMasterBytes:read('gm.json'),licenseBytes:read('LICENSE'),
 rankingBytes:Object.fromEntries(Object.keys(FORMATS).map(cap=>[cap,read(cap+'.json')])),
 pins:{
   commit:'2b9adddd7822643eb81a606d2669f2cdca561c84',
   database:'a9408b636ecf8f1f400f075d7642dc6eaad29b0f',
   availability:'ca8effcee682c9fcf1d507ca3716d09c874274cd',
   license:'19295f2ae4280e78e4ac77cd70cbcb6089dd3f6e',
   gameMaster:'dd1a739086bc3575f4b4a3f0449d39d4aa1478a8',
   rankings:{500:'cf1cdae1d2aa1f0b6ea1d0b9652aebc00f252cb7',1500:'5257e78e99c20be70685bcd1725dd75c6d43eab3',2500:'20d2bfd35984f51f8fcdaabfb614cb57410d668b',10000:'3e753e7a7d4c8a303bf98b315b75c75e1f6a2669'}
 }
};
}
