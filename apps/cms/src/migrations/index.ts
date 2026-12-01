import * as migration_20261111_154036_first_launch_transfer from './20261111_154036_first_launch_transfer';
import * as migration_20261112_112456_prelaunch_security_update from './20261112_112456_prelaunch_security_update';

export const migrations = [
  {
    up: migration_20261111_154036_first_launch_transfer.up,
    down: migration_20261111_154036_first_launch_transfer.down,
    name: '20261111_154036_first_launch_transfer',
  },
  {
    up: migration_20261112_112456_prelaunch_security_update.up,
    down: migration_20261112_112456_prelaunch_security_update.down,
    name: '20261112_112456_prelaunch_security_update'
  },
];
