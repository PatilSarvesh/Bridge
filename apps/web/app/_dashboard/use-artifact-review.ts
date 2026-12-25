import { useEffect, useState } from "react";
import { bridgeFetch } from "./api";
import type { Artifact, ArtifactVersion, ArtifactVersionDiff } from "./models";

interface Dependencies {
  readonly canReviewSelectedArtifact: boolean;
  readonly activePrincipalId: string;
  readonly setSubmitting: (value: boolean) => void;
  readonly setError: (value: string | undefined) => void;
  readonly loadNotifications: () => Promise<void>;
  readonly selectedArtifactVersion: ArtifactVersion | undefined;
  readonly selectedArtifact: Artifact | undefined;
  readonly loadArtifacts: () => Promise<void>;
}

export function useArtifactReview({
  canReviewSelectedArtifact,
  activePrincipalId,
  setSubmitting,
  setError,
  loadNotifications,
  selectedArtifactVersion,
  selectedArtifact,
  loadArtifacts,
}: Dependencies) {
  const [approvalRationale, setApprovalRationale] = useState(
    "The specification accurately records the accepted approach and its operational constraints.",
  );
  const [artifactReviewStatus, setArtifactReviewStatus] = useState<"commented" | "changes_requested">("commented");
  const [artifactReviewBody, setArtifactReviewBody] = useState("");
  const [artifactDiffFromVersionId, setArtifactDiffFromVersionId] = useState("");
  const [artifactDiffToVersionId, setArtifactDiffToVersionId] = useState("");
  const [artifactDiff, setArtifactDiff] = useState<ArtifactVersionDiff>();
  const [artifactDiffLoading, setArtifactDiffLoading] = useState(false);
  useEffect(() => {
    setArtifactReviewStatus("commented");
    setArtifactReviewBody("");
  }, [selectedArtifactVersion?.id]);

  useEffect(() => {
    const versions = selectedArtifact?.versions ?? [];
    const toVersion = versions.at(-1);
    const fromVersion = versions.at(-2) ?? toVersion;
    setArtifactDiffFromVersionId(fromVersion?.id ?? "");
    setArtifactDiffToVersionId(toVersion?.id ?? "");
    setArtifactDiff(undefined);
  }, [activePrincipalId, selectedArtifact?.currentVersionId, selectedArtifact?.id, selectedArtifact?.versions.length]);

  const approveSpecification = async () => {
    if (!selectedArtifactVersion || approvalRationale.trim().length < 10) return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch(
        `/v1/artifact-versions/${selectedArtifactVersion.id}/approve`,
        {
          method: "POST",
          body: JSON.stringify({ rationale: approvalRationale }),
        },
        activePrincipalId,
      );
      setApprovalRationale("");
      await Promise.all([loadArtifacts(), loadNotifications()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to approve specification.");
    } finally {
      setSubmitting(false);
    }
  };

  const reviewSpecification = async () => {
    if (
      !selectedArtifactVersion ||
      !canReviewSelectedArtifact ||
      artifactReviewBody.trim().length < (artifactReviewStatus === "changes_requested" ? 10 : 2)
    )
      return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch(
        `/v1/artifact-versions/${selectedArtifactVersion.id}/reviews`,
        {
          method: "POST",
          body: JSON.stringify({ status: artifactReviewStatus, body: artifactReviewBody }),
        },
        activePrincipalId,
      );
      setArtifactReviewStatus("commented");
      setArtifactReviewBody("");
      await Promise.all([loadArtifacts(), loadNotifications()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to record specification feedback.");
    } finally {
      setSubmitting(false);
    }
  };

  const loadArtifactDiff = async () => {
    if (
      !selectedArtifact ||
      !artifactDiffFromVersionId ||
      !artifactDiffToVersionId ||
      artifactDiffFromVersionId === artifactDiffToVersionId
    )
      return;
    setArtifactDiffLoading(true);
    setError(undefined);
    try {
      const parameters = new URLSearchParams({
        fromVersionId: artifactDiffFromVersionId,
        toVersionId: artifactDiffToVersionId,
      });
      const result = await bridgeFetch<ArtifactVersionDiff>(
        `/v1/artifacts/${selectedArtifact.id}/diff?${parameters.toString()}`,
        undefined,
        activePrincipalId,
      );
      setArtifactDiff(result);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to compare specification versions.");
    } finally {
      setArtifactDiffLoading(false);
    }
  };

  return {
    approveSpecification,
    reviewSpecification,
    loadArtifactDiff,
    approvalRationale,
    artifactReviewStatus,
    artifactReviewBody,
    artifactDiffFromVersionId,
    artifactDiffToVersionId,
    artifactDiff,
    artifactDiffLoading,
    setApprovalRationale,
    setArtifactReviewStatus,
    setArtifactReviewBody,
    setArtifactDiffFromVersionId,
    setArtifactDiffToVersionId,
    setArtifactDiff,
  };
}
