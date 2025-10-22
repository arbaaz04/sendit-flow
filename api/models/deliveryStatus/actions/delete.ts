import { deleteRecord, ActionOptions } from "gadget-server";

export const run = async ({ params, record, logger, api, connections }: any) => {
  // delete the record from the database
  await deleteRecord(record);
  logger.info({ record }, "Deleted delivery status");
};

export const options: ActionOptions = { actionType: "delete" };