import {
  Card,
  TextField,
  Button,
  BlockStack,
  InlineStack,
  Text,
  Banner,
  Divider,
  Box,
  Select,
} from "@shopify/polaris";
import { useState } from "react";
import { 
  lookupOrderByTrackingId, 
  generateWhatsAppUrl, 
  copyOrderDetailsToClipboard,
  triggerShopifyFlow,
  type OrderDetails 
} from "../utils/orderLookup";
import { useDeliveryStatus } from "../hooks/useDeliveryStatus";
import { substituteMessageVariables, type OrderData } from "../utils/messageVariables";

interface OrderLookupCardProps {
  onOrderFound?: (orderDetails: OrderDetails) => void;
}

export function OrderLookupCard({ onOrderFound }: OrderLookupCardProps) {
  const [trackingId, setTrackingId] = useState("");
  const [loading, setLoading] = useState(false);
  const [triggeringFlow, setTriggeringFlow] = useState(false);
  const [orderDetails, setOrderDetails] = useState<OrderDetails | null>(null);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [selectedDeliveryStatus, setSelectedDeliveryStatus] = useState("");
  
  // Get delivery statuses
  const { statuses, fetching: statusesFetching } = useDeliveryStatus();

  const handleLookup = async () => {
    if (!trackingId.trim()) {
      setError("Please enter a tracking ID");
      return;
    }

    setLoading(true);
    setError("");
    setOrderDetails(null);

    try {
      console.log("Looking up tracking ID:", trackingId);
      const result = await lookupOrderByTrackingId(trackingId);
      console.log("Lookup result:", result);

      if (result.success && result.data) {
        setOrderDetails(result.data);
        onOrderFound?.(result.data);
      } else {
        setError(result.error || "Order not found with the provided tracking ID");
      }
    } catch (err: any) {
      console.error("Lookup error:", err);
      setError(`Lookup failed: ${err.message || 'Unknown error'}`);
    }

    setLoading(false);
  };

  const handleCopyToClipboard = async () => {
    if (!orderDetails) return;
    
    try {
      await copyOrderDetailsToClipboard(orderDetails);
      setSuccessMessage("Order details copied to clipboard!");
      setTimeout(() => setSuccessMessage(""), 3000);
    } catch (err) {
      setError("Failed to copy to clipboard");
    }
  };

  const handleOpenWhatsApp = () => {
    if (!orderDetails) return;
    
    const whatsappUrl = generateWhatsAppUrl(orderDetails);
    if (whatsappUrl) {
      window.open(whatsappUrl, '_blank');
    } else {
      setError("No valid phone number found for WhatsApp");
    }
  };

  const handleTriggerFlow = async () => {
    if (!orderDetails) return;
    
    setTriggeringFlow(true);
    setError("");
    setSuccessMessage("");
    
    try {
      // Find the selected delivery status and get its message and name
      const selectedStatus = statuses?.find(status => status.id === selectedDeliveryStatus);
      const customMessage = selectedStatus?.message;
      const statusName = selectedStatus?.name; // Use the name field for the tag
      
      const result = await triggerShopifyFlow(orderDetails, trackingId, customMessage, statusName);
      
      if (result.success) {
        setSuccessMessage(result.message || "Flow triggered successfully!");
        setTimeout(() => setSuccessMessage(""), 5000);
      } else {
        setError(result.error || "Failed to trigger flow");
      }
    } catch (err: any) {
      setError(`Flow trigger failed: ${err.message || 'Unknown error'}`);
    }
    
    setTriggeringFlow(false);
  };



  const formatAddress = (address?: OrderDetails["shippingAddress"]) => {
    if (!address) return "Not available";
    
    const parts = [
      address.address1,
      address.address2,
      address.city,
      address.province,
      address.country,
      address.zip,
    ].filter(Boolean);
    
    return parts.join(", ");
  };

  return (
    <Card>
      <BlockStack gap="400">
        <Text variant="headingMd" as="h2">
          Order Lookup by Tracking ID
        </Text>

        <BlockStack gap="300">
          <TextField
            label="Tracking ID"
            value={trackingId}
            onChange={setTrackingId}
            placeholder="Enter order tracking ID, order name, or order number"
            autoComplete="off"
            disabled={loading}
          />

          <InlineStack gap="200">
            <Button
              variant="primary"
              onClick={handleLookup}
              loading={loading}
              disabled={!trackingId.trim()}
            >
              Lookup Order
            </Button>
            {orderDetails && (
              <Button
                onClick={() => {
                  setOrderDetails(null);
                  setTrackingId("");
                  setError("");
                  setSuccessMessage("");
                  setSelectedDeliveryStatus("");
                }}
              >
                Clear
              </Button>
            )}
          </InlineStack>
        </BlockStack>

        {error && (
          <Banner tone="critical">
            <Text variant="bodyMd" as="p">
              {error}
            </Text>
          </Banner>
        )}

        {successMessage && (
          <Banner tone="success">
            <Text variant="bodyMd" as="p">
              {successMessage}
            </Text>
          </Banner>
        )}

        {orderDetails && (
          <>
            <Divider />
            <BlockStack gap="400">
              <Text variant="headingMd" as="h3">
                Order Details
              </Text>

              <BlockStack gap="300">
                <Box>
                  <Text variant="bodyMd" as="p">
                    <strong>Order ID:</strong> {orderDetails.orderId}
                  </Text>
                </Box>

                <Box>
                  <Text variant="bodyMd" as="p">
                    <strong>Order Name:</strong> {orderDetails.orderName}
                  </Text>
                </Box>

                <Box>
                  <Text variant="bodyMd" as="p">
                    <strong>Order Number:</strong> {orderDetails.orderNumber}
                  </Text>
                </Box>

                {orderDetails.orderGid && (
                  <Box>
                    <Text variant="bodyMd" as="p">
                      <strong>Order GID:</strong> {orderDetails.orderGid}
                    </Text>
                  </Box>
                )}

                <Box>
                  <Text variant="bodyMd" as="p">
                    <strong>Customer Name:</strong> {orderDetails.customerName || "N/A"}
                  </Text>
                </Box>

                <Box>
                  <Text variant="bodyMd" as="p">
                    <strong>Customer Phone:</strong> {orderDetails.customerPhone || "N/A"}
                  </Text>
                </Box>

                <Box>
                  <Text variant="bodyMd" as="p">
                    <strong>Customer Email:</strong> {orderDetails.customerEmail || "N/A"}
                  </Text>
                </Box>

                <Box>
                  <Text variant="bodyMd" as="p">
                    <strong>Order Status:</strong> {orderDetails.orderStatus || "N/A"}
                  </Text>
                </Box>

                <Box>
                  <Text variant="bodyMd" as="p">
                    <strong>Total:</strong> {orderDetails.totalPrice} {orderDetails.currency}
                  </Text>
                </Box>

                <Box>
                  <Text variant="bodyMd" as="p">
                    <strong>Order Date:</strong> {new Date(orderDetails.createdAt).toLocaleDateString()}
                  </Text>
                </Box>

                <Box>
                  <Text variant="bodyMd" as="p">
                    <strong>Shipping Address:</strong> {formatAddress(orderDetails.shippingAddress)}
                  </Text>
                </Box>

                {orderDetails.trackingInfo && (
                  <Box>
                    <Text variant="bodyMd" as="p">
                      <strong>Tracking Status:</strong> {orderDetails.trackingInfo.status}
                    </Text>
                    {orderDetails.trackingInfo.trackingNumbers?.length > 0 && (
                      <Text variant="bodyMd" as="p">
                        <strong>Tracking Numbers:</strong> {orderDetails.trackingInfo.trackingNumbers.join(", ")}
                      </Text>
                    )}
                    {orderDetails.trackingInfo.trackingCompany && (
                      <Text variant="bodyMd" as="p">
                        <strong>Shipping Company:</strong> {orderDetails.trackingInfo.trackingCompany}
                      </Text>
                    )}
                  </Box>
                )}
              </BlockStack>

              <Divider />

              {statuses && statuses.length > 0 && (
                <BlockStack gap="200">
                  <Text variant="headingXs" as="h4">
                    Delivery Status Message (Optional)
                  </Text>
                  <Select
                    label=""
                    options={[
                      { label: "No custom message", value: "" },
                      ...statuses
                        .filter(status => status.isActive)
                        .map(status => ({
                          label: status.displayName,
                          value: status.id
                        }))
                    ]}
                    value={selectedDeliveryStatus}
                    onChange={setSelectedDeliveryStatus}
                    placeholder="Select a delivery status message"
                  />
                  {selectedDeliveryStatus && (
                    <Box padding="200" background="bg-surface-secondary" borderRadius="100">
                      <Text variant="bodyMd" as="p">
                        <strong>Message Preview:</strong>{" "}
                        {(() => {
                          const selectedStatus = statuses.find(s => s.id === selectedDeliveryStatus);
                          if (!selectedStatus) return "";
                          
                          const orderData: OrderData = {
                            customerName: orderDetails.customerName,
                            customerPhone: orderDetails.customerPhone,
                            orderName: orderDetails.orderName,
                            trackingId: trackingId
                          };
                          
                          return substituteMessageVariables(selectedStatus.message, orderData);
                        })()}
                      </Text>
                    </Box>
                  )}
                </BlockStack>
              )}

              <InlineStack gap="200">
                <Button 
                  onClick={handleCopyToClipboard}
                  disabled={!orderDetails}
                >
                  Copy Details
                </Button>
                <Button 
                  variant="primary"
                  onClick={handleOpenWhatsApp}
                  disabled={!orderDetails || orderDetails.customerPhone === "N/A"}
                >
                  Open WhatsApp
                </Button>
                <Button 
                  variant="secondary"
                  tone="success"
                  onClick={handleTriggerFlow}
                  disabled={!orderDetails}
                  loading={triggeringFlow}
                >
                  Trigger Flow
                </Button>
              </InlineStack>
            </BlockStack>
          </>
        )}
      </BlockStack>
    </Card>
  );
}