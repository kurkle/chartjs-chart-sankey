import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

describe('commit-msg hook', () => {
  let dir: string

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'commit-msg-'))
  })

  afterEach(() => {
    rmSync(dir, { force: true, recursive: true })
  })

  const run = (message: string) => {
    const file = join(dir, 'COMMIT_EDITMSG')
    writeFileSync(file, `${message}\n`)
    return spawnSync('sh', ['.githooks/commit-msg', file], { encoding: 'utf8' })
  }

  it.each(['feat: add x', 'fix(scale): handle y', 'docs: describe z'])('accepts %s', (message) => {
    expect(run(message).status).toBe(0)
  })

  // semantic-release's default angular preset ignores headers with `!`
  it.each(['feat!: new option', 'fix(scale)!: handle y', 'docs!: describe z'])(
    'rejects %s',
    (message) => {
      const result = run(message)

      expect(result.status).toBe(1)
      expect(result.stderr).toContain('`!`')
    }
  )

  it('suggests no `!` header in its help text', () => {
    expect(run('not semantic').stderr).not.toContain('!:')
  })
})
