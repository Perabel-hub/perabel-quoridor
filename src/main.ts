import { runWorker, type TableRoom } from '@perabel-hub/game-core';
import { execute } from './quoridor/quoridor.js';

await runWorker<TableRoom>('quoridor', execute);
