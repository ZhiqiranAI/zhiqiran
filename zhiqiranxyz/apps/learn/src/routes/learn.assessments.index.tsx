import { createFileRoute } from "@tanstack/react-router";
import { MockReports } from "../mock-reports";

export const Route = createFileRoute("/learn/assessments/")({
  component: MockReports,
});
