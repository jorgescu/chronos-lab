"""Exercise the validator on rehashed invalid payloads as well as plain corruption."""
import copy
import json
from run import DIST, compact, digest, validate

record=json.loads((DIST/'evidence.json').read_text())
validate(record)
for field, replacement in (
    ('inputs', {}),
    ('schemaVersion','2.0'),
    ('history',[]),
    ('formal', {**record['formal'],'raw':record['formal']['raw'].replace('propext','sorryAx')}),
    ('benchmark', {**record['benchmark'],'raw':''}),
    ('testing', {**record['testing'],'status':'skipped'}),
    ('sha256','0'*64),
):
    bad=copy.deepcopy(record)
    del bad['sha256']
    bad[field]=replacement
    if field!='sha256':
        bad['sha256']=digest(compact(bad).encode())
    try:
        validate(bad)
    except ValueError:
        print('Correctly rejected',field)
    else:
        raise RuntimeError('Accepted invalid '+field)
