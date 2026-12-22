// Architecture rules. Each rule has an id (R1...) that tooling/docs/architecture-rules.md explains.
// Never weaken a rule to make code pass; change the code, or agree a rule change and document it.
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'R1-core-is-pure',
      comment: 'core has no dependencies: no npm packages, no other workspace package, no browser or React.',
      severity: 'error',
      from: { path: '^packages/core/src', pathNot: '\\.test\\.tsx?$' },
      to: { pathNot: '^packages/core/src' },
    },
    {
      name: 'R2-domain-without-application',
      comment: 'Inside a core feature, domain/ knows nothing of application/ or ports/.',
      severity: 'error',
      from: { path: '^packages/core/src/[^/]+/domain/' },
      to: { path: '^packages/core/src/[^/]+/(application|ports)/' },
    },
    {
      name: 'R3-core-features-through-index',
      comment: 'A core feature uses another feature only through its index.ts.',
      severity: 'error',
      from: { path: '^packages/core/src/([^/]+)/' },
      to: {
        path: '^packages/core/src/([^/]+)/.+',
        pathNot: ['^packages/core/src/$1/', '^packages/core/src/[^/]+/index\\.ts$', '^packages/core/src/shared/'],
      },
    },
    {
      name: 'R4-adapters-dependencies',
      comment: 'adapters depend only on core, api-client and their own npm packages, never on ui or the app.',
      severity: 'error',
      from: { path: '^packages/adapters/src' },
      to: { path: '^(packages/(ui|testing)|apps|e2e)/', pathNot: '^packages/testing/' },
    },
    {
      name: 'R5-api-client-standalone',
      comment: 'api-client depends on no other workspace package.',
      severity: 'error',
      from: { path: '^packages/api-client/src' },
      to: { path: '^(packages/(?!api-client)|apps|e2e)/' },
    },
    {
      name: 'R6-ui-is-presentational',
      comment: 'ui knows only React and its own styles: no core, adapters, api-client, i18n or the app.',
      severity: 'error',
      from: { path: '^packages/ui/src' },
      to: { path: '^(packages/(?!ui)|apps|e2e)/|node_modules/(i18next|react-i18next|@tanstack)' },
    },
    {
      name: 'R7-adapters-only-in-composition-root',
      comment: 'Only apps/extension/src/background creates adapters; UI talks to the background through messaging.',
      severity: 'error',
      from: { path: '^apps/extension/src', pathNot: '^apps/extension/src/background/' },
      to: { path: '^packages/adapters/' },
    },
    {
      name: 'R8-no-network-from-ui',
      comment: 'UI code never calls the server: no api-client, no openapi-fetch in features, app or entrypoints.',
      severity: 'error',
      from: { path: '^apps/extension/src/(features|app|entrypoints)/' },
      to: { path: '^packages/api-client/|node_modules/openapi-fetch' },
    },
    {
      name: 'R9-app-features-through-index',
      comment: 'An app feature uses another feature only through its index.ts.',
      severity: 'error',
      from: { path: '^apps/extension/src/features/([^/]+)/' },
      to: {
        path: '^apps/extension/src/features/([^/]+)/.+',
        pathNot: ['^apps/extension/src/features/$1/', '^apps/extension/src/features/[^/]+/index\\.ts$'],
      },
    },
    {
      name: 'R10-no-test-code-in-production',
      comment: 'Production code never imports test code: the testing package, src/test, or *.test files.',
      severity: 'error',
      from: { pathNot: ['\\.test\\.tsx?$', '^packages/testing/', '/src/test/', '^e2e/'] },
      to: {
        path: ['^packages/testing/', '/src/test/', '\\.test\\.tsx?$', 'node_modules/(msw|@webext-core/fake-browser)'],
      },
    },
    {
      name: 'R11-no-cycles',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'R12-no-unresolvable',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: {
      path: [
        '/\\.output/',
        '/\\.wxt/',
        '/generated/',
        'node_modules',
        '/coverage/',
        '/test-results/',
        '/playwright-report/',
      ],
    },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.depcruise.json' },
    combinedDependencies: true,
    preserveSymlinks: false,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.mjs', '.json', '.d.ts'],
    },
    reporterOptions: { text: { highlightFocused: true } },
  },
};
