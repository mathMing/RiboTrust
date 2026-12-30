import { route } from "@/lib/server/http";
import { assessment } from "@/lib/server/assessments";
export const GET = route(({ db, params }) =>
  Response.json(assessment(db, params.id)),
);
