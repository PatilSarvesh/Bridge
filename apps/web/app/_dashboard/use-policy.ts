import { type FormEvent, useCallback, useState } from "react";
import { bridgeFetch } from "./api";
import { normalizedRole, roleList } from "./format";
import type { PolicyAction, ProjectPolicyConfiguration, Risk } from "./models";

interface Dependencies {
  readonly activePrincipalId: string;
  readonly selectedProjectId: string | undefined;
  readonly setSubmitting: (value: boolean) => void;
  readonly setError: (value: string | undefined) => void;
}

export function usePolicy({ activePrincipalId, selectedProjectId, setSubmitting, setError }: Dependencies) {
  const [policyConfiguration, setPolicyConfiguration] = useState<ProjectPolicyConfiguration>();
  const [policyDraft, setPolicyDraft] = useState<ProjectPolicyConfiguration>();
  const [policyLoading, setPolicyLoading] = useState(false);
  const loadPolicy = useCallback(async () => {
    if (!selectedProjectId) {
      setPolicyConfiguration(undefined);
      setPolicyDraft(undefined);
      setPolicyLoading(false);
      return;
    }
    setPolicyLoading(true);
    setError(undefined);
    try {
      const configuration = await bridgeFetch<ProjectPolicyConfiguration>(
        `/v1/admin/projects/${selectedProjectId}/policy`,
        undefined,
        activePrincipalId,
      );
      setPolicyConfiguration(configuration);
      setPolicyDraft(configuration);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load project policy configuration.");
    } finally {
      setPolicyLoading(false);
    }
  }, [activePrincipalId, selectedProjectId]);

  const savePolicy = async () => {
    if (!selectedProjectId || !policyConfiguration || !policyDraft) return;
    setSubmitting(true);
    setError(undefined);
    try {
      const saved = await bridgeFetch<ProjectPolicyConfiguration>(
        `/v1/admin/projects/${selectedProjectId}/policy`,
        {
          method: "POST",
          body: JSON.stringify({
            expectedVersion: policyConfiguration.version,
            rules: policyDraft.rules,
          }),
        },
        activePrincipalId,
      );
      setPolicyConfiguration(saved);
      setPolicyDraft(saved);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save project policy configuration.");
    } finally {
      setSubmitting(false);
    }
  };

  const addPolicyRule = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!policyDraft) return;
    const form = new FormData(event.currentTarget);
    const key = normalizedRole(String(form.get("policyKey") ?? ""));
    const name = String(form.get("policyName") ?? "").trim();
    const priority = Number(form.get("policyPriority"));
    const category = String(form.get("policyCategory") ?? "").trim();
    const scope = Object.fromEntries(
      [
        ["repository", String(form.get("policyRepository") ?? "").trim()],
        ["component", String(form.get("policyComponent") ?? "").trim()],
        ["branch", String(form.get("policyBranch") ?? "").trim()],
        ["environment", String(form.get("policyEnvironment") ?? "").trim()],
        ["workItem", String(form.get("policyWorkItem") ?? "").trim()],
      ].filter((entry): entry is [string, string] => Boolean(entry[1])),
    );
    const action = String(form.get("policyAction")) as PolicyAction;
    const minimumRisk = String(form.get("policyRisk")) as Risk;
    if (!key || !name || !Number.isInteger(priority) || !action || !minimumRisk) return;
    const reviewerQuorum = Object.fromEntries(
      roleList(String(form.get("policyReviewerQuorum") ?? ""))
        .map((entry) => entry.split("=", 2))
        .filter(
          (entry): entry is [string, string] =>
            entry.length === 2 && Number.isInteger(Number(entry[1])) && Number(entry[1]) >= 1,
        )
        .map(([role, count]) => [normalizedRole(role), Number(count)]),
    );
    setPolicyDraft({
      ...policyDraft,
      rules: [
        ...policyDraft.rules,
        {
          key,
          name,
          priority,
          ...(category ? { category } : {}),
          scope,
          action,
          minimumRisk,
          requiredOwnerRoles: roleList(String(form.get("policyOwnerRoles") ?? "")),
          requiredReviewerRoles: roleList(String(form.get("policyReviewerRoles") ?? "")),
          reviewerQuorum,
        },
      ],
    });
    event.currentTarget.reset();
  };

  return { loadPolicy, savePolicy, addPolicyRule, policyConfiguration, policyDraft, policyLoading, setPolicyDraft };
}
