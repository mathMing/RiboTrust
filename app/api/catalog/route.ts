import { route } from "@/lib/server/http";
import { catalog } from "@/lib/server/catalog";
export const GET = route(({ db, owner }) => Response.json(catalog(db, owner)));
