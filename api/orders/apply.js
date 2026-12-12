import { handleOrderApply } from "../../server/adminHandlers.mjs";

export const config = {
  maxDuration: 60,
};

export default async function handler(req, res) {
  await handleOrderApply(req, res);
}
