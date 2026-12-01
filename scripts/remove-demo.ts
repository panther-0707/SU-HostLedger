/**
 * Deletes the public demo account (demo@hostledger.app) and all its data.
 *
 *   npm run demo:remove
 */
import { deleteUser, findUserByEmail } from "../src/lib/data/repo";

const demo = findUserByEmail("demo@hostledger.app");
if (!demo) {
  console.log("No demo account found.");
} else {
  deleteUser(demo.id);
  console.log("Demo account and its data deleted.");
}
