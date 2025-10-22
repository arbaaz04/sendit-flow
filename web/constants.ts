/**
 * Constants for the Bambe Whatflow Helper app
 */

/**
 * Available status options for delivery statuses
 */
export const statusOptions = [
  { label: "Pending", value: "PENDING" },
  { label: "To Prepare", value: "TO_PREPARE" },
  { label: "New Destination", value: "NEW_DESTINATION" },
  { label: "To Pickup", value: "TO_PICKUP" },
  { label: "Picked Up", value: "PICKEDUP" },
  { label: "Warehouse", value: "WAREHOUSE" },
  { label: "Transit", value: "TRANSIT" },
  { label: "Distributed", value: "DISTRIBUTED" },
  { label: "Unreachable 1", value: "unreachable_1" },
  { label: "Unreachable 2", value: "unreachable_2" },
  { label: "Unreachable 3", value: "unreachable_3" },
  { label: "Postponed", value: "POSTPONED" },
  { label: "Delivering", value: "DELIVERING" },
  { label: "Delivered", value: "DELIVERED" },
  { label: "Canceled", value: "CANCELED" },
  { label: "Rejected", value: "REJECTED" },
];

/**
 * Mapping of status values to display names
 */
export const statusDisplayNames: Record<string, string> = {
  PENDING: "Pending",
  TO_PREPARE: "To Prepare",
  NEW_DESTINATION: "New Destination",
  TO_PICKUP: "To Pickup",
  PICKEDUP: "Picked Up",
  WAREHOUSE: "Warehouse",
  TRANSIT: "Transit",
  DISTRIBUTED: "Distributed",
  unreachable_1: "Unreachable 1",
  unreachable_2: "Unreachable 2", 
  unreachable_3: "Unreachable 3",
  POSTPONED: "Postponed",
  DELIVERING: "Delivering",
  DELIVERED: "Delivered",
  CANCELED: "Canceled",
  REJECTED: "Rejected",
};

export type DeliveryStatusName = keyof typeof statusDisplayNames;