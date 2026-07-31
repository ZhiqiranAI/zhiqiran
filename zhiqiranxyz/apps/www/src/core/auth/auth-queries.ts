import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import {
  fetchAuthSessionWithRequestForwarding,
  type SharedAuthSessionSummary,
} from "@zhiqiranxyz/core";

import { getServerAuthEnv } from "@/core/config/server-auth-env";

export const fetchRouteAuthSession = createServerFn({ method: "GET" }).handler(
  async () => {
    const request = getRequest();
    const env = getServerAuthEnv();
    return fetchAuthSessionWithRequestForwarding(request, {
      authApiBaseUrl: env.authApiBaseUrl,
      authSessionEndpoint: env.authSessionEndpoint,
    }) as Promise<SharedAuthSessionSummary | null>;
  },
);
