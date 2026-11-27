import { handleWorkerRequest } from '../../src/worker/app.ts';
import type { WorkerEnv } from '../../src/worker/types.ts';

export const onRequest = async (context: { request: Request; env: WorkerEnv }): Promise<Response> => {
  return handleWorkerRequest(context.request, context.env);
};
