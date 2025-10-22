import { applyParams, save, ActionOptions } from "gadget-server";

export const run = async ({ params, record, logger }: any) => {
  applyParams(params, record);
  await save(record);
};

export const options: ActionOptions = {
  actionType: "create",
};