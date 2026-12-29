import type { EmailCodeOptions } from '@tern-secure/nextjs/admin';
import { Redis } from '@upstash/redis';

const redis = Redis.fromEnv();
const prefix = 'playground:email-code:';

/** Codes are on when both variables are set. The playground sends no emails, see the README. */
const { EMAIL_CODE_SECRET: secret, EMAIL_CODE_TEST_CODE: testCode } = process.env;

export const emailCode: EmailCodeOptions | undefined =
  secret && testCode
    ? {
        flows: ['sign_up', 'sign_in'],
        store: {
          set: (key, value, ttl) => redis.set(prefix + key, value, { ex: ttl }),
          get: key => redis.get<string>(prefix + key),
          delete: async key => (await redis.del(prefix + key)) === 1,
          increment: async (key, ttl) => {
            const [, value] = await redis
              .multi()
              .set(prefix + key, 0, { ex: ttl, nx: true })
              .incr(prefix + key)
              .exec<[unknown, number]>();
            return value;
          },
        },
        sendEmail: async () => {
          throw new Error('The playground sends no emails. Use an address at example.test.');
        },
        secret,
        testCode,
      }
    : undefined;
