"""Offline cross-language schema example. Requires jsonschema; does not call Photodope."""
import json
from pathlib import Path
from jsonschema import Draft202012Validator
root = Path(__file__).resolve().parents[2]
folder = root / 'schemas' / 'photodope' / 'v1'
fixtures = json.loads((root / 'fixtures' / 'api-contract-v1.json').read_text(encoding='utf-8'))
count = 0
for kind in ('request', 'response'):
    schema = json.loads((folder / f'action-{kind}.schema.json').read_text(encoding='utf-8'))
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema)
    for case in fixtures[kind + 's']:
        assert validator.is_valid(case['value']) == case['valid'], case['name']
        count += 1
print(f'{count} JSON Schema fixtures passed (Python).')
