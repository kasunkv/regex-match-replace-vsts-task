import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const taskJsonPath = fileURLToPath(new URL('../BuildTask/RegexMatchReplace/task.json', import.meta.url));
const builtTaskPath = fileURLToPath(new URL('../dist/BuildTask/RegexMatchReplace/regexMatchReplace.js', import.meta.url));
const workDir = mkdtempSync(join(tmpdir(), 'regex-match-replace-'));

after(() => rmSync(workDir, { force: true, recursive: true }));

test('task.json declares the supported Node handlers', () => {
    const { execution } = JSON.parse(readFileSync(taskJsonPath, 'utf8'));

    assert.deepEqual(Object.keys(execution).sort(), ['Node16', 'Node20_1', 'Node24']);
});

test('the built task replaces every match and succeeds', () => {
    const filePath = join(workDir, 'replace.txt');
    writeFileSync(filePath, 'a1 b2 a3');

    const { stdout } = runTask({
        INPUT_GLOBAL: 'true',
        INPUT_IGNORECASE: 'false',
        INPUT_MULTILINE: 'false',
        INPUT_PATHTOFILE: filePath,
        INPUT_REGEX: 'a\\d',
        INPUT_VALUETOREPLACE: 'X',
    });

    assert.equal(readFileSync(filePath, 'utf8'), 'X b2 X');
    assert.match(stdout, /##vso\[task\.complete result=Succeeded/);
});

test('the built task fails when a required input is missing', () => {
    const { stdout } = runTask({
        INPUT_REGEX: 'a\\d',
        INPUT_VALUETOREPLACE: 'X',
    });

    assert.match(stdout, /##vso\[task\.complete result=Failed;\]Input required: PathToFile/);
});

function runTask(inputs) {
    const result = spawnSync(process.execPath, [builtTaskPath], {
        encoding: 'utf8',
        env: { ...process.env, AGENT_TEMPDIRECTORY: workDir, ...inputs },
    });
    if (result.error) {
        throw result.error;
    }
    return result;
}
