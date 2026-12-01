// Sender varsler én gang. Bruk: node scripts/push.mjs morning | sunday
import runPush from '../server/push.mjs';
const m = process.argv[2];
await runPush(m === 'sunday' || m === 'check' ? m : 'morning', process.env);
