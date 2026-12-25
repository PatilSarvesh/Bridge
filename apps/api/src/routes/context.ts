import type { BridgeService } from "@bridge/application";
import type { Principal } from "@bridge/domain";
import type { FastifyRequest } from "fastify";

export interface RouteContext {
  readonly service: BridgeService;
  readonly resolvePrincipal: (request: FastifyRequest) => Promise<Principal>;
}
