import { route } from "@/lib/server/http";
import { report, removeReport } from "@/lib/server/assessments";
export const GET = route(({ db, owner, params }) =>
  Response.json(report(db, owner, params.id)),
);
export const DELETE = route(({ db, owner, params }) =>
  Response.json(removeReport(db, owner, params.id)),
);
