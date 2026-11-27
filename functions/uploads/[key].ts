import { handleWorkerRequest } from '../../src/worker/app.ts';
import type { WorkerEnv } from '../../src/worker/types.ts';

export const onRequestGet = async (context: { request: Request; env: WorkerEnv }): Promise<Response> => {
  return handleWorkerRequest(context.request, context.env);
};
