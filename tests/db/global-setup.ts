import { startDb, stopDb } from './harness';

// One Postgres cluster per `npm run test:db` run; test files reuse it
// (harness.startDb() connects to it via TEST_DB_SOCKET).
export default async function setup() {
  await startDb();
  return async () => {
    await stopDb();
  };
}
