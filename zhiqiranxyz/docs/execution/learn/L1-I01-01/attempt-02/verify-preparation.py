"""Validate the local preparation package, without environment access or cloud clients."""
from copy import deepcopy
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess

here = Path(__file__).resolve().parent
repo = here.parents[5]
base = '442e7b77f0dfcece6074074acc2995f7572071b0'
source = '039cd7331af6616e2c1eb9e3745164743489be14'
packet_dir = repo / 'zhiqiranxyz/docs/admission/l1-i01'
previous = here.parent / 'attempt-01'


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def validate(packet, plan, resource_ids):
    require(packet['documentKind'] == 'L1_I01_AUTHORIZATION_REQUEST', 'packet kind')
    require(packet['status'] == 'DRAFT' and packet['actualAdmission'] == 'BLOCKED', 'draft cannot grant admission')
    require(packet['candidate']['sourceSha'] == plan['baselineCandidateSha'] == source, 'candidate binding')
    require(packet['candidate']['units'] == ['learn-web', 'learn-worker', 'learn-converter', 'www'], 'L1 unit scope')
    require(packet['candidate']['samples'] == ['D02', 'D06', 'D16'], 'sample scope')
    require(packet['constraints'] == {
        'credentialMaterial': 'SECRET_REFERENCES_ONLY', 'ddl': 'SEPARATE_ADMIN_APPROVAL',
        'cleanup': 'APPROVED_RUN_PREFIX_ONLY', 'unknownWrite': 'QUERY_ONLY', 'productionTraffic': False,
        'publicRelease': False, 'adpFdeOpen': False, 'flowAutoEnable': False,
    }, 'bounded action constraints')
    require(plan['status'] == 'PROPOSED_NOT_REGISTERED' and plan['requiresCandidateRevalidationOnInputChange'] is True,
            'registration status and F revalidation')
    registration = plan['registration']
    require(registration['task'] == 'L1-I01' and registration['stage'] == 'I', 'stage selection')
    require(registration['registrationState'] == 'MISSING_STAGE_ASSERTIONS', 'actual runner still missing')
    cases = plan['cases']
    ids = [row['id'] for row in cases]
    require(len(ids) == len(set(ids)) == 18, 'complete distinct assertion set')
    require(registration['assertions'] == ids, 'registry assertion completeness')
    require(registration['files'] == list(dict.fromkeys(row['file'] for row in cases)), 'registry file completeness')
    require(len(registration['files']) == 7 and all(re.fullmatch(r'tests/integration/l1-i01-[a-z]+\.test\.ts', file)
            for file in registration['files']), 'integration paths only')
    actions = packet['actions']
    action_map = {row['id']: row for row in actions}
    require(len(action_map) == len(actions) == 8, 'distinct action approvals')
    require(all(row['approvalStatus'] == 'NOT_GRANTED' for row in actions), 'ungranted template')
    require({row['resourceGap'] for row in cases} == resource_ids - {'I01-AUTHZ'}, 'resource coverage')
    require(all(row['status'] == 'NOT_RUN' and row['prerequisite'] and row['assertion'] and row['requiredEvidence']
                for row in cases), 'cases need actual execution evidence')
    for row in cases:
        require(row['approval'] in action_map, 'approval reference')
        action = action_map[row['approval']]
        require(row['id'].removeprefix('L1I01-') in action['covers'], 'action scope covers case')
        require(row['resourceGap'] == action['resourceGap'], 'action resource scope')
    require({name for row in actions for name in row['covers']} == {name.removeprefix('L1I01-') for name in ids},
            'action coverage completeness')
    rules = plan['executionRules']
    require(rules['mode'] == 'EXPLICIT_REAL' and rules['fixturesAllowed'] is False and rules['emptySkipTodoAllowed'] is False,
            'real evidence only')
    require(rules['unknownSideEffect'] == 'QUERY_ONLY' and rules['sourceMutation'] == 'STOP_AND_RETURN_TO_F',
            'unknown and source fences')
    require(rules['resultWithoutExecution'] == 'NOT_RUN', 'no inferred execution')
    require(plan['resultContract']['automaticGatePass'] is False, 'no automatic Gate promotion')


def missing_fields(value, path=''):
    if value is None:
        return [path]
    if isinstance(value, dict):
        return [item for key, child in value.items() for item in missing_fields(child, f'{path}.{key}' if path else key)]
    if isinstance(value, list):
        return [item for index, child in enumerate(value) for item in missing_fields(child, f'{path}[{index}]')]
    return []


def check_no_credentials(value):
    if isinstance(value, dict):
        for key, child in value.items():
            require(key not in {'password', 'privateKey', 'accessKeyId', 'accessKeySecret', 'securityToken'}, 'credential material field')
            check_no_credentials(child)
    elif isinstance(value, list):
        for child in value:
            check_no_credentials(child)


def main():
    packet = json.loads((packet_dir / 'authorization-request.json').read_text())
    plan = json.loads((packet_dir / 'integration-registration-plan.json').read_text())
    matrix = json.loads((previous / 'resource-matrix.json').read_text())
    resource_ids = {row['id'] for row in matrix['entries']}
    validate(packet, plan, resource_ids)
    check_no_credentials(packet)
    checks = ['candidate and first-batch scope', 'seven resource gaps covered', 'eight distinct approval scopes',
              'eighteen distinct evidence-bearing cases', 'seven integration file registrations planned',
              'real-only and unknown-write constraints', 'secret references and missing fields explicit']
    for label, mutate in [
        ('rejects asserted approval', lambda p, s: p.update(status='APPROVED')),
        ('rejects missing assertion', lambda p, s: s['cases'].pop()),
        ('rejects fixture acceptance', lambda p, s: s['executionRules'].update(fixturesAllowed=True)),
        ('rejects action without matching case scope', lambda p, s: p['actions'][0]['covers'].pop()),
    ]:
        p, s = deepcopy(packet), deepcopy(plan)
        mutate(p, s)
        try:
            validate(p, s, resource_ids)
        except ValueError:
            checks.append(label)
        else:
            raise ValueError('negative package check unexpectedly accepted')
    gate_path = repo / 'zhiqiranxyz' / packet['candidate']['gateFile']
    require(sha256(gate_path.read_bytes()).hexdigest() == packet['candidate']['gateSha256'], 'original Gate digest')
    gate = json.loads(gate_path.read_text())
    require(gate['sha'] == source and gate['result'] == 'PASS', 'original F prerequisite')
    candidate_path = (gate_path.parent / gate['candidateFile']).resolve()
    candidate = json.loads(candidate_path.read_text())
    require(sha256(candidate_path.read_bytes()).hexdigest() == gate['candidateSha256'], 'candidate manifest digest')
    scopes = candidate['inputPaths']
    changed = subprocess.check_output(['git', '-C', str(repo), 'diff', '--name-only', base, '--', *scopes]).strip()
    untracked = subprocess.check_output(['git', '-C', str(repo), 'ls-files', '--others', '--exclude-standard', '--', *scopes]).strip()
    require(not changed and not untracked, 'candidate executable inputs changed in local preparation')
    checks.append('no candidate input changes since preparation baseline')
    require(all(not (repo / 'zhiqiranxyz/apps/learn' / path).exists() for path in plan['registration']['files']),
            'planned tests unexpectedly implemented')
    missing = missing_fields(packet)
    require(missing, 'template must expose unresolved actual inputs')
    print(json.dumps({
        'result': 'PASS_LOCAL_PACKAGE_REVIEW', 'scope': 'DOCUMENT_PREPARATION_ONLY',
        'candidateSha': source, 'preparationBaseSha': base, 'candidateInputsModified': False,
        'checks': checks, 'checkCount': len(checks), 'approvalRequests': len(packet['actions']),
        'plannedIntegrationFiles': len(plan['registration']['files']), 'plannedIntegrationAssertions': len(plan['cases']),
        'missingFields': missing, 'ungrantedActions': [row['id'] for row in packet['actions']],
        'actualISuiteRegistered': False, 'actualAdmissionCreated': False, 'stageAdmission': 'BLOCKED',
        'actualIntegration': 'NOT_RUN', 'realCloudCalls': 0,
    }, indent=2))


if __name__ == '__main__':
    main()
