import { UserGuide } from "../user-guide";
import { AnalyticsView } from "./analytics-view";
import { AssumptionsView } from "./assumptions-view";
import { AuditView } from "./audit-view";
import { DecisionsView } from "./decisions-view";
import { NotificationsView } from "./notifications-view";
import { OrganizationView } from "./organization-view";
import { OwnershipView } from "./ownership-view";
import { PolicyView } from "./policy-view";
import { QuestionsView } from "./questions-view";
import { RepositoriesView } from "./repositories-view";
import { RunsView } from "./runs-view";
import { SpecificationsView } from "./specifications-view";
import { SupportView } from "./support-view";
import type { Dashboard } from "./use-dashboard";

export function ActiveView({ dashboard }: { dashboard: Dashboard }) {
  switch (dashboard.shell.view) {
    case "guide":
      return <UserGuide />;
    case "support":
      return <SupportView {...dashboard.support} />;
    case "repositories":
      return <RepositoriesView {...dashboard.repositories} />;
    case "ownership":
      return <OwnershipView {...dashboard.ownership} />;
    case "policy":
      return <PolicyView {...dashboard.policy} />;
    case "organization":
      return <OrganizationView {...dashboard.organization} />;
    case "notifications":
      return <NotificationsView {...dashboard.notifications} />;
    case "audit":
      return <AuditView {...dashboard.audit} />;
    case "analytics":
      return <AnalyticsView {...dashboard.analytics} />;
    case "decisions":
      return <DecisionsView {...dashboard.decisions} />;
    case "assumptions":
      return <AssumptionsView {...dashboard.assumptions} />;
    case "runs":
      return <RunsView {...dashboard.runs} />;
    case "inbox":
    case "questions":
      return <QuestionsView {...dashboard.questions} />;
    case "specifications":
      return <SpecificationsView {...dashboard.specifications} />;
  }
}
