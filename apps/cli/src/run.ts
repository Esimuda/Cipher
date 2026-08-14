export function runCli(args: string[]): void {
  const command = args[0] ?? 'help';

  if (command === 'help' || command === '--help' || command === '-h') {
    printHelp();
    return;
  }

  if (command === 'version' || command === '--version' || command === '-v') {
    console.log('cipher 0.0.0 (sprint-0)');
    return;
  }

  console.error(`Unknown command: ${command}`);
  printHelp();
  process.exitCode = 1;
}

function printHelp(): void {
  console.log(`Cipher CLI (Sprint 0 foundation)

Usage:
  cipher help
  cipher version

Product commands (jobs, auth, models) arrive in later sprints.
`);
}
