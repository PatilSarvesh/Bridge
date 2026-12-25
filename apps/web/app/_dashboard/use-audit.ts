import { useCallback, useState } from "react";
import { bridgeDownload, bridgeFetch } from "./api";
import type { AuditFilterKey, AuditFilters, AuditPage } from "./models";

interface Dependencies {
  readonly activePrincipalId: string;
  readonly selectedProjectId: string | undefined;
  readonly setError: (value: string | undefined) => void;
  readonly isOrganizationAdmin: boolean;
  readonly isProjectAdmin: boolean;
}

export function useAudit({
  activePrincipalId,
  selectedProjectId,
  setError,
  isOrganizationAdmin,
  isProjectAdmin,
}: Dependencies) {
  const [auditPage, setAuditPage] = useState<AuditPage>();
  const [auditScope, setAuditScope] = useState<"project" | "organization">("project");
  const [auditFilters, setAuditFilters] = useState<AuditFilters>({});
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditExporting, setAuditExporting] = useState(false);
  const [projectDataExporting, setProjectDataExporting] = useState(false);
  const updateAuditFilter = useCallback((key: AuditFilterKey, value: string) => {
    setAuditFilters((current) => {
      const next = { ...current };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
  }, []);

  const auditParameters = useCallback(
    (offset?: number): URLSearchParams => {
      const parameters = new URLSearchParams();
      for (const key of ["action", "actorId", "source", "subjectType", "subjectId", "correlationId"] as const) {
        if (auditFilters[key]) parameters.set(key, auditFilters[key]);
      }
      if (auditFilters.createdFrom) parameters.set("createdFrom", `${auditFilters.createdFrom}T00:00:00.000Z`);
      if (auditFilters.createdTo) parameters.set("createdTo", `${auditFilters.createdTo}T23:59:59.999Z`);
      if (offset !== undefined) parameters.set("offset", String(offset));
      parameters.set("limit", "50");
      return parameters;
    },
    [auditFilters],
  );

  const loadAudit = useCallback(
    async (offset = 0) => {
      if ((auditScope === "organization" && !isOrganizationAdmin) || (auditScope === "project" && !isProjectAdmin)) {
        setAuditPage(undefined);
        return;
      }
      if (auditScope === "project" && !selectedProjectId) {
        setAuditPage(undefined);
        return;
      }
      setAuditLoading(true);
      setError(undefined);
      try {
        const path =
          auditScope === "organization"
            ? "/v1/admin/organization/audit"
            : `/v1/admin/projects/${selectedProjectId}/audit`;
        setAuditPage(
          await bridgeFetch<AuditPage>(`${path}?${auditParameters(offset).toString()}`, undefined, activePrincipalId),
        );
      } catch (requestError) {
        setAuditPage(undefined);
        setError(requestError instanceof Error ? requestError.message : "Unable to load audit events.");
      } finally {
        setAuditLoading(false);
      }
    },
    [activePrincipalId, auditParameters, auditScope, isOrganizationAdmin, isProjectAdmin, selectedProjectId],
  );

  const exportAudit = useCallback(
    async (format: "json" | "csv") => {
      if (auditScope === "project" && !selectedProjectId) return;
      setAuditExporting(true);
      setError(undefined);
      try {
        const filterBody: Record<string, string | number> = { format, maxItems: 1_000 };
        for (const key of ["action", "actorId", "source", "subjectType", "subjectId", "correlationId"] as const) {
          if (auditFilters[key]) filterBody[key] = auditFilters[key];
        }
        if (auditFilters.createdFrom) filterBody.createdFrom = `${auditFilters.createdFrom}T00:00:00.000Z`;
        if (auditFilters.createdTo) filterBody.createdTo = `${auditFilters.createdTo}T23:59:59.999Z`;
        const path =
          auditScope === "organization"
            ? "/v1/admin/organization/audit/export"
            : `/v1/admin/projects/${selectedProjectId}/audit/export`;
        await bridgeDownload(path, filterBody, activePrincipalId);
        await loadAudit(0);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Unable to export audit events.");
      } finally {
        setAuditExporting(false);
      }
    },
    [activePrincipalId, auditFilters, auditScope, loadAudit, selectedProjectId],
  );

  const exportProjectData = useCallback(async () => {
    if (!selectedProjectId) return;
    setProjectDataExporting(true);
    setError(undefined);
    try {
      await bridgeDownload(`/v1/admin/projects/${selectedProjectId}/export`, {}, activePrincipalId);
      await loadAudit(0);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to export project data.");
    } finally {
      setProjectDataExporting(false);
    }
  }, [activePrincipalId, loadAudit, selectedProjectId]);

  return {
    updateAuditFilter,
    loadAudit,
    exportAudit,
    exportProjectData,
    auditPage,
    auditScope,
    auditFilters,
    auditLoading,
    auditExporting,
    projectDataExporting,
    setAuditPage,
    setAuditScope,
  };
}
