import { z } from "zod";
const id = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9._-]+$/);
const until = z.iso.datetime({ offset: true });
export const duties = [
  "teacher",
  "editor",
  "preview",
  "people_admin",
  "content_review",
  "safety_review",
  "teaching_review",
  "artifact_review",
  "publish",
] as const;
export type Duty = (typeof duties)[number];
const base = {
  subjectId: id,
  expectedRevision: z.number().int().nonnegative(),
};
export const peopleCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      ...base,
      action: z.literal("create_class"),
      classId: id,
      offeringId: id,
      title: z.string().trim().min(1).max(160),
      accessUntil: until,
    })
    .strict(),
  z
    .object({
      ...base,
      action: z.literal("class_policy"),
      classId: id,
      state: z.enum(["active", "archived"]),
      alumniAccess: z.boolean(),
      accessUntil: until,
    })
    .strict(),
  z
    .object({
      ...base,
      action: z.literal("invite"),
      recipientId: id,
      classId: id.optional(),
      duty: z.enum(duties).optional(),
      accessUntil: until,
      inviteUntil: until,
    })
    .strict()
    .refine(
      (v) => Boolean(v.classId) !== Boolean(v.duty),
      "Choose member or course duty",
    ),
  z
    .object({ ...base, action: z.literal("revoke_invite"), invitationId: id })
    .strict(),
  z
    .object({
      ...base,
      action: z.literal("member"),
      classId: id,
      userId: id,
      active: z.boolean(),
      accessUntil: until,
    })
    .strict(),
  z
    .object({
      ...base,
      action: z.literal("duty"),
      userId: id,
      duty: z.enum(duties),
      active: z.boolean(),
      accessUntil: until,
    })
    .strict(),
  z
    .object({
      ...base,
      action: z.literal("class_teacher"),
      classId: id,
      userId: id,
      active: z.boolean(),
      accessUntil: until,
    })
    .strict(),
]);
export type PeopleCommand = z.infer<typeof peopleCommandSchema>;
export type PeopleIndex = {
  subjects: {
    id: string;
    title: string;
    revision: number;
    classes: {
      id: string;
      title: string;
      offeringId: string;
      state: "active" | "archived";
      alumniAccess: boolean;
      accessUntil: string;
      members: { userId: string; active: boolean; accessUntil: string }[];
      teachers: { userId: string; active: boolean; accessUntil: string }[];
    }[];
    duties: {
      userId: string;
      duty: Duty;
      active: boolean;
      accessUntil: string;
    }[];
    invitations: {
      id: string;
      recipientId: string;
      classId: string | null;
      duty: Duty | null;
      state: string;
      inviteUntil: string;
      accessUntil: string;
    }[];
  }[];
};
export type Invitation = {
  subjectTitle: string;
  classTitle: string | null;
  duty: Duty | null;
  accessUntil: string;
  inviteUntil: string;
  state: "pending" | "accepted";
};
export type MyClasses = {
  learner: {
    id: string;
    subjectId: string;
    title: string;
    enrollmentId: string;
    sessions?: { id: string; title: string }[];
    accessUntil: string;
  }[];
  teacher: {
    id: string;
    subjectId: string;
    title: string;
    accessUntil: string;
  }[];
};
export const dutyLabels: Record<Duty, string> = {
  teacher: "科目教师",
  editor: "内容编辑",
  preview: "管理预览",
  people_admin: "班级与职责管理员",
  content_review: "内容审核",
  safety_review: "安全审核",
  teaching_review: "教学审核",
  artifact_review: "文件审核",
  publish: "内容发布",
};
