import { isDemoSessionEnabled } from "@/core/auth/demo-session";
import { useAppStore } from "@/core/state/app-store";

const roleOptions = [
  { value: "guest", label: "访客" },
  { value: "student", label: "学生" },
  { value: "teacher", label: "教师" },
  { value: "admin", label: "管理员" },
] as const;

export function DemoRoleSwitcher() {
  if (!isDemoSessionEnabled()) {
    return null;
  }

  const demoRole = useAppStore((state) => state.demoRole);
  const setDemoRole = useAppStore((state) => state.setDemoRole);

  return (
    <label className="demo-switcher">
      <span>演示身份</span>
      <select
        aria-label="演示身份"
        value={demoRole}
        onChange={(event) => {
          void setDemoRole(
            event.target.value as "guest" | "student" | "teacher" | "admin",
          );
        }}
      >
        {roleOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
