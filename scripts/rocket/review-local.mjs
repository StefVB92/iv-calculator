// Private local inspection only: never execute in public CI or upload output.
import fs from 'node:fs';
import {openState} from './system-transaction.mjs';
import {pendingReview,loadApprovedBaseline} from './production-review.mjs';
try{
 if(process.env.CI||process.env.GITHUB_ACTIONS||!process.stdout.isTTY||process.argv.length!==3)throw Error('Local interactive review required');
 const hex=process.env.ROCKET_STATE_KEY??'';
 if(!/^[a-f0-9]{64}$/.test(hex))throw Error('Invalid local key');
 const {iv}=loadApprovedBaseline();
 const record=openState(fs.readFileSync(process.argv[2],'utf8'),Buffer.from(hex,'hex'),iv);
 const review=pendingReview(record);
 if(!review)console.log('No candidate awaiting review');
 else console.log(JSON.stringify({...review,payload:JSON.parse(review.payload),previous:record.state.current?.data??null},null,2));
}catch{console.error('Private review failed. Check local encrypted state and key.');process.exitCode=1}
