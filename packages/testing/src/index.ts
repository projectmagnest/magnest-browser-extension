// @magnest-ext/testing: fakes of core ports, MSW handlers for magnest-core's API, fixtures. Test code only.
export { coreApi, notMagnest } from './api/handlers';
export { FakeConnectionStore } from './fakes/connection-store';
export { FakeServerInfoReader } from './fakes/server-info-reader';
export { serverInfo } from './fixtures';
