import { createFileRoute } from "@tanstack/react-router";
import { MockReports } from "../mock-reports";

export const Route = createFileRoute("/learn/assessments/$attemptId/report")({
  component: ReportPage,
});
function ReportPage() {
  const { attemptId } = Route.useParams();
  return <MockReports key={attemptId} attemptId={attemptId} />;
}
