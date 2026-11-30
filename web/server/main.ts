import { createLocalServer } from './server.ts';

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== '--host=0.0.0.0')) {
  console.error('Usage: node web/server/main.ts [--host=0.0.0.0]');
  process.exit(2);
}

// Container publishing is restricted to the Mac loopback by the Compose web service.
const host = args.length === 1 ? '0.0.0.0' : '127.0.0.1';
const server = createLocalServer(undefined, { romDir: process.env.SONIC3_ROM_DIR });
server.on('error', () => {
  console.error('Unable to start local platform server.');
  process.exitCode = 1;
});
server.listen(8080, host, () => {
  console.log('Local platform available at http://127.0.0.1:8080/');
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close();
    server.closeAllConnections();
  });
}
