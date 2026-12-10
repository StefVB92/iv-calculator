import tempfile, pathlib, os, subprocess, json, hashlib, stat
root=pathlib.Path(__file__).resolve().parents[1]; cli=root/'scripts/rocket/private-check.mjs'; tests=0

def ok(v):
 global tests
 assert v; tests+=1

with tempfile.TemporaryDirectory(prefix='iv-rocket-fixture-') as td:
 p=pathlib.Path(td); data_dir=p/'private'; iv_path=p/'iv.json'; raw_path=p/'raw.json'; mock=p/'mock.mjs'; marker=p/'fetch-count'; mode=p/'mode'
 types='normal fire water electric grass ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy'.split()
 names=['Alpha','Beta']; iv={'schema':1,'version':1,'simulated':False,'data':{'groups':[{'name':n,'dex':i+1,'forms':[{'id':n.lower(),'name':n,'types':['normal'],'shadow':True}]} for i,n in enumerate(names)]}}
 iv_path.write_text(json.dumps(iv)); raw={label:[{'slot':i,'is_encounter':i==1,'pokemons':[{'name':'Alpha','shiny_available':False,'asset_url':'https://example.invalid/fixture.png'}]} for i in [1,2,3]] for label in ['Giovanni','Arlo','Cliff','Sierra']+[t.capitalize()+'-type Male Grunt' for t in types]};raw_path.write_text(json.dumps(raw));mode.write_text('ok')
 mock.write_text('''import fs from 'node:fs'; import crypto from 'node:crypto';
 const dir=process.env.MOCK_DIR;globalThis.fetch=async (url,opts)=>{fs.appendFileSync(dir+'/fetch-count','x');if(fs.readFileSync(dir+'/mode','utf8')==='offline')throw Error('offline');const stamp=new Date(Date.now()-10000).toISOString();const start=new Date(Date.now()-20000).toISOString();const end=new Date(Date.now()-5000).toISOString();const run={id:1,run_attempt:1,path:'.github/workflows/update-data.yml',name:'Update Data',head_branch:'main',status:'completed',conclusion:'success',run_started_at:start,updated_at:end};const u=String(url);if(u.includes('/actions/workflows/'))return Response.json({workflow_runs:[run]});if(u.includes('/attempts/'))return Response.json({jobs:[{id:2,run_id:1,name:'generate',status:'completed',conclusion:'success',steps:[{name:'Run archiver and scrapers',status:'completed',conclusion:'success'}]},{id:3,run_id:1,name:'publish / publish',status:'completed',conclusion:'success'}]});if(u.includes('/actions/jobs/'))return new Response(start+' --- Running RocketLineupScraper ---\\n'+stamp+' Successfully ran RocketLineupScraper');const bytes=fs.readFileSync(dir+'/raw.json');const digest=crypto.createHash('sha256').update(bytes).digest('hex');if(String(url).endsWith('manifest.json'))return new Response(JSON.stringify({files:{'rocket_lineups.json':{size:bytes.length,sha256:fs.readFileSync(dir+'/mode','utf8')==='bad'?'0'.repeat(64):digest,updated_at:'2026-01-01T00:00:00Z'}}}));if(String(url).endsWith('rocket_lineups.json'))return new Response(bytes);throw Error('unexpected URL')};''')
 def run(cmd,*args,expected=0,where=data_dir):
  r=subprocess.run(['node','--import',str(mock),str(cli),cmd,str(where),str(iv_path),*map(str,args)],env={**os.environ,'MOCK_DIR':str(p)},capture_output=True,text=True,timeout=10)
  ok(r.returncode==expected)
  ok('Alpha' not in r.stdout+r.stderr and 'Beta' not in r.stdout+r.stderr)
  return json.loads(r.stdout) if r.stdout else None
 def read():return json.loads((data_dir/'state.json').read_text())
 ok(run('init')['enabled'] is False);ok(stat.S_IMODE(data_dir.stat().st_mode)==0o700);ok(stat.S_IMODE((data_dir/'state.json').stat().st_mode)==0o600)
 ok(run('check')['status']=='paused');ok(not marker.exists());ok(run('enable')['enabled'] is True)
 r=run('check');ok(r['status']=='baseline-review');ok(r['revision'] is None);ok(r['pendingRevision']==1);ok(marker.read_text()=='xxxxxx');ok(run('approve',1,'0'*64,expected=1) is None);ok(read()['current'] is None)
 ok(run('approve',1,r['pendingHash'])['revision']==1);ok(read()['control']['reviewedChanges']==0);approved=read()['current'];ok('asset_url' not in json.dumps(approved))
 ok(run('check')['status']=='not-due');ok(marker.read_text()=='xxxxxx')
 mode.write_text('offline');ok(run('check-now',expected=2)['status']=='rejected');ok(read()['current']==approved);ok(run('status')['revision']==1)
 mode.write_text('bad');ok(run('check-now',expected=2)['status']=='rejected');ok(read()['current']==approved);ok(read()['consecutiveFailures']==2)
 mode.write_text('ok');raw['Arlo'][0]['pokemons'][0]['name']='Beta';raw_path.write_text(json.dumps(raw));r=run('check-now');ok(r['status']=='change-review');ok(run('approve',r['pendingRevision'],r['pendingHash'])['reviewedChanges']==1);ok(read()['current']['revision']==2)
 ok(run('pause')['enabled'] is False);ok(run('recover',1)['revision']==3);ok(read()['current']['data']==approved['data']);ok(read()['control']['reviewedChanges']==1)
 before=(data_dir/'state.json').read_bytes();(data_dir/'.lock').mkdir();ok(run('enable',expected=1) is None);ok((data_dir/'state.json').read_bytes()==before);(data_dir/'.lock').rmdir()
 ok(run('init',expected=1,where=root/'bad-state') is None);ok(not (root/'bad-state').exists());ok(not list(data_dir.glob('.state-*')))
 print(json.dumps({'native_cli_assertions':tests,'scope':'mock network, actual filesystem, permissions, lock, offline state, revisions and rollback'}))
