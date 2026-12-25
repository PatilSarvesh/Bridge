import type { BridgeService } from "@bridge/application";
import type { AuthenticationProvider } from "@bridge/auth";
import { assertPrincipalScope, BridgeError, type BridgeScope, bridgeScopes, type Principal } from "@bridge/domain";
import {
  type BridgeAuthenticationFlow,
  type BridgeAuthenticationOutcome,
  BridgeMetrics,
  type BridgeRateLimitBucket,
  type BridgeRateLimitDecision,
  BridgeRateLimiter,
  correlationIdHeader,
  createSafeLogger,
  hashRateLimitKey,
  rateLimitHeaders,
  resolveCorrelationId,
  runWithCorrelationContext,
} from "@bridge/observability";
import cors from "@fastify/cors";
import Fastify, { type FastifyInstance, type FastifyRequest } from "fastify";
import { ZodError } from "zod";
import { registerArtifactsRoutes } from "./routes/artifacts.js";
import { registerAssumptionsRoutes } from "./routes/assumptions.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerDecisionsRoutes } from "./routes/decisions.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerIntegrationsRoutes } from "./routes/integrations.js";
import { registerNotificationsRoutes } from "./routes/notifications.js";
import { registerOperationsRoutes } from "./routes/operations.js";
import { registerOrganizationRoutes } from "./routes/organization.js";
import { registerProjectsRoutes } from "./routes/projects.js";
import { registerQuestionsRoutes } from "./routes/questions.js";
import { registerRunsRoutes } from "./routes/runs.js";

export interface BuildAppOptions {
  readonly service: BridgeService;
  readonly principals: Readonly<Record<string, Principal>>;
  readonly authenticator?: AuthenticationProvider;
  readonly allowDevelopmentPrincipalHeader?: boolean;
  readonly corsOrigin?: string;
  readonly logger?: boolean;
  readonly metrics?: BridgeMetrics;
  readonly rateLimiter?: BridgeRateLimiter;
  readonly authenticatedRateLimiter?: BridgeRateLimiter;
}

async function authenticatePrincipal(request: FastifyRequest, options: BuildAppOptions): Promise<Principal> {
  if (options.authenticator) {
    const authorization = typeof request.headers.authorization === "string" ? request.headers.authorization : undefined;
    const cookie = typeof request.headers.cookie === "string" ? request.headers.cookie : undefined;
    const principal = await options.authenticator.authenticateRequest({
      ...(authorization ? { authorization } : {}),
      ...(cookie ? { cookie } : {}),
    });
    const requiredScope = requiredScopeForRequest(request);
    if (requiredScope) assertPrincipalScope(principal, requiredScope, "This API operation");
    return principal;
  }
  const principalId = request.headers["x-bridge-principal-id"];
  if (typeof principalId !== "string") {
    throw new BridgeError("UNAUTHENTICATED", "Set x-bridge-principal-id for the local vertical slice.", 401);
  }
  const principal = options.principals[principalId];
  if (!principal) {
    throw new BridgeError("UNAUTHENTICATED", "Unknown local principal.", 401);
  }
  return principal;
}

type ScopedHttpMethod = "GET" | "HEAD" | "POST" | "PATCH";
type EndpointScopeRule = {
  readonly match: RegExp;
  readonly scopes: Partial<Record<ScopedHttpMethod, BridgeScope>>;
};

function readWriteScopes(read: BridgeScope, write: BridgeScope): EndpointScopeRule["scopes"] {
  return { GET: read, HEAD: read, POST: write, PATCH: write };
}

function allMutationMethods(scope: BridgeScope): EndpointScopeRule["scopes"] {
  return { GET: scope, HEAD: scope, POST: scope, PATCH: scope };
}

const endpointScopeRules: readonly EndpointScopeRule[] = [
  {
    match: /^\/v1\/notifications(?:$|\/)/,
    scopes: readWriteScopes(bridgeScopes.notificationsRead, bridgeScopes.notificationsWrite),
  },
  {
    match: /^\/v1\/admin\/organization\/directory-groups\/[^/]+\/sync$/,
    scopes: { POST: bridgeScopes.directorySync },
  },
  {
    match: /^\/v1\/admin\/organization\//,
    scopes: allMutationMethods(bridgeScopes.organizationAdmin),
  },
  {
    match: /^\/v1\/admin\/projects\/[^/]+\//,
    scopes: allMutationMethods(bridgeScopes.projectAdmin),
  },
  {
    match: /^\/v1\/admin\/outbox\//,
    scopes: { POST: bridgeScopes.projectAdmin },
  },
  {
    match: /^\/v1\/principals$/,
    scopes: { GET: bridgeScopes.organizationRead, HEAD: bridgeScopes.organizationRead },
  },
  {
    match: /^\/v1\/projects(?:$|\/[^/]+$)/,
    scopes: { GET: bridgeScopes.projectsRead, HEAD: bridgeScopes.projectsRead, POST: bridgeScopes.projectsWrite },
  },
  {
    match: /^\/v1\/projects\/[^/]+\/repositories$/,
    scopes: readWriteScopes(bridgeScopes.repositoriesRead, bridgeScopes.repositoriesWrite),
  },
  {
    match: /^\/v1\/projects\/[^/]+\/integrations\/github\/pull-requests(?:$|\/)/,
    scopes: readWriteScopes(bridgeScopes.repositoriesRead, bridgeScopes.repositoriesWrite),
  },
  {
    match: /^\/v1\/projects\/[^/]+\/integrations\/github\/issues(?:$|\/)/,
    scopes: readWriteScopes(bridgeScopes.repositoriesRead, bridgeScopes.repositoriesWrite),
  },
  {
    match: /^\/v1\/projects\/[^/]+\/adapter-diagnostics$/,
    scopes: { POST: bridgeScopes.diagnosticsWrite },
  },
  {
    match: /^\/v1\/projects\/[^/]+\/integrations\/notifications\/delivery-feedback$/,
    scopes: { POST: bridgeScopes.notificationsWrite },
  },
  {
    match: /^\/v1\/projects\/[^/]+\/context$/,
    scopes: { GET: bridgeScopes.contextRead, HEAD: bridgeScopes.contextRead },
  },
  {
    match: /^\/v1\/projects\/[^/]+\/runs$/,
    scopes: readWriteScopes(bridgeScopes.runsRead, bridgeScopes.runsWrite),
  },
  {
    match: /^\/v1\/runs\/[^/]+\/continuation$/,
    scopes: { POST: bridgeScopes.runsRead },
  },
  {
    match: /^\/v1\/runs\/[^/]+$/,
    scopes: { GET: bridgeScopes.runsRead, HEAD: bridgeScopes.runsRead, PATCH: bridgeScopes.runsWrite },
  },
  {
    match: /^\/v1\/projects\/[^/]+\/(?:decisions|decision-conflicts)$/,
    scopes: { GET: bridgeScopes.decisionsRead, HEAD: bridgeScopes.decisionsRead },
  },
  {
    match: /^\/v1\/decisions\/[^/]+\/(?:lifecycle|supersede|expire|revoke)$/,
    scopes: { POST: bridgeScopes.decisionsWrite },
  },
  {
    match: /^\/v1\/decisions\/[^/]+\/impact$/,
    scopes: { GET: bridgeScopes.decisionsRead, HEAD: bridgeScopes.decisionsRead },
  },
  {
    match: /^\/v1\/projects\/[^/]+\/questions\/matches$/,
    scopes: { POST: bridgeScopes.questionsRead },
  },
  {
    match: /^\/v1\/projects\/[^/]+\/(?:questions|inbox|question-digests)(?:$|\/)/,
    scopes: readWriteScopes(bridgeScopes.questionsRead, bridgeScopes.questionsWrite),
  },
  {
    match: /^\/v1\/questions\/[^/]+(?:\/|$)/,
    scopes: readWriteScopes(bridgeScopes.questionsRead, bridgeScopes.questionsWrite),
  },
  {
    match: /^\/v1\/projects\/[^/]+\/assumptions$/,
    scopes: readWriteScopes(bridgeScopes.assumptionsRead, bridgeScopes.assumptionsWrite),
  },
  {
    match: /^\/v1\/assumptions\/[^/]+$/,
    scopes: { GET: bridgeScopes.assumptionsRead, HEAD: bridgeScopes.assumptionsRead },
  },
  {
    match: /^\/v1\/assumptions\/[^/]+\/resolve$/,
    scopes: { POST: bridgeScopes.assumptionsWrite },
  },
  {
    match: /^\/v1\/projects\/[^/]+\/artifacts$/,
    scopes: readWriteScopes(bridgeScopes.artifactsRead, bridgeScopes.artifactsWrite),
  },
  {
    match: /^\/v1\/artifacts\/[^/]+(?:\/diff)?$/,
    scopes: { GET: bridgeScopes.artifactsRead, HEAD: bridgeScopes.artifactsRead },
  },
  {
    match: /^\/v1\/artifact-versions\/[^/]+\/(?:reviews|approve)$/,
    scopes: { POST: bridgeScopes.artifactsWrite },
  },
];

function requestHasAuthenticationMaterial(request: FastifyRequest): boolean {
  return [request.headers.authorization, request.headers.cookie, request.headers["x-bridge-principal-id"]].some(
    (value) => typeof value === "string" && value.length > 0,
  );
}

function authenticationFailureOutcome(request: FastifyRequest, error: unknown): BridgeAuthenticationOutcome {
  if (error instanceof BridgeError && error.code === "FORBIDDEN") return "authorization_denied";
  if (error instanceof BridgeError && error.code === "IDENTITY_NOT_CONFIGURED") return "configuration_error";
  if (!(error instanceof BridgeError)) return "configuration_error";
  return requestHasAuthenticationMaterial(request) ? "invalid_credentials" : "missing_credentials";
}

function authenticationFlowForRoute(request: FastifyRequest): BridgeAuthenticationFlow | undefined {
  const route = request.routeOptions.url ?? request.url?.split("?", 1)[0] ?? "";
  if (route === "/v1/auth/callback") return "web_callback";
  if (route === "/v1/auth/logout") return "web_logout";
  return undefined;
}

function requiredScopeForRequest(request: FastifyRequest): BridgeScope | undefined {
  const route = request.routeOptions.url ?? request.url?.split("?", 1)[0] ?? "";
  if (!route.startsWith("/v1/") || route.startsWith("/v1/auth/")) return undefined;
  const method = request.method as ScopedHttpMethod;
  const rule = endpointScopeRules.find((candidate) => candidate.match.test(route));
  if (rule?.scopes[method]) return rule.scopes[method];
  return method === "GET" || method === "HEAD" ? bridgeScopes.read : bridgeScopes.write;
}

function apiRateLimitBucket(request: FastifyRequest): BridgeRateLimitBucket | undefined {
  const route = request.routeOptions.url ?? request.url?.split("?", 1)[0] ?? "";
  if (!route.startsWith("/v1/")) return undefined;
  if (route.startsWith("/v1/auth/")) return "auth";
  return request.method === "GET" || request.method === "HEAD" ? "read" : "write";
}

function apiRateLimitKey(request: FastifyRequest): string {
  const route = request.routeOptions.url ?? request.url?.split("?", 1)[0] ?? "unknown";
  const source = request.raw.socket.remoteAddress ?? request.ip ?? "unknown";
  const principalHeader = request.headers["x-bridge-principal-id"];
  const identityHint =
    typeof principalHeader === "string"
      ? `principal:${principalHeader}`
      : typeof request.headers.authorization === "string"
        ? `authorization:${request.headers.authorization}`
        : typeof request.headers.cookie === "string"
          ? `cookie:${request.headers.cookie}`
          : "anonymous";
  return hashRateLimitKey("api", source, identityHint, request.method, route);
}

type AuthenticatedApiRateLimitBucket = Extract<
  BridgeRateLimitBucket,
  "organization_read" | "organization_write" | "principal_read" | "principal_write"
>;

function requiresAuthenticatedApiQuota(request: FastifyRequest): boolean {
  const route = request.routeOptions.url ?? request.url?.split("?", 1)[0] ?? "";
  if (!route.startsWith("/v1/") || request.method === "OPTIONS") return false;
  return route === "/v1/auth/me" || !route.startsWith("/v1/auth/");
}

function authenticatedApiQuotaBuckets(request: FastifyRequest): {
  readonly organization: AuthenticatedApiRateLimitBucket;
  readonly principal: AuthenticatedApiRateLimitBucket;
} {
  const suffix = request.method === "GET" || request.method === "HEAD" ? "read" : "write";
  return {
    organization: `organization_${suffix}`,
    principal: `principal_${suffix}`,
  };
}

function authenticatedApiQuotaKey(
  request: FastifyRequest,
  principal: Principal,
  dimension: "organization" | "principal",
): string {
  const route = request.routeOptions.url ?? request.url?.split("?", 1)[0] ?? "unknown";
  return hashRateLimitKey(
    "api-authenticated",
    dimension,
    principal.organizationId,
    ...(dimension === "principal" ? [principal.id] : []),
    request.method,
    route,
  );
}

function moreRestrictiveRateLimitDecision(
  left: BridgeRateLimitDecision | undefined,
  right: BridgeRateLimitDecision,
): BridgeRateLimitDecision {
  if (!left) return right;
  const leftRemainingRatio = left.remaining / left.limit;
  const rightRemainingRatio = right.remaining / right.limit;
  if (leftRemainingRatio !== rightRemainingRatio) {
    return leftRemainingRatio < rightRemainingRatio ? left : right;
  }
  return left.limit <= right.limit ? left : right;
}

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const developmentPrincipalHeaderAllowed =
    options.allowDevelopmentPrincipalHeader ?? process.env.NODE_ENV !== "production";
  if (!options.authenticator && !developmentPrincipalHeaderAllowed) {
    throw new Error("OIDC authentication is required when NODE_ENV=production.");
  }
  if (options.authenticator && process.env.NODE_ENV === "production" && !options.corsOrigin) {
    throw new Error("A fixed CORS origin is required for production OIDC sessions.");
  }
  const app = Fastify({ logger: false });
  const metrics = options.metrics ?? new BridgeMetrics();
  const rateLimiter = options.rateLimiter ?? new BridgeRateLimiter();
  const authenticatedRateLimiter = options.authenticatedRateLimiter ?? new BridgeRateLimiter();
  const safeLogger = options.logger ? createSafeLogger({ service: "bridge-api" }) : undefined;
  const requestStartedAt = new WeakMap<FastifyRequest, number>();
  const transportRateLimitDecisionByRequest = new WeakMap<FastifyRequest, BridgeRateLimitDecision>();
  const principalByRequest = new WeakMap<FastifyRequest, Principal>();
  const authenticationOutcomeRecorded = new WeakSet<FastifyRequest>();
  const recordAuthenticationOutcome = (
    request: FastifyRequest,
    flow: BridgeAuthenticationFlow,
    outcome: BridgeAuthenticationOutcome,
    statusCode?: number,
  ): void => {
    if (authenticationOutcomeRecorded.has(request)) return;
    authenticationOutcomeRecorded.add(request);
    metrics.recordAuthentication({ service: "api", flow, outcome });
    if (outcome !== "authenticated") {
      safeLogger?.warn("authentication.outcome", {
        method: request.method,
        route: request.routeOptions.url ?? "unmatched",
        statusCode: statusCode ?? (outcome === "authorization_denied" ? 403 : 401),
        authFlow: flow,
        authOutcome: outcome,
      });
    }
  };
  const resolvePrincipal = async (request: FastifyRequest): Promise<Principal> => {
    const cached = principalByRequest.get(request);
    if (cached) return cached;
    try {
      const principal = await authenticatePrincipal(request, options);
      recordAuthenticationOutcome(request, "api", "authenticated");
      principalByRequest.set(request, principal);
      return principal;
    } catch (error) {
      recordAuthenticationOutcome(
        request,
        "api",
        authenticationFailureOutcome(request, error),
        error instanceof BridgeError ? error.statusCode : undefined,
      );
      throw error;
    }
  };
  await app.register(cors, {
    origin: options.corsOrigin ?? true,
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PATCH", "OPTIONS"],
    allowedHeaders: ["authorization", "content-type", "x-bridge-principal-id", correlationIdHeader],
    exposedHeaders: [correlationIdHeader, "RateLimit-Limit", "RateLimit-Remaining", "RateLimit-Reset", "Retry-After"],
  });

  app.addHook("onRequest", (request, reply, done) => {
    const supplied = request.headers[correlationIdHeader];
    const correlationId = resolveCorrelationId(typeof supplied === "string" ? supplied : undefined);
    reply.header(correlationIdHeader, correlationId);
    requestStartedAt.set(request, performance.now());
    const bucket = apiRateLimitBucket(request);
    if (bucket) {
      const decision = rateLimiter.check(apiRateLimitKey(request), bucket);
      transportRateLimitDecisionByRequest.set(request, decision);
      for (const [name, value] of Object.entries(rateLimitHeaders(decision))) reply.header(name, value);
      if (!decision.allowed) {
        metrics.recordRateLimitDenial({ service: "api", bucket });
        reply.header("Retry-After", decision.retryAfterSeconds.toString());
        runWithCorrelationContext({ correlationId, source: "api" }, () =>
          done(
            new BridgeError("RATE_LIMITED", "Too many requests. Retry later.", 429, {
              retryAfterSeconds: decision.retryAfterSeconds,
            }),
          ),
        );
        return;
      }
    }
    runWithCorrelationContext({ correlationId, source: "api" }, done);
  });

  app.addHook("preHandler", async (request, reply) => {
    if (!requiresAuthenticatedApiQuota(request)) return;
    const principal = await resolvePrincipal(request);
    const buckets = authenticatedApiQuotaBuckets(request);
    const principalDecision = authenticatedRateLimiter.check(
      authenticatedApiQuotaKey(request, principal, "principal"),
      buckets.principal,
    );
    const visibleDecision = moreRestrictiveRateLimitDecision(
      transportRateLimitDecisionByRequest.get(request),
      principalDecision,
    );
    for (const [name, value] of Object.entries(rateLimitHeaders(visibleDecision))) {
      reply.header(name, value);
    }
    if (!principalDecision.allowed) {
      reply.header("Retry-After", principalDecision.retryAfterSeconds.toString());
      metrics.recordRateLimitDenial({ service: "api", bucket: buckets.principal });
      throw new BridgeError("RATE_LIMITED", "Too many requests. Retry later.", 429, {
        retryAfterSeconds: principalDecision.retryAfterSeconds,
      });
    }

    const organizationDecision = authenticatedRateLimiter.check(
      authenticatedApiQuotaKey(request, principal, "organization"),
      buckets.organization,
    );
    if (!organizationDecision.allowed) {
      for (const [name, value] of Object.entries(rateLimitHeaders(organizationDecision))) {
        reply.header(name, value);
      }
      reply.header("Retry-After", organizationDecision.retryAfterSeconds.toString());
      metrics.recordRateLimitDenial({ service: "api", bucket: buckets.organization });
      throw new BridgeError("RATE_LIMITED", "Too many requests. Retry later.", 429, {
        retryAfterSeconds: organizationDecision.retryAfterSeconds,
      });
    }
  });

  app.addHook("onResponse", (request, reply, done) => {
    const durationMs = Math.max(0, performance.now() - (requestStartedAt.get(request) ?? performance.now()));
    const operation = request.routeOptions.url || "unmatched";
    metrics.recordHttpRequest({
      service: "api",
      operation,
      statusCode: reply.statusCode,
      durationMs,
    });
    safeLogger?.info("request.completed", {
      method: request.method,
      route: operation,
      statusCode: reply.statusCode,
      durationMs,
    });
    done();
  });

  app.setErrorHandler((error, request, reply) => {
    const authenticationFlow = authenticationFlowForRoute(request);
    if (authenticationFlow) {
      recordAuthenticationOutcome(
        request,
        authenticationFlow,
        authenticationFailureOutcome(request, error),
        error instanceof BridgeError ? error.statusCode : undefined,
      );
    }
    safeLogger?.error("request.failed", {
      method: request.method,
      route: request.routeOptions.url,
      statusCode: error instanceof BridgeError ? error.statusCode : error instanceof ZodError ? 400 : 500,
      error,
    });
    if (error instanceof BridgeError) {
      return reply.status(error.statusCode).send({
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      });
    }
    if (error instanceof ZodError) {
      return reply.status(400).send({
        code: "VALIDATION_FAILED",
        message: "Request validation failed.",
        details: { issues: error.issues },
      });
    }
    return reply.status(500).send({
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
    });
  });

  const context = { service: options.service, resolvePrincipal };
  registerHealthRoutes(app, options.service, metrics);
  registerAuthRoutes(app, { ...context, authenticator: options.authenticator, recordAuthenticationOutcome });
  registerNotificationsRoutes(app, context);
  registerOperationsRoutes(app, context);
  registerOrganizationRoutes(app, context);
  registerProjectsRoutes(app, context);
  registerIntegrationsRoutes(app, context);
  registerRunsRoutes(app, context);
  registerDecisionsRoutes(app, context);
  registerQuestionsRoutes(app, context);
  registerAssumptionsRoutes(app, context);
  registerArtifactsRoutes(app, context);

  return app;
}
