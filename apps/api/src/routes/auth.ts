import { type AuthenticationProvider, developmentAuthConfiguration } from "@bridge/auth";
import type { Principal } from "@bridge/domain";
import { BridgeError } from "@bridge/domain";
import type { BridgeAuthenticationFlow, BridgeAuthenticationOutcome } from "@bridge/observability";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { RouteContext } from "./context.js";

interface AuthContext extends RouteContext {
  readonly authenticator: AuthenticationProvider | undefined;
  recordAuthenticationOutcome(
    request: FastifyRequest,
    flow: BridgeAuthenticationFlow,
    outcome: BridgeAuthenticationOutcome,
  ): void;
}

async function resolveOptionalWebPrincipal(
  request: FastifyRequest,
  authenticator: AuthenticationProvider,
  onUnauthenticated?: () => void,
): Promise<Principal | undefined> {
  const cookie = typeof request.headers.cookie === "string" ? request.headers.cookie : undefined;
  if (!cookie) return undefined;
  try {
    return await authenticator.authenticateRequest({ cookie });
  } catch (error) {
    if (error instanceof BridgeError && error.code === "UNAUTHENTICATED") {
      onUnauthenticated?.();
      return undefined;
    }
    throw error;
  }
}

export function registerAuthRoutes(
  app: FastifyInstance,
  { service, resolvePrincipal, authenticator, recordAuthenticationOutcome }: AuthContext,
): void {
  app.get("/v1/auth/config", async () =>
    authenticator ? authenticator.publicConfiguration() : developmentAuthConfiguration(),
  );

  if (authenticator) {
    app.get<{ Querystring: { returnTo?: string } }>("/v1/auth/login", async (request, reply) => {
      const login = await authenticator.beginWebLogin(request.query.returnTo);
      return reply.header("set-cookie", login.transactionCookie).redirect(login.authorizationUrl);
    });
    app.get<{
      Querystring: { code?: string; state?: string; error?: string };
    }>("/v1/auth/callback", async (request, reply) => {
      if (request.query.error) {
        throw new BridgeError("UNAUTHENTICATED", "The identity provider did not complete sign-in.", 401);
      }
      const callback = await authenticator.completeWebLogin({
        ...(request.query.code ? { code: request.query.code } : {}),
        ...(request.query.state ? { state: request.query.state } : {}),
        ...(request.headers.cookie ? { cookie: request.headers.cookie } : {}),
      });
      recordAuthenticationOutcome(request, "web_callback", "authenticated");
      await service.recordAuthenticationEvent(callback.principal, "authentication.succeeded");
      return reply
        .header("set-cookie", [callback.sessionCookie, callback.clearTransactionCookie])
        .redirect(callback.redirectUrl);
    });
    app.get<{ Querystring: { returnTo?: string } }>("/v1/auth/logout", async (request, reply) => {
      const principal = await resolveOptionalWebPrincipal(request, authenticator, () =>
        recordAuthenticationOutcome(request, "web_logout", "invalid_credentials"),
      );
      const logout = authenticator.endWebSession(request.query.returnTo);
      if (principal) {
        recordAuthenticationOutcome(request, "web_logout", "authenticated");
        await service.recordAuthenticationEvent(principal, "authentication.logged_out");
      }
      return reply.header("set-cookie", logout.clearSessionCookie).redirect(logout.redirectUrl);
    });
  }

  app.get("/v1/auth/me", async (request) => {
    const principal = await resolvePrincipal(request);
    return {
      id: principal.id,
      type: principal.type,
      displayName: principal.displayName,
      organizationId: principal.organizationId,
      roles: principal.roles,
      projectRoles: principal.projectRoles ?? {},
      projectIds: principal.projectIds,
      allProjects: principal.allProjects ?? false,
      scopes: principal.scopes ?? [],
    };
  });
}
