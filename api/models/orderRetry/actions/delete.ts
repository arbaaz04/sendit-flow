import { deleteRecord, ActionOptions } from "gadget-server";

export const run = async ({ params, record, logger }: any) => {
  await deleteRecord(record);
};

export const options: ActionOptions = {
  actionType: "delete",
};