import {
  notificationListQuerySchema,
  notificationPreferenceInputSchema,
  notificationReadAllInputSchema,
} from "@bridge/contracts";
import type { FastifyInstance } from "fastify";
import type { RouteContext } from "./context.js";

export function registerNotificationsRoutes(app: FastifyInstance, { service, resolvePrincipal }: RouteContext): void {
  app.get<{ Querystring: Record<string, string | undefined> }>("/v1/notifications", async (request) => {
    const principal = await resolvePrincipal(request);
    const query = notificationListQuerySchema.parse({
      projectId: request.query.projectId,
      unreadOnly: request.query.unreadOnly === "true",
    });
    const items = await service.listNotifications(principal, query);
    return { items, unreadCount: items.filter((notification) => !notification.readAt).length };
  });

  app.get("/v1/notifications/preferences", async (request) => {
    const principal = await resolvePrincipal(request);
    const items = await service.listNotificationPreferences(principal);
    return { items };
  });

  app.post<{ Body: unknown }>("/v1/notifications/preferences", async (request) => {
    const principal = await resolvePrincipal(request);
    const input = notificationPreferenceInputSchema.parse(request.body ?? {});
    return service.setNotificationPreference(principal, input);
  });

  app.post<{ Params: { notificationId: string } }>("/v1/notifications/:notificationId/read", async (request) => {
    const principal = await resolvePrincipal(request);
    return service.markNotificationRead(principal, request.params.notificationId);
  });

  app.post<{ Body: unknown }>("/v1/notifications/read-all", async (request) => {
    const principal = await resolvePrincipal(request);
    const input = notificationReadAllInputSchema.parse(request.body ?? {});
    return service.markAllNotificationsRead(principal, input);
  });
}
