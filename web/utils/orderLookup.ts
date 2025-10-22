import { substituteMessageVariables, type OrderData } from "./messageVariables";

export interface OrderDetails {
  orderId: string;
  orderGid?: string;
  orderName: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress?: {
    address1: string;
    address2?: string;
    city: string;
    province: string;
    country: string;
    zip: string;
  };
  orderStatus: string;
  totalPrice: string;
  currency: string;
  createdAt: string;
  trackingInfo?: {
    trackingNumbers: string[];
    trackingCompany?: string;
    trackingUrls?: string[];
    status: string;
  };
}

export interface OrderLookupResult {
  success: boolean;
  data?: OrderDetails;
  error?: string;
}

export async function lookupOrderByTrackingId(trackingId: string): Promise<OrderLookupResult> {
  if (!trackingId.trim()) {
    return {
      success: false,
      error: "Tracking ID is required"
    };
  }

  try {
    const { api } = await import("../api");
    const result = await (api as any).orderLookup({ trackingId: trackingId.trim() });
    return { success: true, data: result };
  } catch (err: any) {
    let errorMessage = err.message || "Failed to lookup order. Please try again.";
    if (err.networkError?.result?.errors) {
      errorMessage = err.networkError.result.errors[0]?.message || errorMessage;
    } else if (err.graphQLErrors?.length > 0) {
      errorMessage = err.graphQLErrors[0]?.message || errorMessage;
    }
    return { success: false, error: errorMessage };
  }
}

export function formatPhoneForWhatsApp(phone: string): string | null {
  if (!phone || phone === "N/A") return null;
  const cleaned = phone.replace(/\D/g, "");
  if (cleaned.length < 10) return null;
  if (cleaned.length === 10) return "+1" + cleaned;
  if (cleaned.length > 10 && !cleaned.startsWith("+")) return "+" + cleaned;
  return cleaned.startsWith("+") ? cleaned : "+" + cleaned;
}

export function generateWhatsAppUrl(orderDetails: OrderDetails, customMessage?: string): string | null {
  const phone = formatPhoneForWhatsApp(orderDetails.customerPhone);
  if (!phone) return null;
  const message = customMessage || "Hello " + orderDetails.customerName + ", Your order " + orderDetails.orderName + " has been updated.";
  return "https://wa.me/" + phone.replace("+", "") + "?text=" + encodeURIComponent(message);
}

export async function copyOrderDetailsToClipboard(orderDetails: OrderDetails): Promise<void> {
  const text = "Order: " + orderDetails.orderName + ", Customer: " + orderDetails.customerName + ", Phone: " + orderDetails.customerPhone;
  await navigator.clipboard.writeText(text);
}

export async function triggerShopifyFlow(
  orderDetails: OrderDetails, 
  trackingId: string,
  customMessage?: string,
  statusName?: string
): Promise<{ success: boolean; error?: string; message?: string }> {
  try {
    const { api } = await import("../api");
    
    // Pass the raw message to the API - let the API handle variable substitution
    const result = await (api as any).triggerFlow({
      customerName: orderDetails.customerName,
      customerPhone: orderDetails.customerPhone,
      orderName: orderDetails.orderName,
      orderGid: orderDetails.orderGid || "gid://shopify/Order/" + orderDetails.orderId,
      trackingId: trackingId,
      customMessage: customMessage || "Order lookup completed",
      statusName: statusName
    });

    if (result && result.success) {
      return {
        success: true,
        message: result.message || "Status tag replaced and Shopify Flow triggered successfully!"
      };
    } else {
      return {
        success: false,
        error: "Flow trigger failed - please check the logs"
      };
    }
  } catch (error: any) {
    return {
      success: false,
      error: "Failed to trigger flow: " + (error.message || 'Unknown error')
    };
  }
}
