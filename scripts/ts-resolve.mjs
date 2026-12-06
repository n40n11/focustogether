// Lets plain `node --test` import the app's TypeScript the way the app does:
// extensionless relative imports find the .ts file. Used by `npm run test:iso`.
import { register } from 'node:module';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
      export async function resolve(specifier, context, next) {
        if (specifier.startsWith('.') && !/\\.[cm]?[jt]sx?$/.test(specifier)) {
          try { return await next(specifier + '.ts', context); } catch {}
        }
        return next(specifier, context);
      }
    `),
  import.meta.url
);
