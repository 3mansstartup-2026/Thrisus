import type { PublicProductCardDTO } from "@/lib/catalog/types";
import type { OrderState, PaymentState } from "@/lib/orders/state-machine";

export interface CustomerAddressDTO {
  id: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
  updatedAt: string;
}

export interface CustomerWishlistItemDTO {
  wishlistItemId: string;
  addedAt: string;
  product: PublicProductCardDTO;
}

export interface CustomerOrderSummaryDTO {
  id: string;
  orderNumber: string;
  createdAt: string;
  totalPaise: number;
  currency: string;
  status: OrderState;
  paymentMethod: "prepaid" | "cod";
  paymentStatus: PaymentState;
  itemCount: number;
}
