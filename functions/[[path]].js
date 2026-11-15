import worker from "../src/worker/index.mjs";

export async function onRequest(context) {
  const env = {
    ...context.env,
    ASSETS: {
      fetch: request => context.next(request),
    },
  };
  return worker.fetch(context.request, env);
}
