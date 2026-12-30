import { route, jsonBody } from "@/lib/server/http";
import { listReports, saveReport } from "@/lib/server/assessments";
export const GET = route(({ db, owner, params }) =>
  Response.json({ reports: listReports(db, owner, params.id) }),
);
export const POST = route(async ({ db, owner, params, request }) =>
  Response.json(saveReport(db, owner, params.id, await jsonBody(request)), {
    status: 201,
  }),
);
