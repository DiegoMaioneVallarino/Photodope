"""Offline structural validation only; semantic validation is in @graphics/graph-document."""
import json
from pathlib import Path
from copy import deepcopy
from jsonschema import Draft202012Validator
root=Path(__file__).resolve().parents[2]
schema=json.loads((root/'schemas/graph/v1/document.schema.json').read_text(encoding='utf-8'))
fixture=json.loads((root/'fixtures/graph-document-v1.json').read_text(encoding='utf-8'))
Draft202012Validator.check_schema(schema)
v=Draft202012Validator(schema)
assert v.is_valid(fixture)
for path,value in [(('version',),2),(('spatial','width'),0),(('temporal','clock','kind'),'media'),(('resources',0,'hash'),'../image.png'),(('nodes',0,'version'),0),(('parameters',0,'source','keys',0,'interpolation'),'unknown')]:
    d=deepcopy(fixture); target=d
    for k in path[:-1]: target=target[k]
    target[path[-1]]=value
    assert not v.is_valid(d),path
print('7 structural graph schema cases passed (Python).')
