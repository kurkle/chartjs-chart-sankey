import { readFileSync } from 'node:fs'

describe('package metadata', () => {
  it('points browser CDNs to the auto-registering UMD bundle', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'))

    expect(pkg.jsdelivr).toBe('dist/chartjs-chart-sankey.min.js')
    expect(pkg.unpkg).toBe('dist/chartjs-chart-sankey.min.js')
  })

  it('offers a build of the bundles alone, which the full build starts with', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'))

    expect(pkg.scripts['build:bundles']).toBe('rollup -c')
    expect(pkg.scripts.build).toMatch(/^npm run build:bundles && /)
  })

  it('rebuilds distributable files when packing a release', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'))

    expect(pkg.scripts.prepack).toBe('npm run build')
  })

  it('runs the SonarCloud scan with the Java the GitHub runner already has', () => {
    const properties = readFileSync('sonar-project.properties', 'utf8')

    expect(properties).toMatch(
      /^sonar\.scanner\.javaExePath=\$\{env\.JAVA_HOME_21_X64\}\/bin\/java$/m
    )
  })

  it('runs the SonarCloud scan with the Node.js the CI job already installs', () => {
    const properties = readFileSync('sonar-project.properties', 'utf8')

    expect(properties).toMatch(/^sonar\.scanner\.skipNodeProvisioning=true$/m)
  })
})
