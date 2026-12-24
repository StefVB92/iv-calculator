"""D9.4 targeted validation with exact historical IV bytes and local synthetic commits."""
import hashlib, importlib.util, json, os, pathlib, subprocess, tempfile, unittest
ROOT=pathlib.Path.cwd()
def load(name):
    p=ROOT/'scripts'/name;spec=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
scan=load('timeline-db-scan.py');feed=load('timeline-db-feed.py')
files=[pathlib.Path(os.environ.get('IV_TIMELINE_REV3','iv-rev3-fixture.json')).read_bytes(),pathlib.Path('iv-baseline.json').read_bytes(),pathlib.Path('rev5-review/iv-rev5.json').read_bytes()]
commits=['702e5af4e5e60c9855b7ad494defdd3b1dcc853d','1096d2273bc919d7d11f9025c1b4c2946e2b138d','1bef0c169c935f18c9e1327cba71aaf469fba66b']
dates=['2026-12-06T05:21:15Z','2026-12-10T06:00:00Z','2026-12-23T05:05:43Z']
legacy='pokemon-database-v1.json';empty={'schema':1,'events':[],'incompleteSources':[]}
def exact_reader(commit,path):
    if path!=legacy: raise KeyError(path)
    return files[commits.index(commit)]
def catchup():
    contents=[scan.load('iv',c,exact_reader) for c in commits]
    return [scan.event('iv',commits[i],dates[i],contents[i-1][1],contents[i][1],contents[i][0]) for i in [1,2]]
def run_git(*args,env=None): return subprocess.check_output(['git',*args],env=env,stderr=subprocess.DEVNULL).decode().strip()
class Timeline(unittest.TestCase):
    def test_exact_missing_revisions(self):
        expected=['f58591765116c64f18ea06459b0eec1a575e62ff','5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab','a9408b636ecf8f1f400f075d7642dc6eaad29b0f']
        self.assertEqual([hashlib.sha1(b'blob '+str(len(x)).encode()+b'\0'+x).hexdigest() for x in files],expected)
        events=catchup();self.assertEqual([x['revision'] for x in events],[4,5]);self.assertEqual([x['commit'] for x in events],commits[1:]);self.assertEqual([x['date'] for x in events],dates[1:]);self.assertTrue(all('Pokémon forms:' in x['description'] for x in events))
        output=feed.merge(empty,{'schema':1,'events':events,'errors':{}});self.assertEqual(feed.merge(output,{'schema':1,'events':events,'errors':{}}),output)
        (ROOT/'timeline-catchup-check.json').write_text(json.dumps(output,ensure_ascii=False))
    def test_public_summary_pointer_and_no_private_details(self):
        raw=files[2];h=hashlib.sha256(raw).hexdigest();p=f'revisions/5-{h}.json';m={'schema':2,'database':'iv','version':5,'sha256':h,'file':p,'kind':'migration','private':{'data':'private synthetic ciphertext'}}
        table={legacy:raw,p:raw,'manifest.json':json.dumps(m).encode()};self.assertEqual(scan.load('iv','dummy',lambda c,p:table[p])[2],'migration');m['sha256']='0'*64;table['manifest.json']=json.dumps(m).encode()
        with self.assertRaises(ValueError):scan.load('iv','dummy',lambda c,p:table[p])
    def test_local_git_scan_metadata_noop_late_recovery(self):
        original=os.getcwd();prior=scan.SPECS['iv']
        with tempfile.TemporaryDirectory() as td:
            try:
                os.chdir(td);run_git('init','-q');run_git('config','user.name','I19 Test');run_git('config','user.email','i19@example.invalid')
                def add(raw,day,kind=None):
                    pathlib.Path(legacy).write_bytes(raw)
                    if kind:
                        version=json.loads(raw)['version'];h=hashlib.sha256(raw).hexdigest();p=f'revisions/{version}-{h}.json';pathlib.Path('revisions').mkdir(exist_ok=True);pathlib.Path(p).write_bytes(raw);pathlib.Path('manifest.json').write_text(json.dumps({'schema':2,'database':'iv','version':version,'sha256':h,'file':p,'kind':kind,'private':{'data':'synthetic'}}))
                    run_git('add','.');run_git('commit','-qm','Local synthetic fixture',env={**os.environ,'GIT_AUTHOR_DATE':day,'GIT_COMMITTER_DATE':day});return run_git('rev-parse','HEAD')
                base=add(files[0],dates[0]);r4=add(files[1],dates[1]);r5=add(files[2],dates[2]);migration=add(files[2],'2026-12-24T05:00:00Z','migration');pathlib.Path('status.json').write_text('synthetic status');run_git('add','.');run_git('commit','-qm','Status only');recovery=json.loads(files[1]);recovery['version']=6;r6=add(json.dumps(recovery).encode(),'2026-12-24T16:00:00Z','recovery');run_git('update-ref','refs/remotes/origin/pokemon-data',r6);scan.SPECS['iv']=('pokemon-data',base,3,legacy,1,'IV database');events=scan.scan('iv');self.assertEqual([e['revision'] for e in events],[4,5,6]);self.assertEqual([e['commit'] for e in events],[r4,r5,r6]);self.assertTrue(events[-1]['description'].startswith('Recovered a verified'));self.assertNotIn(migration,[e['commit'] for e in events])
                # Failed later scan retains previous entries and exposes only the DB name.
                prior_feed=feed.merge(empty,{'schema':1,'events':events,'errors':{}});partial=feed.merge(prior_feed,{'schema':1,'events':[],'errors':{'iv':'synthetic private diagnostic'}});self.assertEqual(partial['events'],prior_feed['events']);self.assertEqual(partial['incompleteSources'],['iv']);self.assertNotIn('private diagnostic',json.dumps(partial))
            finally:scan.SPECS['iv']=prior;os.chdir(original)
    def test_refuse_extra_private_fields(self):
        event={**catchup()[0],'privateReport':'synthetic private details'}
        with self.assertRaises(ValueError):feed.merge(empty,{'schema':1,'events':[event],'errors':{}})
if __name__=='__main__':unittest.main(verbosity=2)
