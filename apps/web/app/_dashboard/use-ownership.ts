import { type FormEvent, useCallback, useState } from "react";
import { bridgeFetch } from "./api";
import { normalizedRole, roleList } from "./format";
import type { OwnershipRuleTarget, ProjectOwnershipConfiguration } from "./models";

interface Dependencies {
  readonly activePrincipalId: string;
  readonly selectedProjectId: string | undefined;
  readonly setSubmitting: (value: boolean) => void;
  readonly setError: (value: string | undefined) => void;
}

export function useOwnership({ activePrincipalId, selectedProjectId, setSubmitting, setError }: Dependencies) {
  const [ownershipConfiguration, setOwnershipConfiguration] = useState<ProjectOwnershipConfiguration>();
  const [ownershipDraft, setOwnershipDraft] = useState<ProjectOwnershipConfiguration>();
  const [ownershipLoading, setOwnershipLoading] = useState(false);
  const loadOwnership = useCallback(async () => {
    if (!selectedProjectId) {
      setOwnershipConfiguration(undefined);
      setOwnershipDraft(undefined);
      setOwnershipLoading(false);
      return;
    }
    setOwnershipLoading(true);
    setError(undefined);
    try {
      const configuration = await bridgeFetch<ProjectOwnershipConfiguration>(
        `/v1/admin/projects/${selectedProjectId}/ownership`,
        undefined,
        activePrincipalId,
      );
      setOwnershipConfiguration(configuration);
      setOwnershipDraft(configuration);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Unable to load project ownership configuration.",
      );
    } finally {
      setOwnershipLoading(false);
    }
  }, [activePrincipalId, selectedProjectId]);

  const saveOwnership = async () => {
    if (!selectedProjectId || !ownershipConfiguration || !ownershipDraft) return;
    setSubmitting(true);
    setError(undefined);
    try {
      const saved = await bridgeFetch<ProjectOwnershipConfiguration>(
        `/v1/admin/projects/${selectedProjectId}/ownership`,
        {
          method: "POST",
          body: JSON.stringify({
            expectedVersion: ownershipConfiguration.version,
            roles: ownershipDraft.roles,
            teams: ownershipDraft.teams,
            rules: ownershipDraft.rules,
          }),
        },
        activePrincipalId,
      );
      setOwnershipConfiguration(saved);
      setOwnershipDraft(saved);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Unable to save project ownership configuration.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const addOwnershipRole = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ownershipDraft) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("roleName") ?? "").trim();
    const description = String(form.get("roleDescription") ?? "").trim();
    if (!name || !description) return;
    setOwnershipDraft({ ...ownershipDraft, roles: [...ownershipDraft.roles, { name, description }] });
    event.currentTarget.reset();
  };

  const addOwnershipTeam = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ownershipDraft) return;
    const form = new FormData(event.currentTarget);
    const key = normalizedRole(String(form.get("teamKey") ?? ""));
    const name = String(form.get("teamName") ?? "").trim();
    const memberIds = roleList(String(form.get("teamMembers") ?? ""));
    if (!key || !name || memberIds.length === 0) return;
    setOwnershipDraft({ ...ownershipDraft, teams: [...ownershipDraft.teams, { key, name, memberIds }] });
    event.currentTarget.reset();
  };

  const addOwnershipRule = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ownershipDraft) return;
    const form = new FormData(event.currentTarget);
    const key = normalizedRole(String(form.get("ruleKey") ?? ""));
    const name = String(form.get("ruleName") ?? "").trim();
    const priority = Number(form.get("rulePriority"));
    const category = String(form.get("ruleCategory") ?? "").trim();
    const repository = String(form.get("ruleRepository") ?? "").trim();
    const component = String(form.get("ruleComponent") ?? "").trim();
    const owners: OwnershipRuleTarget = {
      principalIds: roleList(String(form.get("ownerPrincipalIds") ?? "")),
      roles: roleList(String(form.get("ownerRoles") ?? "")),
      teamKeys: roleList(String(form.get("ownerTeamKeys") ?? "")).map(normalizedRole),
    };
    const reviewers: OwnershipRuleTarget = {
      principalIds: roleList(String(form.get("reviewerPrincipalIds") ?? "")),
      roles: roleList(String(form.get("reviewerRoles") ?? "")),
      teamKeys: roleList(String(form.get("reviewerTeamKeys") ?? "")).map(normalizedRole),
    };
    const targetCount = [
      ...owners.principalIds,
      ...owners.roles,
      ...owners.teamKeys,
      ...reviewers.principalIds,
      ...reviewers.roles,
      ...reviewers.teamKeys,
    ].length;
    if (!key || !name || !Number.isInteger(priority) || targetCount === 0) return;
    setOwnershipDraft({
      ...ownershipDraft,
      rules: [
        ...ownershipDraft.rules,
        {
          key,
          name,
          priority,
          ...(category ? { category } : {}),
          ...(repository ? { repository } : {}),
          ...(component ? { component } : {}),
          owners,
          reviewers,
        },
      ],
    });
    event.currentTarget.reset();
  };

  return {
    loadOwnership,
    saveOwnership,
    addOwnershipRole,
    addOwnershipTeam,
    addOwnershipRule,
    ownershipConfiguration,
    ownershipDraft,
    ownershipLoading,
    setOwnershipDraft,
  };
}
