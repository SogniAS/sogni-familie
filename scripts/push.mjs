// Sender varsler én gang. Bruk: node scripts/push.mjs morning | sunday
import runPush from '../server/push.mjs';
await runPush(process.argv[2] === 'sunday' ? 'sunday' : 'morning', process.env);
