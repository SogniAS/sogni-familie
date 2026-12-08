// Sender varsler én gang. Bruk: node scripts/push.mjs morning | sunday | evening | remind | check
import runPush from '../server/push.mjs';
const m = process.argv[2];
await runPush(['sunday', 'check', 'evening', 'remind'].includes(m) ? m : 'morning', process.env);
