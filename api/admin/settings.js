import { handleAdminSettings } from "../../server/adminHandlers.mjs";

export default async function handler(req, res) {
  await handleAdminSettings(req, res);
}
