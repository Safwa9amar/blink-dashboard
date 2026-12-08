"use server";

import { revalidatePath } from "next/cache";
import { getStaffActor } from "@/lib/auth/staff";
import { blinkApi, type BlinkApiResult } from "@/lib/blink-api";
import {
  coerceTutorialForm,
  tutorialToBody,
  validateTutorialForm,
  type TutorialFormValues,
} from "@/features/tutorials";
import { TUTORIAL_STAFF, TUTORIALS_PATH } from "./data";

// Staff writes go through blink-server (ops_admin, super_admin implied). Errors are keys under
// `tutorials.errors.*`; the client translates them.
type Result = { error: null } | { error: string; fieldErrors?: Record<string, string> };

function errorKey(res: Extract<BlinkApiResult<unknown>, { ok: false }>): string {
  if (res.status === 503 || res.code === "migration_pending") return "pending";
  if (res.status === 404) return "not_found";
  if (res.status === 403 || res.status === 401) return "forbidden";
  if (res.status === 400) return "invalid";
  if (res.status === 0) return "network";
  return "generic";
}

const refresh = () => revalidatePath("/d/tutorials");
const authorised = async () => !!(await getStaffActor("/tutorials"));
const idPath = (id: string) => `${TUTORIALS_PATH}/${encodeURIComponent(id)}`;

export async function saveTutorial(id: string | null, values: TutorialFormValues): Promise<Result> {
  if (!(await authorised())) return { error: "forbidden" };
  const v = coerceTutorialForm(values);
  const fe = validateTutorialForm(v);
  if (Object.keys(fe).length) return { error: "validation", fieldErrors: fe as Record<string, string> };
  const res = await blinkApi(id ? idPath(id) : TUTORIALS_PATH, {
    method: id ? "PATCH" : "POST",
    body: tutorialToBody(v),
    roles: TUTORIAL_STAFF,
  });
  if (!res.ok) return { error: errorKey(res) };
  refresh();
  return { error: null };
}

export async function setTutorialActive(id: string, active: boolean): Promise<Result> {
  if (!id) return { error: "invalid" };
  if (!(await authorised())) return { error: "forbidden" };
  const res = await blinkApi(idPath(id), { method: "PATCH", body: { is_active: !!active }, roles: TUTORIAL_STAFF });
  if (!res.ok) return { error: errorKey(res) };
  refresh();
  return { error: null };
}

export async function deleteTutorial(id: string): Promise<Result> {
  if (!id) return { error: "invalid" };
  if (!(await authorised())) return { error: "forbidden" };
  const res = await blinkApi(idPath(id), { method: "DELETE", roles: TUTORIAL_STAFF });
  if (!res.ok) return { error: errorKey(res) };
  refresh();
  return { error: null };
}
