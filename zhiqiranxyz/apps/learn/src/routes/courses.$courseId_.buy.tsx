import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { CourseCheckout } from "../course-checkout";
import { checkoutPath } from "../course-sales";
import { getCheckout } from "../course-sales-loaders";
import { onlineCourseHeaders } from "../online-course-loader";
import { onlineCourseIdPattern } from "../online-course";

export const Route = createFileRoute("/courses/$courseId_/buy")({
  headers: onlineCourseHeaders,
  validateSearch: (search: Record<string, unknown>) => ({
    lessonId:
      typeof search.lessonId === "string"
        ? search.lessonId
        : search.lessonId === undefined
          ? undefined
          : "",
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps }) => {
    if (
      deps.lessonId !== undefined &&
      !onlineCourseIdPattern.test(deps.lessonId)
    )
      throw notFound();
    const result = await getCheckout({
      data: { ...params, lessonId: deps.lessonId },
    });
    if (result.error === "AUTH_REQUIRED")
      throw redirect({
        href:
          "/auth/login?returnTo=" +
          encodeURIComponent(checkoutPath(params.courseId, deps.lessonId)),
      });
    if (
      result.error === "NOT_FOUND" ||
      result.data?.checkout.state === "unavailable"
    )
      throw notFound();
    if (!result.data) throw new Error("购课暂不可用");
    if (result.data.checkout.state === "entitled")
      throw redirect({ href: result.data.checkout.returnPath });
    return result.data;
  },
  component: CheckoutPage,
});

function CheckoutPage() {
  const { checkout, csrfToken } = Route.useLoaderData();
  const { courseId } = Route.useParams();
  const { lessonId } = Route.useSearch();
  if (checkout.state === "available" || checkout.state === "off_sale")
    return (
      <CourseCheckout
        checkout={checkout}
        csrfToken={csrfToken}
        courseId={courseId}
        lessonId={lessonId}
      />
    );
  return null;
}
