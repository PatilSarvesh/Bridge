import type { BridgeService } from "@bridge/application";
import type { BridgeMetrics } from "@bridge/observability";
import type { FastifyInstance } from "fastify";

export function registerHealthRoutes(app: FastifyInstance, service: BridgeService, metrics: BridgeMetrics): void {
  const liveness = async () => ({ status: "ok", service: "bridge-api" });
  app.get("/health", liveness);
  app.get("/health/live", liveness);
  app.get("/metrics", async (_request, reply) =>
    reply.type("text/plain; version=0.0.4; charset=utf-8").send(metrics.renderPrometheus()),
  );
  app.get("/health/ready", async (_request, reply) => {
    const readiness = await service.checkReadiness();
    return reply.status(readiness.status === "ready" ? 200 : 503).send({ service: "bridge-api", ...readiness });
  });
}
