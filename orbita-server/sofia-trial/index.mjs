
import { prepareSalesReply } from './sales.mjs';
import { createSalesConnector } from './sales-connector.mjs';
export { outboundReply } from './reply-media.mjs';

export function isSofiaMetaTrial(job) {
  return job.tenantId === '53eefea1-ce35-4449-8d93-3ba510577b15' &&
    job.channelId === 'aa07122e-a364-49a0-9d57-1cf685141e84' &&
    job.phoneNumberId === '1265673903305629' && !job.coexistence &&
    job.connector === 'sankalpa-guided-v1';
}

export async function prepareSofiaMetaTrial(job, { env, database, owner, credentials, fetcher, store }) {
  if (!isSofiaMetaTrial(job)) throw Error('SOFIA_META_TRIAL_ONLY');
  const profiles = JSON.parse(env.ORBITA_SALES_PROFILES || '{}');
  const profile = profiles[job.tenantId];
  if (!profile) throw Error('SOFIA_META_TRIAL_PROFILE_REQUIRED');
  const scopedProfile = { ...profile, mode: 'test', capabilities: { registration: false, orders: false, payments: false } };
  const trialEnv = { ...env, ORBITA_SALES_PROFILES: JSON.stringify({ [job.tenantId]: scopedProfile }) };
  return prepareSalesReply(job, { env: trialEnv, database, owner, fetcher, store, connector: createSalesConnector(credentials, fetcher) });
}
