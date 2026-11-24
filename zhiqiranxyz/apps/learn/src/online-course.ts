import type { LearnerCourseDTO } from "@zhiqiranxyz/core/courses";
import type { DownloadPanelData } from "@zhiqiranxyz/core/courses/downloads";

export type OnlineLesson = Pick<
  LearnerCourseDTO["lessons"][number],
  "id" | "title" | "format"
> & {
  free: boolean;
};
export type OnlineCoursePage =
  | { state: "draft" | "withdrawn" | "not_found" }
  | {
      state: "ready" | "purchase_required" | "prerequisite_required";
      course: { title: string; introduction: string; synthetic: boolean };
      authenticated: boolean;
      entitled: boolean;
      testCheckout?: true;
      continuationEnrollmentId?: string;
      directory: OnlineLesson[];
      lesson?: LearnerCourseDTO["lessons"][number];
      downloads?: DownloadPanelData;
      tasks?: { id: string; title: string; url: string }[];
    };

export const courseIdSegment = "[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}";
const id = courseIdSegment;
export const onlineCoursePathPattern = new RegExp(
  `^/courses/(${id})(?:/lessons/(${id}))?$`,
);
export const onlineCourseApiPattern = new RegExp(
  `^/api/courses/(${id})(?:/lessons/(${id})(?:/media/(poster|(?:segment|caption)-(?:0|[1-9][0-9]{0,2})))?)?$`,
);
export const onlineCourseIdPattern = new RegExp(`^${id}$`);
export const onlineCoursePath = (id: string) =>
  "/courses/" + encodeURIComponent(id);
export const onlineLessonPath = (id: string, lesson: string) =>
  onlineCoursePath(id) + "/lessons/" + encodeURIComponent(lesson);

export function onlineCourseStatus(page: OnlineCoursePage) {
  return page.state === "withdrawn"
    ? 410
    : page.state === "draft" || page.state === "not_found"
      ? 404
      : 200;
}
