import { prisma } from './client';

export const PILOT_TENANT_ID = 'galena-xp-pilot';

export function tenantClient(tenantId: string = PILOT_TENANT_ID) {
  return prisma.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query, model, operation }) {
          if (model === 'Tenant') return query(args);
          const anyArgs = args as Record<string, unknown>;
          if (['findMany', 'findFirst', 'findUnique', 'count', 'aggregate'].includes(operation)) {
            anyArgs.where = { ...(anyArgs.where as object), tenantId };
          }
          if (['create', 'createMany'].includes(operation)) {
            if (operation === 'createMany') {
              (anyArgs.data as Record<string, unknown>[]) = (anyArgs.data as Record<string, unknown>[]).map((d) => ({ ...d, tenantId }));
            } else {
              anyArgs.data = { ...(anyArgs.data as object), tenantId };
            }
          }
          if (['update', 'updateMany', 'delete', 'deleteMany'].includes(operation)) {
            anyArgs.where = { ...(anyArgs.where as object), tenantId };
          }
          return query(args);
        },
      },
    },
  });
}