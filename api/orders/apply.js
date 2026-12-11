import { handleOrderApply } from "../../server/adminHandlers.mjs";

export default async function handler(req, res) {
  await handleOrderApply(req, res);
}
