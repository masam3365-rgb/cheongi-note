import { handleAdminOrders } from "../../server/adminHandlers.mjs";

export default async function handler(req, res) {
  await handleAdminOrders(req, res);
}
