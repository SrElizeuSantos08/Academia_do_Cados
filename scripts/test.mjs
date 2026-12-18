import {readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const tests=readdirSync(new URL('../tests/',import.meta.url)).filter(name=>name.endsWith('.test.mjs')).sort();
const failed=[];
const timeout=Number(process.env.ACADEMY_TEST_TIMEOUT_MS||120000);
if(!Number.isSafeInteger(timeout)||timeout<1000||timeout>3600000)throw new Error('Invalid ACADEMY_TEST_TIMEOUT_MS');
const started=Date.now();
for(const test of tests){
  console.log('\nTEST '+test);
  const result=spawnSync(process.execPath,['tests/'+test],{stdio:'inherit',timeout,killSignal:'SIGKILL'});
  if(result.error)console.error(result.error.message);
  if(result.status!==0||result.error)failed.push(test);
  if(result.signal)console.error('Test terminated: '+result.signal);
}
console.log('\n'+(tests.length-failed.length)+'/'+tests.length+' test files passed.');
console.log('Total duration: '+(Date.now()-started)+' ms');
if(failed.length){console.error('Failed: '+failed.join(', '));process.exitCode=1;}
