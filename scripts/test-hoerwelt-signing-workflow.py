import hashlib, json, os, pathlib, subprocess, tempfile, yaml

workflow_path = pathlib.Path(__file__).resolve().parent.parent / '.github/workflows/hoerwelt-build.yml'
doc = yaml.safe_load(workflow_path.read_text())
jobs = doc['jobs']
gate = jobs['sign']['if']
for required in ("github.ref_protected", "inputs.reviewed_sha == github.sha",
                 "github.event_name == 'workflow_dispatch'", "refs/heads/hoerwelt-release",
                 "needs.build.outputs.build-attempt"):
    assert required in gate
assert jobs['sign']['needs'] == ['build', 'verify']
assert jobs['verify']['needs'] == ['build', 'check-ha']
assert jobs['sign']['permissions'] == {}
assert jobs['sign']['environment'] == 'hoerwelt-signing'
assert not any('secrets.' in str(j) for key, j in jobs.items() if key != 'sign')
assert not any('checkout' in s.get('uses', '') for s in jobs['sign']['steps'])
for job in jobs.values():
    for step in job['steps']:
        if 'uses' in step:
            assert len(step['uses'].rsplit('@', 1)[1]) == 40
        if 'run' in step:
            subprocess.run(['bash','-n'],input=step['run'],text=True,check=True)

verify = jobs['verify']['steps'][0]['run']
for android, ha in [('success','success'),('failure','success'),('success','cancelled'),
                    ('skipped','success'),('success','failure')]:
    actual = subprocess.run(['bash','-e','-c',verify],env={**os.environ,'ANDROID_RESULT':android,'HA_RESULT':ha})
    assert (actual.returncode == 0) == (android == ha == 'success')
    print(f'CI {android}/{ha} checked')

step = next(s['run'] for s in jobs['sign']['steps'] if s.get('name','').startswith('Verify candidate'))
apk = b'synthetic unsigned APK bytes'
digest = hashlib.sha256(apk).hexdigest()
identity = dict(repository='4meinereiner/freekiosk',ref='refs/heads/hoerwelt-release',
                commit='a'*40,workflow='4meinereiner/freekiosk/.github/workflows/hoerwelt-build.yml@refs/heads/hoerwelt-release',
                run='123',attempt='1',apk_sha256=digest)
env = {**os.environ,'EXPECTED_APK':digest,'ARTIFACT_ID':'999','GITHUB_REPOSITORY':identity['repository'],
       'GITHUB_REF':identity['ref'],'GITHUB_SHA':identity['commit'],'GITHUB_WORKFLOW_REF':identity['workflow'],
       'GITHUB_RUN_ID':identity['run'],'GITHUB_RUN_ATTEMPT':identity['attempt']}
report = {'status':'available','results':[[{'package':{'name':'sample'},'version':'1'},{}]]}
with tempfile.TemporaryDirectory() as tmp:
    p=pathlib.Path(tmp)/'candidate'
    p.mkdir()
    def check(label,good,apk_bytes=apk,record=None,osv=None,env_override=None):
        (p/'app-unsigned.apk').write_bytes(apk_bytes)
        (p/'build.json').write_text(json.dumps(identity if record is None else record))
        (p/'maven-osv.json').write_text(json.dumps(report if osv is None else osv))
        r=subprocess.run(['bash','-e','-c',step],cwd=tmp,env={**env,**(env_override or {})})
        assert (r.returncode==0)==good,label
        print(label, 'OK')
    check('approved fixture',True)
    check('different APK',False,apk_bytes=apk+b'x')
    for field in ('repository','commit','ref','workflow','run','attempt'):
        check('different '+field,False,record={**identity,field:'wrong'})
    check('invalid artifact id',False,env_override={'ARTIFACT_ID':'1,2'})
    check('OSV unavailable',False,osv={'status':'unavailable','results':[]})
    check('empty OSV results',False,osv={'status':'available','results':[]})
    check('unreviewed native advisory',False,osv={'status':'available','results':[[{}, {'vulns':[{'id':'TEST-ONLY'}]}]]})
